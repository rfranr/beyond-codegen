/** Run only against RAC-instrumented Admission, never as the acceptance oracle. */
public final class RuntimeCheck {
    private RuntimeCheck() {}
    public static void main(String[] args) {
        boolean expectFailure = args.length == 1 && args[0].equals("--expect-rejection");
        try {
            int next = Admission.remaining(1, 1);
            if (expectFailure || next != 0) throw new IllegalStateException("unexpected runtime result");
            System.out.println("PASS JML runtime contract on one fitting request");
        } catch (org.jmlspecs.runtime.JmlAssertionError error) {
            if (!expectFailure || !error.getMessage().contains("postcondition")) throw error;
            System.out.println("REJECTED JML runtime postcondition mutant");
        }
    }
}
