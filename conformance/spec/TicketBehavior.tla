-------------------------- MODULE TicketBehavior --------------------------
EXTENDS Admission, FiniteSets
CONSTANTS IDs, Keys, Quantities, Capacity
ASSUME /\ IsFiniteSet(IDs) /\ IDs # {} /\ IsFiniteSet(Keys) /\ Keys # {}
       /\ Quantities \subseteq Nat \ {0} /\ IsFiniteSet(Quantities)
       /\ Capacity \in Nat
VARIABLES bookings, ledger
vars == <<bookings, ledger>>
Commands ==
    [kind : {"reserve"}, id : IDs, key : Keys, quantity : Quantities]
    \cup [kind : {"confirm", "cancel"}, id : IDs, key : Keys, quantity : {0}]
EmptyBooking == [status |-> "none", quantity |-> 0]
NoReceipt == [present |-> FALSE, command |-> CHOOSE c \in Commands : TRUE, result |-> "unset"]
Init == /\ bookings = [id \in IDs |-> EmptyBooking]
        /\ ledger = [key \in Keys |-> NoReceipt]
RECURSIVE Occupied(_, _)
Occupied(bs, ids) == IF ids = {} THEN 0
    ELSE LET id == CHOOSE i \in ids : TRUE
         IN (IF bs[id].status \in {"held", "confirmed"} THEN bs[id].quantity ELSE 0)
            + Occupied(bs, ids \ {id})
Payload(c) == <<c.kind, c.id, c.quantity>>
Outcome(c) ==
    IF ledger[c.key].present THEN
        IF Payload(ledger[c.key].command) = Payload(c)
        THEN ledger[c.key].result ELSE "key-conflict"
    ELSE IF c.kind = "reserve" THEN
        IF bookings[c.id].status # "none" THEN "exists"
        ELSE IF Fits(Occupied(bookings, IDs), Capacity, c.quantity) THEN "held"
        ELSE "sold-out"
    ELSE IF bookings[c.id].status = "none" THEN "missing"
    ELSE IF c.kind = "confirm" THEN
        IF bookings[c.id].status = "cancelled" THEN "invalid-transition" ELSE "confirmed"
    ELSE IF bookings[c.id].status = "confirmed" THEN "invalid-transition" ELSE "cancelled"
AfterBookings(c) ==
    IF ledger[c.key].present THEN bookings
    ELSE IF c.kind = "reserve" /\ Outcome(c) = "held"
         THEN [bookings EXCEPT ![c.id] = [status |-> "held", quantity |-> c.quantity]]
    ELSE IF c.kind = "confirm" /\ Outcome(c) = "confirmed"
         THEN [bookings EXCEPT ![c.id].status = "confirmed"]
    ELSE IF c.kind = "cancel" /\ Outcome(c) = "cancelled"
         THEN [bookings EXCEPT ![c.id].status = "cancelled"]
    ELSE bookings
AfterLedger(c) == IF ledger[c.key].present THEN ledger
    ELSE [ledger EXCEPT ![c.key] = [present |-> TRUE, command |-> c, result |-> Outcome(c)]]
Apply(c) == /\ bookings' = AfterBookings(c)
            /\ ledger' = AfterLedger(c)
Next == \E c \in Commands : Apply(c)
Spec == Init /\ [][Next]_vars
\* These are specification operators, not a second hand-written test oracle.
Configuration == [capacity |-> Capacity, ids |-> IDs]
Replies == [c \in Commands |-> Outcome(c)]
Observation == [bookings |-> bookings,
                available |-> Capacity - Occupied(bookings, IDs),
                receiptCount |-> Cardinality({k \in Keys : ledger[k].present})]
TypeOK == /\ bookings \in [IDs -> [status : {"none", "held", "confirmed", "cancelled"},
                                   quantity : {0} \cup Quantities]]
          /\ ledger \in [Keys -> [present : BOOLEAN, command : Commands,
                result : {"unset", "held", "sold-out", "exists", "missing", "confirmed", "cancelled", "invalid-transition"}]]
NoOversell == Occupied(bookings, IDs) <= Capacity
=============================================================================
