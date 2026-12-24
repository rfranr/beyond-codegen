/** Arithmetic helper actually called by the candidate; not a full workflow proof. */
public final class Admission {
    private Admission() {}
    /*@ public normal_behavior
      @ requires free >= 0 && quantity > 0;
      @ assignable \nothing;
      @ ensures (\result >= 0) <==> (quantity <= free);
      @ ensures \result == (quantity <= free ? free - quantity : -1);
      @*/
    public static int remaining(int free, int quantity) {
        return quantity <= free ? free - quantity : -1;
    }
}
