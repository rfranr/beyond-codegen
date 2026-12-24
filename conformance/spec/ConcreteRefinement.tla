------------------------ MODULE ConcreteRefinement ------------------------
EXTENDS TicketInterface, Sequences
CONSTANT Broken
\* Independently written concrete MODEL, not an extracted TypeScript program.
VARIABLES flags, sizes, free, journal, beat
cvars == <<flags, sizes, free, journal, beat>>
StatusName == <<"none", "held", "confirmed", "cancelled">>
Matching(key) == {j \in 1..Len(journal) : journal[j].command.key = key}
Prior(key) == CHOOSE j \in Matching(key) : TRUE
AbstractBookings == [id \in IDs |-> [status |-> StatusName[flags[id] + 1], quantity |-> sizes[id]]]
AbstractLedger == [key \in Keys |->
    IF Matching(key) = {} THEN NoReceipt
    ELSE [present |-> TRUE, command |-> journal[Prior(key)].command,
          result |-> journal[Prior(key)].result]]
A == INSTANCE TicketBehavior WITH bookings <- AbstractBookings, ledger <- AbstractLedger
Init == /\ flags = [id \in IDs |-> 0]
        /\ sizes = [id \in IDs |-> 0]
        /\ free = Capacity /\ journal = <<>> /\ beat = FALSE
\* No A!Outcome/AfterBookings/AfterLedger calls in the concrete behavior.
Reply(c) ==
    IF Matching(c.key) # {} THEN
        IF journal[Prior(c.key)].command = c THEN journal[Prior(c.key)].result ELSE "key-conflict"
    ELSE IF c.kind = "reserve" THEN
        IF flags[c.id] # 0 THEN "exists"
        ELSE IF c.quantity <= free THEN "held" ELSE "sold-out"
    ELSE IF flags[c.id] = 0 THEN "missing"
    ELSE IF c.kind = "confirm" THEN
        IF flags[c.id] = 3 THEN "invalid-transition" ELSE "confirmed"
    ELSE IF flags[c.id] = 2 /\ ~Broken THEN "invalid-transition" ELSE "cancelled"
NewFlags(c) ==
    IF Matching(c.key) # {} THEN flags
    ELSE IF Reply(c) = "held" THEN [flags EXCEPT ![c.id] = 1]
    ELSE IF Reply(c) = "confirmed" THEN [flags EXCEPT ![c.id] = 2]
    ELSE IF Reply(c) = "cancelled" THEN [flags EXCEPT ![c.id] = 3]
    ELSE flags
NewSizes(c) == IF Matching(c.key) = {} /\ Reply(c) = "held"
               THEN [sizes EXCEPT ![c.id] = c.quantity] ELSE sizes
NewFree(c) ==
    IF Matching(c.key) # {} THEN free
    ELSE IF Reply(c) = "held" THEN free - c.quantity
    ELSE IF Reply(c) = "cancelled" /\ flags[c.id] \in {1, 2} THEN free + sizes[c.id]
    ELSE free
Commit(c) == /\ flags' = NewFlags(c) /\ sizes' = NewSizes(c) /\ free' = NewFree(c)
             /\ journal' = IF Matching(c.key) = {}
                   THEN Append(journal, [command |-> c, result |-> Reply(c)]) ELSE journal
             /\ UNCHANGED beat
Heartbeat == /\ beat' = ~beat /\ UNCHANGED <<flags, sizes, free, journal>>
Next == (\E c \in Commands : Commit(c)) \/ Heartbeat
ConcreteSpec == Init /\ [][Next]_cvars
\* The refinement mapping hides beat (a genuine abstract stuttering step)
\* and maps numeric flags + journal into specification bookings + ledger.
Refines == A!Spec
CacheConsistent == free = Capacity - A!Occupied(AbstractBookings, IDs)
OutputsRefine == \A c \in Commands : Reply(c) = A!Outcome(c)
ConcreteTypes == /\ flags \in [IDs -> 0..3]
                 /\ sizes \in [IDs -> {0} \cup Quantities]
                 /\ free \in 0..Capacity /\ beat \in BOOLEAN
                 /\ Len(journal) <= Cardinality(Keys)
=============================================================================
