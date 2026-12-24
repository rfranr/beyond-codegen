module TicketProgram
open System
open System.Text.Json
open System.Collections.Generic
open TicketDomain

let property (name: string) (element: JsonElement) = element.GetProperty(name)
let text name element = (property name element).GetString()
let number name element = (property name element).GetInt32()
let parseCommand element =
    let action =
        match text "kind" element with
        | "reserve" -> Reserve (Quantity.create (number "quantity" element))
        | "confirm" -> Confirm
        | "cancel" -> Cancel
        | _ -> invalidArg "kind" "unknown command"
    { Id = text "id" element; Key = text "key" element; Action = action }
let observe state =
    let bookings = Dictionary<string, obj>()
    for KeyValue(id, booking) in state.Bookings do
        let status, quantity = bookingView booking
        bookings.Add(id, box {| status = status; quantity = quantity |})
    {| bookings = bookings; available = state.Available; receiptCount = state.Receipts.Count |}

[<EntryPoint>]
let main args =
    let mutant = Array.contains "--mutant" args
    let mutable line = Console.ReadLine()
    while not (isNull line) do
        use document = JsonDocument.Parse(line)
        let root = document.RootElement
        let config = property "configuration" root
        let ids = (property "ids" config).EnumerateArray() |> Seq.map (fun x -> x.GetString())
        let mutable state = initial (number "capacity" config) ids
        let start = observe state
        let events = ResizeArray<obj>()
        for wire in (property "commands" root).EnumerateArray() do
            let result, next = execute mutant (parseCommand wire) state
            state <- next
            events.Add(box {| command = wire; result = resultText result; view = observe state |})
        Console.WriteLine(JsonSerializer.Serialize({| initial = start; events = events |}))
        line <- Console.ReadLine()
    0
