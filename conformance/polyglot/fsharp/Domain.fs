module TicketDomain

// No zero quantity in an allocated booking; none cannot carry an allocation.
// This models shapes, not correctness of the transition policy.
type Quantity = private Quantity of int
module Quantity =
    let create n = if n > 0 then Quantity n else invalidArg "quantity" "positive quantity required"
    let value (Quantity n) = n

type Booking = Absent | Held of Quantity | Confirmed of Quantity | Cancelled of Quantity
type Action = Reserve of Quantity | Confirm | Cancel
type Command = { Id: string; Key: string; Action: Action }
type Result = HeldResult | ConfirmedResult | CancelledResult | Exists | SoldOut | Missing | InvalidTransition | KeyConflict
let resultText = function
    | HeldResult -> "held" | ConfirmedResult -> "confirmed" | CancelledResult -> "cancelled"
    | Exists -> "exists" | SoldOut -> "sold-out" | Missing -> "missing"
    | InvalidTransition -> "invalid-transition" | KeyConflict -> "key-conflict"
let bookingView = function
    | Absent -> "none", 0
    | Held q -> "held", Quantity.value q
    | Confirmed q -> "confirmed", Quantity.value q
    | Cancelled q -> "cancelled", Quantity.value q

type State = { Bookings: Map<string, Booking>; Receipts: Map<string, Command * Result>; Available: int }
let initial capacity ids =
    { Bookings = ids |> Seq.map (fun id -> id, Absent) |> Map.ofSeq; Receipts = Map.empty; Available = capacity }

let execute mutant command state =
    match Map.tryFind command.Key state.Receipts with
    | Some (prior, result) -> (if prior = command then result else KeyConflict), state
    | None ->
        let booking = state.Bookings[command.Id]
        let result, next, available =
            match command.Action, booking with
            | Reserve _, (Held _ | Confirmed _ | Cancelled _) -> Exists, booking, state.Available
            | Reserve q, Absent when Quantity.value q > state.Available -> SoldOut, booking, state.Available
            | Reserve q, Absent -> HeldResult, Held q, state.Available - Quantity.value q
            | (Confirm | Cancel), Absent -> Missing, booking, state.Available
            | Confirm, Cancelled _ -> InvalidTransition, booking, state.Available
            | Confirm, (Held q | Confirmed q) -> ConfirmedResult, Confirmed q, state.Available
            | Cancel, Confirmed _ when not mutant -> InvalidTransition, booking, state.Available
            | Cancel, (Held q | Confirmed q) -> CancelledResult, Cancelled q, state.Available + Quantity.value q
            | Cancel, Cancelled _ -> CancelledResult, booking, state.Available
        result, { Bookings = Map.add command.Id next state.Bookings
                  Receipts = Map.add command.Key (command, result) state.Receipts; Available = available }
