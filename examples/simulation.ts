import { initial, transition, used, validateState, type State } from '../src/domain.ts';
export type Buyer = 'alice' | 'bob';
export type Event = { tick: number; buyer: Buyer; phase: 'read' | 'commit'; observed: number; used: number };
/** Enumerates every merge of two read-before-commit clients: C(4,2) = 6. */
export function schedules(prefix: Buyer[] = [], a = 0, b = 0): Buyer[][] {
  if (a === 2 && b === 2) return [prefix];
  return [...(a < 2 ? schedules([...prefix, 'alice'], a + 1, b) : []),
    ...(b < 2 ? schedules([...prefix, 'bob'], a, b + 1) : [])];
}
export function simulate(schedule: Buyer[], broken: boolean): { state: State; events: Event[]; violation: boolean } {
  let state = initial(1);
  const reads = new Map<Buyer, number>();
  const done = new Set<Buyer>();
  const events: Event[] = [];
  for (const [tick, buyer] of schedule.entries()) {
    if (done.has(buyer)) throw new Error('client already committed');
    const phase = reads.has(buyer) ? 'commit' : 'read';
    if (phase === 'read') reads.set(buyer, used(state));
    else {
      done.add(buyer);
      if (broken) {
        // Intentional race: cached availability is checked outside the commit boundary.
        if (reads.get(buyer)! < state.capacity) state.reservations.push({ id: buyer, quantity: 1, status: 'held' });
      } else state = transition(state, { kind: 'reserve', key: buyer, id: buyer, quantity: 1 }).state;
    }
    events.push({ tick, buyer, phase, observed: reads.get(buyer)!, used: used(state) });
  }
  let violation = false;
  try { validateState(state); } catch { violation = true; }
  return { state, events, violation };
}
