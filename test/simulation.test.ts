import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { schedules, simulate, type Buyer } from '../examples/simulation.ts';
test('six explicit schedules: stale read oversells on four; atomic admission never oversells', async () => {
  const all = schedules();
  assert.equal(all.length, 6);
  assert.equal(all.filter(s => simulate(s, true).violation).length, 4);
  assert.ok(all.every(s => !simulate(s, false).violation));
  const replay: Buyer[] = ['alice', 'bob', 'alice', 'bob'];
  const result = simulate(replay, true);
  assert.equal(result.violation, true);
  assert.deepEqual(result, simulate(replay, true));
  assert.equal(simulate(replay, false).violation, false);
  await mkdir('artifacts', { recursive: true });
  await writeFile('artifacts/schedule.json', JSON.stringify({ schedule: replay, ...result }, null, 2));
});
