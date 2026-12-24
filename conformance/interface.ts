/** Wire types only. No business rules, oracle or implementation shared here. */
export type Command = { kind: 'reserve' | 'confirm' | 'cancel'; id: string; key: string; quantity: number };
export type Status = 'held' | 'confirmed' | 'cancelled' | 'exists' | 'sold-out' | 'missing' | 'invalid-transition' | 'key-conflict';
export type Booking = { status: 'none' | 'held' | 'confirmed' | 'cancelled'; quantity: number };
export type Configuration = { capacity: number; ids: string[] };
export type Observation = { bookings: Record<string, Booking>; available: number; receiptCount: number };
export type Event = { command: Command; result: Status; view: Observation };
export interface Candidate {
  execute(command: Command): Status;
  observe(): Observation;
}
export type Request = { configuration: Configuration; commands: Command[] };
export type Response = { initial: Observation; events: Event[] };
