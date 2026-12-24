-------------------------- MODULE TicketInterface -------------------------
EXTENDS Admission, FiniteSets
CONSTANTS IDs, Keys, Quantities, Capacity
ASSUME /\ IsFiniteSet(IDs) /\ IDs # {} /\ IsFiniteSet(Keys) /\ Keys # {}
       /\ Quantities \subseteq Nat \ {0} /\ IsFiniteSet(Quantities)
       /\ Capacity \in Nat
Commands ==
    [kind : {"reserve"}, id : IDs, key : Keys, quantity : Quantities]
    \cup [kind : {"confirm", "cancel"}, id : IDs, key : Keys, quantity : {0}]
EmptyBooking == [status |-> "none", quantity |-> 0]
NoReceipt == [present |-> FALSE, command |-> CHOOSE c \in Commands : TRUE, result |-> "unset"]
=============================================================================
