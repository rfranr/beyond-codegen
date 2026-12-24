import { Store, type Fault } from '../src/store.ts';
const [path, fault] = process.argv.slice(2);
if (!path || !['before-rename', 'after-commit'].includes(fault ?? '') || !process.send) throw new Error('Run via the process-crash test');
const store = await Store.create(path, 1);
try { await store.execute({ kind: 'reserve', key: 'a', id: 'a', quantity: 1 }, { fault: fault as Fault }); }
catch (error) {
  process.send({ ready: true, error: (error as Error).message });
  // Deliberately never close: the parent must SIGKILL this OS process.
  setInterval(() => {}, 1000);
}
