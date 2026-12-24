import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from './store.ts';
const dir = await mkdtemp(join(tmpdir(), 'beyond-codegen-'));
let store = await Store.create(join(dir, 'tickets.json'), 1);
try {
  const request = { key: 'request-A', id: 'alice', kind: 'reserve', quantity: 1 } as const;
  console.log('Concurrent buyers:', await Promise.all([store.execute(request), store.execute({ ...request, key: 'request-B', id: 'bob' })]));
  console.log('Duplicate:', await store.execute(request));
  await store.close(); store = await Store.create(join(dir, 'tickets.json'), 1);
  console.log('After recovery:', store.snapshot());
} finally { await store.close(); await rm(dir, { recursive: true, force: true }); }
