---------------------------- MODULE Admission ----------------------------
EXTENDS Integers
\* Implementation-independent admission rule, shared by behavior and proof.
Fits(used, capacity, quantity) == quantity <= capacity - used
Admit(used, capacity, quantity) ==
    IF Fits(used, capacity, quantity) THEN used + quantity ELSE used
=============================================================================
