----------------------- MODULE RemainingRefinement -----------------------
EXTENDS Admission, TLAPS
CONSTANT Capacity
ASSUME CapacityType == Capacity \in Nat
VARIABLE free
Positive == Nat \ {0}
RefinedUsed == Capacity - free
Bounds == free \in 0..Capacity
ConcreteInit == free = Capacity
ConcreteStep(q) == /\ q \in Positive
                   /\ free' = IF q <= free THEN free - q ELSE free
ConcreteNext == \E q \in Positive : ConcreteStep(q)
ConcreteSpec == ConcreteInit /\ [][ConcreteNext]_free
AbstractInit == RefinedUsed = 0
AbstractStep(q) == /\ q \in Positive
                   /\ RefinedUsed' = Admit(RefinedUsed, Capacity, q)
AbstractNext == \E q \in Positive : AbstractStep(q)
AbstractSpec == AbstractInit /\ [][AbstractNext]_RefinedUsed

THEOREM InitSimulation == ConcreteInit => Bounds /\ AbstractInit
BY SMT, CapacityType DEF ConcreteInit, Bounds, AbstractInit, RefinedUsed

THEOREM AcceptanceRefines ==
    ASSUME NEW q \in Positive, Bounds
    PROVE (q <= free) <=> Fits(RefinedUsed, Capacity, q)
BY SMT, CapacityType DEF Bounds, RefinedUsed, Fits, Positive

THEOREM StepSimulation ==
    ASSUME NEW q, Bounds, ConcreteStep(q)
    PROVE Bounds' /\ AbstractStep(q)
BY SMT, CapacityType DEF Bounds, ConcreteStep, AbstractStep, RefinedUsed, Admit, Fits, Positive

THEOREM NextSimulation ==
    Bounds /\ [ConcreteNext]_free => Bounds' /\ [AbstractNext]_RefinedUsed
BY SMT, CapacityType DEF Bounds, ConcreteNext, ConcreteStep, AbstractNext,
    AbstractStep, RefinedUsed, Admit, Fits, Positive

THEOREM BoundsInvariant == ConcreteSpec => []Bounds
<1>1. ConcreteInit => Bounds BY InitSimulation
<1>2. Bounds /\ [ConcreteNext]_free => Bounds' BY NextSimulation
<1> QED BY <1>1, <1>2, PTL DEF ConcreteSpec

\* Actual temporal refinement, not a bounded model check or a TypeScript proof.
THEOREM Refinement == ConcreteSpec => AbstractSpec
<1>1. ConcreteSpec => []Bounds BY BoundsInvariant
<1>2. ConcreteInit => AbstractInit BY InitSimulation
<1>3. Bounds /\ [ConcreteNext]_free => [AbstractNext]_RefinedUsed
  BY NextSimulation
<1> QED BY <1>1, <1>2, <1>3, PTL DEF ConcreteSpec, AbstractSpec
=============================================================================
