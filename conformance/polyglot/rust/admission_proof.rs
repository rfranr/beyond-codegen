#[path = "admission.rs"]
mod admission;

// Symbolic over every u32 free/quantity pair satisfying the protocol precondition.
// No loops, recursion, finite test enumeration or ticket-state proof is involved.
#[kani::proof]
fn exact_remaining_capacity() {
    let free: u32 = kani::any();
    let quantity: u32 = kani::any();
    kani::assume(quantity > 0);
    let result = admission::remaining(free, quantity);
    assert_eq!(result.is_some(), quantity <= free);
    if let Some(next) = result {
        assert_eq!(next, free - quantity);
        assert!(next <= free);
    }
}
