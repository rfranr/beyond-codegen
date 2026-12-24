mod admission;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::io::{self, BufRead, Write};

#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
enum Status { None, Held, Confirmed, Cancelled, Exists, SoldOut, Missing, InvalidTransition, KeyConflict }
#[derive(Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Kind { Reserve, Confirm, Cancel }
#[derive(Clone, PartialEq, Eq, Serialize, Deserialize)]
struct Command { kind: Kind, id: String, key: String, quantity: u32 }
#[derive(Deserialize)]
struct Configuration { capacity: u32, ids: Vec<String> }
#[derive(Deserialize)]
struct Request { configuration: Configuration, commands: Vec<Command> }
#[derive(Clone, Serialize)]
struct Booking { status: Status, quantity: u32 }
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct View { bookings: BTreeMap<String, Booking>, available: u32, receipt_count: usize }
#[derive(Serialize)]
struct Event { command: Command, result: Status, view: View }
#[derive(Serialize)]
struct Response { initial: View, events: Vec<Event> }
struct Service {
    bookings: BTreeMap<String, Booking>,
    receipts: BTreeMap<String, (Command, Status)>,
    available: u32,
}
impl Service {
    fn new(config: Configuration) -> Self {
        Self { available: config.capacity, receipts: BTreeMap::new(),
            bookings: config.ids.into_iter().map(|id| (id, Booking { status: Status::None, quantity: 0 })).collect() }
    }
    fn observe(&self) -> View {
        View { bookings: self.bookings.clone(), available: self.available, receipt_count: self.receipts.len() }
    }
    fn execute(&mut self, command: &Command, mutant: bool) -> Status {
        use Status::*;
        if let Some((prior, result)) = self.receipts.get(&command.key) {
            return if prior == command { *result } else { KeyConflict };
        }
        let booking = self.bookings.get_mut(&command.id).expect("configured ID");
        let result = match (command.kind, booking.status) {
            (Kind::Reserve, None) => match admission::remaining(self.available, command.quantity) {
                std::option::Option::None => SoldOut,
                Some(next) => {
                    self.available = next;
                    booking.quantity = command.quantity; booking.status = Held; Held
                }
            },
            (Kind::Reserve, _) => Exists,
            (_, None) => Missing,
            (Kind::Confirm, Cancelled) => InvalidTransition,
            (Kind::Confirm, _) => { booking.status = Confirmed; Confirmed }
            (Kind::Cancel, Confirmed) if !mutant => InvalidTransition,
            (Kind::Cancel, _) => {
                if booking.status == Held || (mutant && booking.status == Confirmed) {
                    self.available += booking.quantity;
                }
                booking.status = Cancelled; Cancelled
            }
        };
        self.receipts.insert(command.key.clone(), (command.clone(), result));
        result
    }
}
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mutant = std::env::args().any(|arg| arg == "--mutant");
    let mut output = io::BufWriter::new(io::stdout().lock());
    for line in io::stdin().lock().lines() {
        let request: Request = serde_json::from_str(&line?)?;
        let mut service = Service::new(request.configuration);
        let initial = service.observe();
        let events = request.commands.into_iter().map(|command| {
            let result = service.execute(&command, mutant);
            Event { command, result, view: service.observe() }
        }).collect();
        serde_json::to_writer(&mut output, &Response { initial, events })?;
        writeln!(output)?;
    }
    Ok(())
}
