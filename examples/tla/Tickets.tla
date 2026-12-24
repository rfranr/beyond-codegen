---------------------------- MODULE Tickets ----------------------------
EXTENDS Naturals, FiniteSets
CONSTANTS Buyers, Capacity, Broken
VARIABLES phase, observed, status
vars == <<phase, observed, status>>
Active == {b \in Buyers : status[b] \in {"held", "confirmed"}}
Init == /\ phase = [b \in Buyers |-> "read"]
        /\ observed = [b \in Buyers |-> 0]
        /\ status = [b \in Buyers |-> "none"]
Read(b) == /\ phase[b] = "read"
           /\ observed' = [observed EXCEPT ![b] = Cardinality(Active)]
           /\ phase' = [phase EXCEPT ![b] = "commit"]
           /\ UNCHANGED status
Commit(b) == /\ phase[b] = "commit"
             /\ LET count == IF Broken THEN observed[b] ELSE Cardinality(Active)
                IN status' = [status EXCEPT ![b] = IF count < Capacity THEN "held" ELSE "none"]
             /\ phase' = [phase EXCEPT ![b] = "done"]
             /\ UNCHANGED observed
Confirm(b) == /\ status[b] = "held"
              /\ status' = [status EXCEPT ![b] = "confirmed"]
              /\ UNCHANGED <<phase, observed>>
Cancel(b) == /\ status[b] = "held"
             /\ status' = [status EXCEPT ![b] = "cancelled"]
             /\ UNCHANGED <<phase, observed>>
Next == \E b \in Buyers : Read(b) \/ Commit(b) \/ Confirm(b) \/ Cancel(b)
Spec == Init /\ [][Next]_vars
TypeOK == /\ phase \in [Buyers -> {"read", "commit", "done"}]
          /\ observed \in [Buyers -> 0..Cardinality(Buyers)]
          /\ status \in [Buyers -> {"none", "held", "confirmed", "cancelled"}]
NoOversell == Cardinality(Active) <= Capacity
=============================================================================
