import { ContractError, initial, transition, used, type State, type Command as OriginalCommand } from '../../src/domain.ts';
import type { Candidate, Command, Configuration, Observation, Status } from '../interface.ts';
/** Adapter is part of this candidate, NOT part of the oracle/verifier.
 * Makes the existing reference application's public pure domain API interchangeable.
 */
export class ReferenceCandidate implements Candidate {
  private state: State;
  constructor(private configuration: Configuration) { this.state = initial(configuration.capacity); }
  execute(command: Command): Status {
    const adapted: OriginalCommand = command.kind === 'reserve'
      ? { kind: 'reserve', id: command.id, key: command.key, quantity: command.quantity }
      : { kind: command.kind, id: command.id, key: command.key };
    try {
      const next = transition(this.state, adapted);
      this.state = next.state;
      return next.result.status;
    } catch (error) {
      if (error instanceof ContractError && error.message === 'idempotency key conflict') return 'key-conflict';
      throw error;
    }
  }
  observe(): Observation {
    return {
      bookings: Object.fromEntries(this.configuration.ids.map(id => {
        const booking = this.state.reservations.find(r => r.id === id);
        return [id, booking ? { quantity: booking.quantity, status: booking.status } : { quantity: 0, status: 'none' }];
      })),
      available: this.state.capacity - used(this.state), receiptCount: this.state.receipts.length
    };
  }
}
