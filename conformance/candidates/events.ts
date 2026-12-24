import type { Candidate, Command, Configuration, Booking, Status, Observation } from '../interface.ts';
type Entry = { command: Command; result: Status };
/** Append-only request history. Reconstructs public state from successful events. */
export class EventCandidate implements Candidate {
  private history: Entry[] = [];
  constructor(private config: Configuration) {}
  private reconstruct(): Record<string, Booking> {
    const state: Record<string, Booking> = Object.fromEntries(this.config.ids.map(id => [id, { status: 'none', quantity: 0 }]));
    for (const { command: c, result } of this.history) {
      if (c.kind === 'reserve' && result === 'held') state[c.id] = { quantity: c.quantity, status: 'held' };
      if (c.kind === 'confirm' && result === 'confirmed') state[c.id]!.status = 'confirmed';
      if (c.kind === 'cancel' && result === 'cancelled') state[c.id]!.status = 'cancelled';
    }
    return state;
  }
  execute(c: Command): Status {
    const prior = this.history.find(entry => entry.command.key === c.key);
    if (prior) {
      const a = prior.command;
      return a.id === c.id && a.kind === c.kind && a.quantity === c.quantity ? prior.result : 'key-conflict';
    }
    const view = this.observe(), booking = view.bookings[c.id]!;
    let result: Status = 'invalid-transition';
    if (c.kind === 'reserve') {
      result = booking.status !== 'none' ? 'exists' : c.quantity > view.available ? 'sold-out' : 'held';
    } else if (booking.status === 'none') result = 'missing';
    else if (c.kind === 'confirm' && booking.status !== 'cancelled') result = 'confirmed';
    else if (c.kind === 'cancel' && booking.status !== 'confirmed') result = 'cancelled';
    this.history.push({ command: { ...c }, result });
    return result;
  }
  observe(): Observation {
    const bookings = this.reconstruct();
    const occupied = Object.values(bookings).reduce((sum, b) => sum + (b.status === 'held' || b.status === 'confirmed' ? b.quantity : 0), 0);
    return { bookings, available: this.config.capacity - occupied, receiptCount: this.history.length };
  }
}
