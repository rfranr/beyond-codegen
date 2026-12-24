module tickets
sig Ticket {}
sig Key {}
sig Reservation { seat: one Ticket, key: one Key }
fact UniqueKeys { all disj a, b: Reservation | a.key != b.key }
pred Good { all t: Ticket | lone seat.t }
pred Broken { some Reservation }
assert GoodCapacity { Good implies #Reservation <= #Ticket }
assert BrokenCapacity { Broken implies #Reservation <= #Ticket }
// A positive instance prevents a vacuous 'success' from an impossible predicate.
run Good for 4 but exactly 2 Reservation, exactly 2 Ticket, 5 Int
check GoodCapacity for 4 but 5 Int
check BrokenCapacity for 4 but 5 Int
