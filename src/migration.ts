import { readFile, open } from 'node:fs/promises';
import { requireThat, used, validateState, type State } from './domain.ts';
import { atomicWrite } from './store.ts';
export type V2 = { version: 2; inventory: { capacity: number; available: number }; reservations: State['reservations']; receipts: State['receipts'] };
export function down(v: V2): State {
  requireThat(v && v.version === 2 && v.inventory, 'expected version 2');
  const s: State = { version: 1, capacity: v.inventory.capacity, reservations: structuredClone(v.reservations), receipts: structuredClone(v.receipts) };
  validateState(s);
  requireThat(v.inventory.available === s.capacity - used(s), 'migration availability invariant');
  return s;
}
export function up(s: State, broken = false): V2 {
  validateState(s);
  const copy = structuredClone(s);
  const result: V2 = { version: 2, inventory: { capacity: s.capacity, available: s.capacity - (broken ? 0 : used(s)) }, reservations: copy.reservations, receipts: copy.receipts };
  down(result); // Check new representation before touching disk.
  return result;
}
/** Maintenance mode only: stop the app; no writer may run during upgrade or rollback. */
export async function upgradeFile(path: string, broken = false): Promise<void> {
  const bytes = await readFile(path, 'utf8');
  const original: unknown = JSON.parse(bytes);
  validateState(original);
  const upgraded = JSON.stringify(up(original, broken));
  // Immutable backup contains exact original bytes and the only safe rollback target.
  const backup = await open(path + '.backup', 'wx', 0o600);
  try { await backup.writeFile(JSON.stringify({ original: bytes, upgraded })); await backup.sync(); }
  finally { await backup.close(); }
  await atomicWrite(path, upgraded);
}
export async function rollbackFile(path: string): Promise<void> {
  const backup: unknown = JSON.parse(await readFile(path + '.backup', 'utf8'));
  requireThat(backup && typeof backup === 'object', 'invalid backup');
  const b = backup as { original: string; upgraded: string };
  requireThat(typeof b.original === 'string' && typeof b.upgraded === 'string', 'invalid backup bytes');
  validateState(JSON.parse(b.original)); down(JSON.parse(b.upgraded));
  const current = await readFile(path, 'utf8');
  requireThat(current === b.upgraded || current === b.original, 'rollback refused: snapshot changed since upgrade');
  await atomicWrite(path, b.original);
}
