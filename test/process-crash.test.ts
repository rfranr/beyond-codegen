import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Store } from '../src/store.ts';
test('SIGKILL process at both injected persistence boundaries; new process owner recovers', { timeout: 15000 }, async () => {
  for (const fault of ['before-rename', 'after-commit'] as const) {
    const dir = await mkdtemp(join(tmpdir(), 'process-crash-'));
    const path = join(dir, 'tickets.json');
    const child = fork('examples/crash-worker.ts', [path, fault], { execArgv: ['--import', 'tsx'], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    try {
      await new Promise<void>((resolve, reject) => {
        const deadline = setTimeout(() => reject(new Error('Worker did not reach persistence boundary')), 5000);
        child.once('error', error => { clearTimeout(deadline); reject(error); });
        child.once('exit', code => { clearTimeout(deadline); reject(new Error(`Worker exited before kill: ${code}`)); });
        child.once('message', message => {
          clearTimeout(deadline);
          if ((message as { ready: boolean }).ready !== true) reject(new Error('Unexpected worker message'));
          else resolve();
        });
      });
      const exited = new Promise<NodeJS.Signals | null>(resolve => child.once('exit', (_code, signal) => resolve(signal)));
      child.kill('SIGKILL');
      assert.equal(await exited, 'SIGKILL');
      const recovered = await Store.create(path, 1);
      try {
        assert.equal(recovered.snapshot().receipts.length, fault === 'after-commit' ? 1 : 0);
        assert.equal((await recovered.execute({ kind: 'reserve', key: 'a', id: 'a', quantity: 1 })).status, 'held');
        assert.equal(recovered.snapshot().reservations.length, 1);
      } finally { await recovered.close(); }
    } finally { child.kill('SIGKILL'); await rm(dir, { recursive: true, force: true }); }
  }
});
