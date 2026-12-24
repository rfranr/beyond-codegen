import type { Candidate, Command, Configuration, Booking, Status, Observation } from '../interface.ts';
/** Imperative maps with cached free inventory. No specification/verifier imports. */
export class MapCandidate implements Candidate {
  private slots = new Map<string, Booking>();
  private receipts = new Map<string, { signature: string; result: Status }>();
  private free: number;
  constructor(config: Configuration) {
    this.free = config.capacity;
    for (const id of config.ids) this.slots.set(id, { status: 'none', quantity: 0 });
  }
  execute(c: Command): Status {
    const signature = JSON.stringify([c.kind, c.id, c.quantity]);
    const prior = this.receipts.get(c.key);
    if (prior) return signature === prior.signature ? prior.result : 'key-conflict';
    const slot = this.slots.get(c.id)!;
    let result: Status;
    switch (c.kind) {
      case 'reserve':
        if (slot.status !== 'none') result = 'exists';
        else if (c.quantity > this.free) result = 'sold-out';
        else { slot.status = 'held'; slot.quantity = c.quantity; this.free -= c.quantity; result = 'held'; }
        break;
      case 'confirm':
        if (slot.status === 'none') result = 'missing';
        else if (slot.status === 'cancelled') result = 'invalid-transition';
        else { slot.status = 'confirmed'; result = 'confirmed'; }
        break;
      case 'cancel':
        if (slot.status === 'none') result = 'missing';
        else if (slot.status === 'confirmed') result = 'invalid-transition';
        else {
          if (slot.status === 'held') this.free += slot.quantity;
          slot.status = 'cancelled'; result = 'cancelled';
        }
        break;
    }
    this.receipts.set(c.key, { signature, result });
    return result;
  }
  observe(): Observation {
    return { bookings: Object.fromEntries([...this.slots].map(([id, slot]) => [id, { ...slot }])), available: this.free, receiptCount: this.receipts.size };
  }
}
