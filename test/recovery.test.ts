import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { supervisedExecute } from '../src/supervisor.ts';
import { Store } from '../src/store.ts';
test('bounded supervision reloads durable state and retries the same key after a lost acknowledgement', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'supervision-'));
  const path = join(dir, 'tickets.json');
  const command = { kind: 'reserve', key: 'a', id: 'a', quantity: 1 } as const;
  try {
    const result = await supervisedExecute(path, 1, command, ['after-commit']);
    assert.deepEqual(result, { result: { status: 'held' }, restarts: 1 });
    const store = await Store.create(path, 1);
    assert.equal(store.snapshot().reservations.length, 1);
    await store.close();
    // Defect: a zero restart budget cannot recover even a transient injected crash.
    await assert.rejects(supervisedExecute(path, 1, command, ['before-rename'], 0), /before-rename/);
    await assert.rejects(supervisedExecute(path, 1, command, ['before-rename', 'before-rename', 'before-rename']), /before-rename/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
