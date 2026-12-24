import { Store, InjectedCrash, type Fault } from './store.ts';
import type { Command, Result } from './domain.ts';
/** OTP-inspired, not OTP: sequential worker restart + bounded retry + durable replay. */
export async function supervisedExecute(path: string, capacity: number, command: Command,
  faults: Fault[] = [], maxRestarts = 2): Promise<{ result: Result; restarts: number }> {
  for (let attempt = 0; ; attempt++) {
    const worker = await Store.create(path, capacity);
    try { return { result: await worker.execute(command, { fault: faults[attempt] }), restarts: attempt }; }
    catch (error) {
      if (!(error instanceof InjectedCrash) || attempt >= maxRestarts) throw error;
    } finally { await worker.close(); }
  }
}
