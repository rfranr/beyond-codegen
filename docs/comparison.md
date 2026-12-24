# What each technique actually establishes

All statements are scoped to this repository's checked artifacts. “Proof” is reserved for discharged source-level verification conditions, not passing tests. Costs are qualitative, not benchmarks.

| Approach | Verified here | What it does not establish | Practical cost / best use |
|---|---|---|---|
| TLA+ / TLC | No oversell in all 45 reachable good-model states for 2 unit buyers / capacity 1; stale-read mutant counterexample | Arbitrary-size safety, liveness, storage correctness, or TypeScript refinement | Java + explicit state model; state-space growth. Use to decide protocol atomicity before coding. |
| Alloy | Positive allocation witness; no GoodCapacity counterexample within scope 4 / 5-bit integers; BrokenCapacity counterexample | Unbounded theorem, temporal protocol correctness or executable-code equivalence | Java + relational modeling; scope and integer bounds must be reviewed. Use for structural constraints. |
| Dafny | Admission kernel contract discharged (2 verified); executable examples pass; +1 mutant rejected | TypeScript correctness, I/O, concurrency, or caller compliance without further proof | Separate language + solver + .NET SDK for execution; strong specs and proof maintenance. Use for tiny critical kernels. |
| SPARK / GNATprove | All 3 reported kernel checks proved, including range check; compiled examples pass; +1 mutant rejected | Whole ticket app, file durability, distributed behavior, or unproved integration | Large compiler/prover bundle; bounded integer discipline. Use where machine arithmetic and Ada integration matter. |
| Design by Contract | Executed boundaries reject malformed quantities, conflicting keys, invalid states and capacity-guard mutation | Universal correctness, cross-process exclusion, semantic integrity of forged snapshots | Always-on runtime work; snapshot validation is linear in growing history. Use as immediate executable rules. |
| fast-check | 300 oracle-checked histories; negative property shrinks to quantity 4; 200 migration round trips | Exhaustiveness, probability of correctness, or independence of an incorrect oracle | Node-only tests; generators, oracle and seed/version maintenance. Use to explore combinations cheaply. |
| OpenTelemetry | In-memory export of related parent/child error spans; missing-child instrumentation detected | Business invariants, transaction outcome from error status alone, or complete production telemetry | Context + SDK + instrumented boundaries; operational sampling/privacy/cardinality tradeoffs. Use to explain observed runs. |
| OTP supervision / inspired TypeScript loop | Real permanent-child restart reloads count; temporary-child defect detected; TS bounded retries preserve request identity | Exactly-once external effects, arbitrary OS-crash supervision in TS, recovery from corrupt storage | OTP runtime (Docker here), restart policy and durable protocol; can amplify deterministic failures. Use for worker availability. |
| Deterministic simulation | All 6 selected client-step merges; exact stale-read replay; good path uses real pure transition | Full JS scheduling, network/storage faults, workload failure probability or exhaustive real-world execution | Small injected scheduler + event log; realism and state-space tradeoff. Use for stable race regression tests. |
| Migration + rollback checks | Representation invariant; 200 generated round trips; byte-exact offline rollback; newer-write refusal | Formal migration theorem, live/rolling compatibility, lossless rollback after new writes or disaster recovery | Stop-writer window, immutable local backup and validation; deliberately conservative. Use before changing representation. |

## Composition, not substitution

1. Models choose the atomic boundary; a refinement gap remains until an implementation connection is established.
2. Kernel proofs establish narrow source obligations; they do not certify another language's code.
3. Contracts assert runtime rules; generated tests exercise them and compare stronger behavior with an oracle.
4. Traces describe observed execution; durable receipts, not traces, resolve uncertain outcomes.
5. Supervision restores availability only when restart also restores coherent state.
6. Simulation reproduces selected schedules; real process-crash tests exercise actual filesystem boundaries.
7. Evolution must preserve both state meaning and the retry/receipt history. A backup is not a license to erase newer writes.
