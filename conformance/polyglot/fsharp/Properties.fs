module TicketProperties
open FsCheck
open TicketDomain

// Metamorphic checks of the actual domain module, not a second reservation oracle.
let command index (value: int) =
    let n = uint32 value
    let action = match n % 3u with
                 | 0u -> Reserve (Quantity.create (1 + int (n % 4u)))
                 | 1u -> Confirm
                 | _ -> Cancel
    { Id = if n % 2u = 0u then "alice" else "bob"
      Key = sprintf "k%d" (index % 7); Action = action }

let replayStable loseReceipts (inputs: int list) =
    let rec walk state commands =
        match commands with
        | [] -> true
        | c :: rest ->
            let result, next = execute false c state
            // Negative control: simulate lost receipt memory before retrying the same request.
            let retryState = if loseReceipts then { next with Receipts = Map.empty } else next
            let replay, after = execute false c retryState
            result = replay && next = after && walk next rest
    inputs |> List.truncate 60 |> List.mapi command |> walk (initial 5 ["alice"; "bob"])

[<EntryPoint>]
let main _ =
    let replay = Some { Rnd = Rnd(20261224UL); Size = None }
    let config = Config.QuickThrowOnFailure.WithMaxTest(300).WithEndSize(60).WithReplay(replay)
    Check.One("receipt replay is stable", config, replayStable false)
    Check.One("positive quantity round trip", config, fun (PositiveInt n) -> Quantity.value (Quantity.create n) = n)
    let mutable rejected = false
    let negativeRunner =
        { new IRunner with
            member _.OnStartFixture _ = ()
            member _.OnArguments(_, _, _) = ()
            member _.OnShrink(_, _) = ()
            member _.OnFinished(_, result) =
                printfn "Receipt-loss negative control: %A" result
                match result with
                | TestResult.Failed _ -> rejected <- true
                | _ -> () }
    Check.One("receipt-loss mutant", config.WithRunner(negativeRunner), replayStable true)
    if not rejected then failwith "FsCheck did not reject the receipt-loss mutant"
    let mutable invalidRejected = false
    try Quantity.create 0 |> ignore with :? System.ArgumentException -> invalidRejected <- true
    if not invalidRejected then failwith "smart constructor accepted zero"
    printfn "PASS FsCheck: two properties x 300 cases; receipt-loss mutant rejected; invalid quantity rejected"
    0
