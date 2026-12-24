import com.google.gson.Gson;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Typed wire records; Gson is the only external dependency. Valid protocol inputs only. */
public final class TicketCandidate {
    enum Kind { reserve, confirm, cancel }
    record Command(Kind kind, String id, String key, int quantity) {}
    record Configuration(int capacity, List<String> ids) {}
    record Request(Configuration configuration, List<Command> commands) {}
    record Booking(String status, int quantity) {}
    record Receipt(Kind kind, String id, int quantity, String result) {
        boolean matches(Command c) { return kind == c.kind() && id.equals(c.id()) && quantity == c.quantity(); }
    }
    record View(Map<String, Booking> bookings, int available, int receiptCount) {}
    record Event(Command command, String result, View view) {}
    record Response(View initial, List<Event> events) {}

    static final class Service {
        private final Map<String, Booking> bookings = new TreeMap<>();
        private final Map<String, Receipt> receipts = new HashMap<>();
        private int available;
        Service(Configuration config) {
            available = config.capacity();
            config.ids().forEach(id -> bookings.put(id, new Booking("none", 0)));
        }
        View observe() { return new View(new TreeMap<>(bookings), available, receipts.size()); }
        String execute(Command c, boolean mutant) {
            Receipt prior = receipts.get(c.key());
            if (prior != null) return prior.matches(c) ? prior.result() : "key-conflict";
            Booking b = Objects.requireNonNull(bookings.get(c.id()));
            String result = switch (c.kind()) {
                case reserve -> {
                    if (!b.status().equals("none")) yield "exists";
                    int next = Admission.remaining(available, c.quantity());
                    if (next < 0) yield "sold-out";
                    available = next;
                    bookings.put(c.id(), new Booking("held", c.quantity()));
                    yield "held";
                }
                case confirm -> {
                    if (b.status().equals("none")) yield "missing";
                    if (b.status().equals("cancelled")) yield "invalid-transition";
                    bookings.put(c.id(), new Booking("confirmed", b.quantity()));
                    yield "confirmed";
                }
                case cancel -> {
                    if (b.status().equals("none")) yield "missing";
                    if (b.status().equals("confirmed") && !mutant) yield "invalid-transition";
                    if (b.status().equals("held") || (mutant && b.status().equals("confirmed"))) available += b.quantity();
                    bookings.put(c.id(), new Booking("cancelled", b.quantity()));
                    yield "cancelled";
                }
            };
            receipts.put(c.key(), new Receipt(c.kind(), c.id(), c.quantity(), result));
            return result;
        }
    }
    public static void main(String[] args) throws IOException {
        boolean mutant = Arrays.asList(args).contains("--mutant");
        Gson json = new Gson();
        try (var input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
             var output = new BufferedWriter(new OutputStreamWriter(System.out, StandardCharsets.UTF_8))) {
            for (String line; (line = input.readLine()) != null;) {
                Request request = json.fromJson(line, Request.class);
                Service service = new Service(request.configuration());
                View initial = service.observe();
                List<Event> events = new ArrayList<>();
                for (Command command : request.commands()) {
                    String result = service.execute(command, mutant);
                    events.add(new Event(command, result, service.observe()));
                }
                output.write(json.toJson(new Response(initial, events)));
                output.newLine();
            }
        }
    }
}
