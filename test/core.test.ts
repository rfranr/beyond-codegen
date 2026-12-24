import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initial, transition, used } from '../src/domain.ts';
import { Store } from '../src/store.ts';
const reserve = (id: string, quantity = 1) => ({ kind: 'reserve' as const, id, key: id, quantity });
export async function fixture(fn: (path: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), 'beyond-test-'));
  try { await fn(join(dir, 'tickets.json')); } finally { await rm(dir, { recursive: true, force: true }); }
}
test('contracts reject invalid inputs and detect intentionally omitted capacity guard', () => {
  assert.throws(() => initial(-1), /capacity/);
  for (const quantity of [0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => transition(initial(1), reserve('a', quantity)), /quantity/);
  }
  assert.throws(() => transition(initial(1), reserve('a', 2), true), /capacity exceeded/);
});
test('duplicate payload, conflicting key, terminal transitions and immutable inputs', () => {
  const a = initial(2), request = reserve('a');
  const b = transition(a, request).state;
  assert.equal(a.reservations.length, 0);
  assert.deepEqual(transition(b, request).state, b);
  assert.throws(() => transition(b, { ...request, quantity: 2 }), /key conflict/);
  const c = transition(b, { kind: 'cancel', key: 'cancel', id: 'a' }).state;
  assert.equal(used(c), 0);
  assert.equal(transition(c, { kind: 'confirm', key: 'confirm', id: 'a' }).result.status, 'invalid-transition');
  const d = transition(b, { kind: 'confirm', key: 'confirm', id: 'a' }).state;
  assert.equal(transition(d, { kind: 'cancel', key: 'cancel', id: 'a' }).result.status, 'invalid-transition');
});
test('concurrent buyers and duplicates share one queue; recovery retains results', async () => fixture(async path => {
  let store = await Store.create(path, 3);
  try {
    await assert.rejects(Store.create(path, 3), /already owned/);
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => store.execute(reserve(String(i)))));
    assert.equal(results.filter(r => r.status === 'held').length, 3);
    assert.equal(used(store.snapshot()), 3);
    assert.equal((await store.execute(reserve('0'))).status, 'held');
    const snap = store.snapshot(); snap.capacity = 999;
    assert.equal(store.snapshot().capacity, 3);
    const previousOwner = store;
    await store.close(); store = await Store.create(path, 3);
    await previousOwner.close(); // Double close must not release the replacement owner's guard.
    await assert.rejects(Store.create(path, 3), /already owned/);
    assert.equal((await store.execute(reserve('19'))).status, 'sold-out');
    assert.equal(store.snapshot().receipts.length, 20);
  } finally { await store.close(); }
}));
test('before-rename loses uncommitted bytes; after-commit loses only acknowledgement', async () => {
  for (const fault of ['before-rename', 'after-commit'] as const) await fixture(async path => {
    let store = await Store.create(path, 1);
    try {
      await assert.rejects(store.execute(reserve('a'), { fault }), /before-rename|acknowledgement lost/);
      await assert.rejects(store.execute(reserve('b')), /failed/);
      await store.close(); store = await Store.create(path, 1);
      assert.equal(store.snapshot().receipts.length, fault === 'before-rename' ? 0 : 1);
      assert.equal((await store.execute(reserve('a'))).status, 'held');
      assert.equal(store.snapshot().receipts.length, 1);
      assert.equal(used(store.snapshot()), 1);
    } finally { await store.close(); }
  });
});
test('corruption and wrong configuration fail closed; rejected command does not poison queue', async () => fixture(async path => {
  const store = await Store.create(path, 1);
  await assert.rejects(store.execute(reserve('bad', -1)), /quantity/);
  assert.equal((await store.execute(reserve('ok'))).status, 'held');
  await store.close();
  await assert.rejects(Store.create(path, 2), /configuration/);
  const saved = await readFile(path, 'utf8');
  await writeFile(path, '{broken');
  await assert.rejects(Store.create(path, 1), SyntaxError);
  await writeFile(path, saved.replace('"capacity":1', '"capacity":0'));
  await assert.rejects(Store.create(path, 1), /capacity exceeded/);
}));
