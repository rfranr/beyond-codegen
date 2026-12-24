export type Reservation = { id: string; quantity: number; status: 'held' | 'confirmed' | 'cancelled' };
export type Command = { key: string; id: string } & (
  { kind: 'reserve'; quantity: number } | { kind: 'confirm' | 'cancel' }
);
export type Result = { status: Reservation['status'] | 'sold-out' | 'exists' | 'missing' | 'invalid-transition' };
export type Receipt = { command: Command; result: Result };
export type State = { version: 1; capacity: number; reservations: Reservation[]; receipts: Receipt[] };
export class ContractError extends Error {}
export function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw new ContractError(message);
}
function identifier(x: unknown): x is string { return typeof x === 'string' && x.length > 0 && x.length <= 100; }
export function validateCommand(value: unknown): asserts value is Command {
  requireThat(value && typeof value === 'object', 'command must be an object');
  const c = value as Command;
  requireThat(identifier(c.key) && identifier(c.id), 'key/id must be nonempty strings of at most 100 characters');
  requireThat(['reserve', 'confirm', 'cancel'].includes(c.kind), 'unknown command');
  if (c.kind === 'reserve') requireThat(Number.isSafeInteger(c.quantity) && c.quantity > 0, 'quantity must be a positive safe integer');
}
export function fingerprint(c: Command): string {
  return JSON.stringify([c.kind, c.id, c.kind === 'reserve' ? c.quantity : null]);
}
export function used(s: State): number {
  return s.reservations.filter(r => r.status !== 'cancelled').reduce((n, r) => n + r.quantity, 0);
}
export function validateState(value: unknown): asserts value is State {
  requireThat(value && typeof value === 'object', 'state must be an object');
  const s = value as State;
  requireThat(s.version === 1, 'unsupported state version');
  requireThat(Number.isSafeInteger(s.capacity) && s.capacity >= 0, 'invalid capacity');
  requireThat(Array.isArray(s.reservations) && Array.isArray(s.receipts), 'invalid collections');
  const ids = new Set<string>();
  for (const r of s.reservations) {
    requireThat(r && identifier(r.id) && !ids.has(r.id), 'invalid or duplicate reservation id');
    ids.add(r.id);
    requireThat(Number.isSafeInteger(r.quantity) && r.quantity > 0, 'invalid stored quantity');
    requireThat(['held', 'confirmed', 'cancelled'].includes(r.status), 'invalid stored status');
  }
  requireThat(Number.isSafeInteger(used(s)) && used(s) <= s.capacity, 'capacity exceeded');
  const keys = new Set<string>();
  for (const receipt of s.receipts) {
    requireThat(receipt && typeof receipt === 'object', 'invalid receipt');
    validateCommand(receipt.command);
    requireThat(!keys.has(receipt.command.key), 'duplicate receipt key');
    keys.add(receipt.command.key);
    requireThat(receipt.result && ['held', 'confirmed', 'cancelled', 'sold-out', 'exists', 'missing', 'invalid-transition'].includes(receipt.result.status), 'invalid receipt result');
  }
}
export function initial(capacity: number): State {
  const s: State = { version: 1, capacity, reservations: [], receipts: [] };
  validateState(s); return s;
}
/** Pure transition. A key binds a command payload and its original result forever. */
export function transition(input: State, command: Command, defect = false): { state: State; result: Result } {
  validateState(input); validateCommand(command);
  const old = input.receipts.find(r => r.command.key === command.key);
  if (old) {
    requireThat(fingerprint(old.command) === fingerprint(command), 'idempotency key conflict');
    return { state: structuredClone(input), result: structuredClone(old.result) };
  }
  const s = structuredClone(input);
  const r = s.reservations.find(r => r.id === command.id);
  let status: Result['status'];
  if (command.kind === 'reserve') {
    if (r) status = 'exists';
    else if (!defect && command.quantity > s.capacity - used(s)) status = 'sold-out';
    else { s.reservations.push({ id: command.id, quantity: command.quantity, status: 'held' }); status = 'held'; }
  } else if (!r) status = 'missing';
  else if (command.kind === 'confirm') {
    if (r.status === 'cancelled') status = 'invalid-transition';
    else { r.status = 'confirmed'; status = 'confirmed'; }
  } else {
    // Confirmed tickets cannot be cancelled by this deliberately small policy.
    if (r.status === 'confirmed') status = 'invalid-transition';
    else { r.status = 'cancelled'; status = 'cancelled'; }
  }
  const result = { status };
  s.receipts.push({ command: structuredClone(command), result });
  validateState(s); // Postcondition is always on, including when a defect is injected.
  return { state: s, result: structuredClone(result) };
}
