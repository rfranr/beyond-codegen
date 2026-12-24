// Exercise display-evidence freshness/absence without changing any authored source/spec.
import assert from 'node:assert/strict';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { polyglotEvidence } from './polyglot-tutorial-evidence.mjs';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const path = 'artifacts/polyglot/results.json';
const original = await readFile(path, 'utf8');
assert.equal((await polyglotEvidence()).available, true);
assert.equal((await polyglotEvidence(true)).available, false);
try {
  for (const field of ['sourceHashes', 'specHashes']) {
    const stale = JSON.parse(original);
    const key = Object.keys(stale[field])[0];
    stale[field][key] = '0'.repeat(64);
    await writeFile(path, JSON.stringify(stale));
    await assert.rejects(polyglotEvidence(), /Stale polyglot evidence/);
  }
} finally { await writeFile(path, original); }
await rename(path, path + '.test-backup');
try {
  const absent = await polyglotEvidence();
  assert.equal(absent.available, false);
  assert.match(absent.note, /No polyglot evidence embedded/);
} finally { await rename(path + '.test-backup', path); }
const extra = 'artifacts/polyglot/extra/results.json';
await rename(extra, extra + '.test-backup');
try {
  const partial = await polyglotEvidence();
  assert.equal(partial.available, true);
  assert.equal(partial.extra, null);
} finally { await rename(extra + '.test-backup', extra); }
console.log('PASS polyglot display evidence: current, explicitly disabled, stale source/spec rejected, absent and partial evidence honest');
