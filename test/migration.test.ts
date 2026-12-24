import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as fc from 'fast-check';
import { initial, transition } from '../src/domain.ts';
import { up, down, upgradeFile, rollbackFile } from '../src/migration.ts';
test('migration round-trip and available invariant across 200 generated valid states', async () => {
  await fc.assert(fc.property(fc.array(fc.integer({ min: 1, max: 4 }), { maxLength: 20 }), quantities => {
    let state = initial(10);
    for (const [i, quantity] of quantities.entries()) {
      state = transition(state, { kind: 'reserve', key: String(i), id: String(i), quantity }).state;
      if (i % 3 === 0) state = transition(state, { kind: 'cancel', key: `c${i}`, id: String(i) }).state;
      if (i % 3 === 1) state = transition(state, { kind: 'confirm', key: `f${i}`, id: String(i) }).state;
    }
    assert.deepEqual(down(up(state)), state);
  }), { seed: 20261224, numRuns: 200 });
});
test('migration rejects held-ticket omission before writing; rollback preserves exact bytes and rejects newer writes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'migration-'));
  const path = join(dir, 'tickets.json');
  const state = transition(initial(3), { kind: 'reserve', key: 'a', id: 'a', quantity: 1 }).state;
  const original = JSON.stringify(state, null, 2);
  try {
    await writeFile(path, original);
    await assert.rejects(upgradeFile(path, true), /availability invariant/);
    assert.equal(await readFile(path, 'utf8'), original);
    await upgradeFile(path);
    const upgraded = await readFile(path, 'utf8');
    assert.deepEqual(down(JSON.parse(upgraded)), state);
    await assert.rejects(upgradeFile(path), /version/);
    const changed = up(transition(state, { kind: 'reserve', key: 'b', id: 'b', quantity: 1 }).state);
    await writeFile(path, JSON.stringify(changed));
    await assert.rejects(rollbackFile(path), /changed since upgrade/);
    await writeFile(path, upgraded);
    await rollbackFile(path); await rollbackFile(path);
    assert.equal(await readFile(path, 'utf8'), original);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
