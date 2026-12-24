import { MapCandidate } from './map.ts';
import type { Command, Status } from '../interface.ts';
/** Wrong: replays current resource status rather than the original response. */
export class ReplayMutant extends MapCandidate {
  private seen = new Map<string, Command>();
  override execute(c: Command): Status {
    const old = this.seen.get(c.key);
    const result = super.execute(c);
    this.seen.set(c.key, { ...c });
    if (old && old.kind === c.kind && old.id === c.id && old.quantity === c.quantity) {
      const current = this.observe().bookings[c.id]!.status;
      if (current !== 'none') return current;
    }
    return result;
  }
}
/** Evades every length <= 3 test. Demonstrates the limits of black-box testing. */
export class DelayedMutant extends MapCandidate {
  private calls = 0;
  override execute(c: Command): Status {
    const result = super.execute(c);
    return ++this.calls > 3 ? (result === 'missing' ? 'exists' : 'missing') : result;
  }
}
