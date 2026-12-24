// Display recorded evidence only. No ticket-rule oracle or candidate execution here.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
async function optional(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
async function current(hashes) {
  for (const [path, expected] of Object.entries(hashes ?? {})) {
    const actual = createHash('sha256').update(await readFile(path)).digest('hex');
    if (actual !== expected) throw new Error(`Stale polyglot evidence for ${path}; rerun verify:polyglot and verify:polyglot:extra`);
  }
}
export async function polyglotEvidence(disabled = false) {
  if (disabled) return { available: false, note: 'No polyglot evidence embedded. Run npm run verify:polyglot and npm run verify:polyglot:extra, then npm run tutorial.' };
  const results = await optional('artifacts/polyglot/results.json');
  if (!results) return polyglotEvidence(true);
  await current(results.sourceHashes);
  await current(results.specHashes);
  const extra = await optional('artifacts/polyglot/extra/results.json');
  if (extra) await current(extra.sourceHashes);
  const failure = await optional('artifacts/polyglot/rust-mutant-bounded-depth-3-failure.json');
  if (!failure || !results.sourceMetrics || results.campaigns.length !== 21) throw new Error('Incomplete polyglot evidence; rerun verification');
  return { available: true, results, extra, failure };
}
