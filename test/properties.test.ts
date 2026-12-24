import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import * as fc from 'fast-check';
import { initial, transition, used, type Command, type Reservation, type Result } from '../src/domain.ts';
const action = fc.record({ kind: fc.constantFrom('reserve', 'cancel', 'confirm', 'retry'), id: fc.integer({ min: 0, max: 3 }), quantity: fc.integer({ min: 1, max: 4 }) });
test('fast-check: 300 generated command histories match an independent state-machine oracle', async () => {
  await fc.assert(fc.property(fc.array(action, { maxLength: 60 }), actions => {
    let state = initial(5), available = 5;
    const oracle = new Map<string, { quantity: number; status: Reservation['status'] }>();
    const history: Command[] = [];
    const responses = new Map<string, Result>();
    for (const [i, a] of actions.entries()) {
      const retry = a.kind === 'retry' ? history[a.id % Math.max(1, history.length)] : undefined;
      const command: Command = retry ?? (a.kind === 'confirm' || a.kind === 'cancel'
        ? { kind: a.kind, id: String(a.id), key: String(i) }
        : { kind: 'reserve', id: String(a.id), key: String(i), quantity: a.quantity });
      history.push(command);
      let expected = responses.get(command.key);
      if (!expected) {
        const r = oracle.get(command.id);
        let status: Result['status'];
        if (command.kind === 'reserve') {
          if (r) status = 'exists';
          else if (command.quantity > available) status = 'sold-out';
          else { status = 'held'; available -= command.quantity; oracle.set(command.id, { quantity: command.quantity, status }); }
        } else if (!r) status = 'missing';
        else if (command.kind === 'cancel') {
          if (r.status === 'confirmed') status = 'invalid-transition';
          else { if (r.status === 'held') available += r.quantity; r.status = 'cancelled'; status = 'cancelled'; }
        } else if (r.status === 'cancelled') status = 'invalid-transition';
        else { r.status = 'confirmed'; status = 'confirmed'; }
        expected = { status }; responses.set(command.key, expected);
      }
      const next = transition(state, command); state = next.state;
      assert.deepEqual(next.result, expected);
      assert.equal(state.capacity - used(state), available);
      assert.deepEqual(state.reservations, [...oracle].map(([id, r]) => ({ id, ...r })));
      assert.equal(state.receipts.length, responses.size);
    }
  }), { seed: 20261224, numRuns: 300 });
});
test('fast-check detects and shrinks the intentionally omitted capacity guard', async () => {
  const reports: fc.RunDetails<[number]>[] = [];
  await fc.assert(fc.property(fc.integer({ min: 1, max: 100 }), quantity => {
    transition(initial(3), { kind: 'reserve', key: 'a', id: 'a', quantity }, true);
  }), { seed: 20261224, numRuns: 100, noDefaultPlugins: true,
    plugins: [() => ({ onAllRunsComplete: report => { reports.push(report); } })] });
  const report = reports[0]!;
  assert.equal(report.failed, true);
  assert.deepEqual(report.counterexample, [4]);
  await mkdir('artifacts', { recursive: true });
  await writeFile('artifacts/property-counterexample.json', JSON.stringify({ seed: report.seed, path: report.counterexamplePath, quantity: report.counterexample, shrinks: report.numShrinks }, null, 2));
});
