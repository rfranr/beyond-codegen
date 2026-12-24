import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { initial, requireThat, transition, validateState, type Command, type Result, type State } from './domain.ts';
import type { Tracer } from '@opentelemetry/api';
import { SpanStatusCode } from '@opentelemetry/api';

export type Fault = 'before-rename' | 'after-commit';
export class InjectedCrash extends Error {}
/** POSIX local filesystem: sync new bytes, atomic replace, sync directory. */
export async function atomicWrite(path: string, text: string, fault?: Fault): Promise<void> {
  const temp = path + '.tmp';
  const handle = await open(temp, 'w', 0o600);
  try { await handle.writeFile(text); await handle.sync(); } finally { await handle.close(); }
  if (fault === 'before-rename') throw new InjectedCrash('before-rename');
  await rename(temp, path);
  const directory = await open(dirname(path), 'r');
  try { await directory.sync(); } finally { await directory.close(); }
  if (fault === 'after-commit') throw new InjectedCrash('after-commit: acknowledgement lost');
}
const owners = new Set<string>();
export class Store {
  private tail: Promise<unknown> = Promise.resolve();
  private failed = false;
  private closed = false;
  private constructor(private path: string, private state: State, private tracer?: Tracer) {}
  static async create(path: string, capacity: number, tracer?: Tracer): Promise<Store> {
    path = resolve(path);
    requireThat(!owners.has(path), 'snapshot already owned in this process');
    owners.add(path);
    try {
      await mkdir(dirname(path), { recursive: true });
      let state: State;
      try { state = JSON.parse(await readFile(path, 'utf8')) as State; validateState(state); }
      catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        state = initial(capacity); await atomicWrite(path, JSON.stringify(state));
      }
      requireThat(state.capacity === capacity, 'capacity differs from persisted configuration');
      // A stale staging file is uncommitted; never replay it.
      await unlink(path + '.tmp').catch(e => { if (e.code !== 'ENOENT') throw e; });
      return new Store(path, state, tracer);
    } catch (e) { owners.delete(path); throw e; }
  }
  snapshot(): State { return structuredClone(this.state); }
  execute(command: Command, options: { fault?: Fault; omitPersistenceSpan?: boolean } = {}): Promise<Result> {
    // Capture caller input before entering the asynchronous queue.
    const captured = structuredClone(command);
    const run = async () => {
      requireThat(!this.closed && !this.failed, 'store closed or failed; reopen before retry');
      return this.span('reservation.execute', async span => {
        span?.setAttribute('request.key', captured.key);
        const next = transition(this.state, captured);
        const persist = async () => {
          try { await atomicWrite(this.path, JSON.stringify(next.state), options.fault); }
          catch (e) { this.failed = true; throw e; } // Commit outcome may be unknown.
        };
        if (options.omitPersistenceSpan) await persist();
        else await this.span('snapshot.commit', persist);
        this.state = next.state;
        return next.result;
      });
    };
    const result = this.tail.then(run);
    this.tail = result.catch(() => {}); // A rejected command must not break queue progress.
    return result;
  }
  private async span<T>(name: string, fn: (span?: import('@opentelemetry/api').Span) => Promise<T>): Promise<T> {
    if (!this.tracer) return fn();
    return this.tracer.startActiveSpan(name, async span => {
      try { return await fn(span); }
      catch (e) { span.recordException(e as Error); span.setStatus({ code: SpanStatusCode.ERROR }); throw e; }
      finally { span.end(); }
    });
  }
  async close(): Promise<void> {
    await this.tail;
    if (this.closed) return;
    this.closed = true; owners.delete(this.path);
  }
}
