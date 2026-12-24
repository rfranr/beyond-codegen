/// Admission arithmetic used by the executable, not an alternative ticket oracle.
pub fn remaining(free: u32, quantity: u32) -> Option<u32> {
    if quantity <= free { Some(free - quantity) } else { None }
}
