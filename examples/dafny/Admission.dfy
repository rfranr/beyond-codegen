method Admit(used: nat, capacity: nat, quantity: nat) returns (next: nat, accepted: bool)
  requires used <= capacity
  requires quantity > 0
  ensures used <= next <= capacity
  ensures accepted <==> quantity <= capacity - used
  ensures next == (if accepted then used + quantity else used)
{
  if quantity <= capacity - used {
    next := used + quantity;
    accepted := true;
  } else {
    next := used;
    accepted := false;
  }
}
method Main() {
  var next, accepted := Admit(0, 1, 1);
  assert next == 1 && accepted;
  var full, rejected := Admit(next, 1, 1);
  assert full == 1 && !rejected;
  print "Admission examples passed\n";
}
