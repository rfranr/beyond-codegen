# Independent conformance boundary

The authority is **`spec/TicketBehavior.tla`**, with the input vocabulary in `spec/TicketInterface.tla` and arithmetic admission in `spec/Admission.tla`. No candidate imports the specification or verifier. No verifier imports a candidate's implementation or the existing `src/domain.ts`.

## Run

With the original Java 21 / Node 24 / Python / Docker prerequisites and `.tools/tla2tools.jar` installed:

```sh
npm run verify:conformance
```

This builds standalone candidate bundles, evaluates the TLA+ specification with TLC, cross-checks the exported state count with a normal TLC run, generates tests from that relation, runs candidates in restricted containers and checks their public traces. Five verifier unit tests additionally check rejection of corrupted observations and malformed relations. A separate policy-authority test changes only an artifact copy of the specification and verifies that the unchanged map candidate's traces are rejected under the new policy.

For **N independently supplied implementations**, implement the wire interface below, compile each to a self-contained `.mjs` file using only Node built-ins, and pass their paths (never run untrusted candidates directly on the host):

```sh
python3 scripts/verify-conformance.py \
  --candidate artifacts/conformance/candidates/map.mjs \
  --candidate artifacts/conformance/candidates/events.mjs
```

In custom-candidate mode **every candidate must pass**; a conformance mismatch exits 1. The default demonstration instead asserts that known mutants are rejected. Candidates must be trusted only as container workloads, not as host build scripts. The supplied build uses esbuild without candidate plugins.

## Polyglot executables

The [polyglot experiment](../docs/polyglot-conformance.md) preserves this exact interface, TLA+ source, relation checker and campaigns. Run `npm run verify:polyglot` with Rust/cargo, Java 21 JDK, .NET 8 SDK and Docker to build and judge the TypeScript map baseline plus Rust, F# and Java payloads. Each new language also has a confirmed-cancellation mutant; all three are independently rejected in every campaign. `scripts/verify-polyglot.py` records byte-identical request hashes, source metrics, wall times and per-runtime sandbox probes under ignored `artifacts/polyglot/`.

The existing `sandbox.run_candidate` retains legacy `.mjs` defaults and accepts trusted keyword-only `image` and `argv` for isolated executables. Directory payloads mount read-only at `/candidate`; single legacy bundles mount at `/candidate.mjs`. No additional mounts are accepted, and Docker's entrypoint is explicitly set by the host. Runtime digests and argv are host harness configuration, not candidate-supplied policy. The existing CLI `--candidate` still means a Node bundle; the polyglot runner supplies the new runtime configurations. Do not mount host runtime directories or run arbitrary candidate builds on the host.

Supplementary `npm run verify:polyglot:extra` runs selected Kani/OpenJML arithmetic checks and FsCheck properties after `python3 scripts/setup-polyglot-tools.py`. These are **not a second behavioral oracle** or full-program refinement proof. Their exact assumptions, observed exits and limits are in the report. The optional proof tools are not needed for external conformance.

## Common interface

One UTF-8 NDJSON input line starts an independent fresh service instance:

```json
{"configuration":{"capacity":1,"ids":["alice","bob"]},"commands":[{"kind":"reserve","id":"alice","key":"k0","quantity":1}]}
```

Exactly one NDJSON output line is required, with no logging on stdout/stderr:

```json
{"initial":{"bookings":{"alice":{"status":"none","quantity":0},"bob":{"status":"none","quantity":0}},"available":1,"receiptCount":0},"events":[{"command":{"kind":"reserve","id":"alice","key":"k0","quantity":1},"result":"held","view":{"bookings":{"alice":{"status":"held","quantity":1},"bob":{"status":"none","quantity":0}},"available":0,"receiptCount":1}}]}
```

`interface.ts` contains the wire types only. Each command has `kind`, `id`, `key`, `quantity`; non-reserve commands have quantity **0**. Observations include a booking entry for every configured ID, available inventory and receipt count. Results are statuses, including `key-conflict` rather than an exception. JSON object order is immaterial; event order and JSON types are strict. A whole trace is a sequence of completed public operations, not internal state telemetry.

The finite configuration uses two IDs, three keys, quantities 1/2, capacity 1 and **24 commands**. The TLA+ source is parameterized; only this configured valid input domain is tested by the supplied campaign. Keys bind original payloads/results, held and confirmed reservations consume inventory, confirmed/cancelled states are terminal under the policy, and rejected fresh-key requests are recorded. The source of those rules is the TLA+ text, not this prose or the candidate code.

The original persistent Store is preserved. These interchangeable implementations exercise a **sequential, in-memory behavioral interface**, not crash persistence, malformed-input handling, arbitrary identifiers or concurrent invocation/response histories. The transport batches one complete trace per line, so candidates can see that trace's future inputs; this experiment checks the returned finite behavior, not online response timing or causality. It makes no untested cross-trace/reset consistency claim.

## Implementations

- `candidates/map.ts`: mutable maps, retained receipts and cached free capacity.
- `candidates/events.ts`: append-only command/result events; reconstructs bookings and free capacity.
- `candidates/reference.ts`: an additional adapter for the **existing `src/domain.ts` public API**, so the original generated pure domain is independently judged too. The adapter is candidate code, not trusted verifier code; it converts public wire shapes and key-conflict exceptions. It does not expose or claim conformance for Store persistence.
- `ReplayMutant`: incorrectly returns current resource status on a duplicate instead of the original response.
- `DelayedMutant`: correct through three operations, then lies on the fourth. It passes every bounded-depth-three history and still is not conforming in general.

“Correct” candidates pass all checked campaigns. This is **not** an unbounded proof of either TypeScript program.

## No handwritten ticket oracle

`ExportGraph.java` invokes pinned TLC Java APIs to evaluate `Init`, each `Apply(c)`, `Replies` and `Observation`. It deduplicates complete TLA states by structural equality, checks invariants and exports **1,231 reachable states / 29,544 labeled transitions**. It contains no reservation/receipt rules. A normal TLC run independently reports the same number of states. API compatibility, JSON conversion and the exporter are trusted, not formally proved.

`checker.py` does only relation lookup and exact public-trace membership checking. `generate.py` walks the exported relation; it contains no business predicates. Command/edge ordering is canonicalized, so seed replay and shortest access paths do not depend on exporter collection order; a unit test permutes that order and checks identical generated histories. This closes the **handwritten oracle** gap for the tested domain, not the universal program-refinement gap.

## Evidence levels

| Campaign | Executed evidence | Claim boundary |
|---|---|---|
| Sampled model-based tests | 200 specification walks of length 12, seed 20261224 | Only those observed traces; not a proof or exhaustive test |
| Exhaustive bounded histories | All 14,425 strings of length 0..3 over 24 inputs | Exhaustive for that alphabet/depth and fresh deterministic runs, not all candidate executions |
| Specification transition cover | 29,544 shortest-access-path + edge traces | Every abstract edge exercised; candidate hidden states may differ after other histories |
| TLC graph exploration | All 1,231 reachable states in the configured TLA model | Exhaustive finite specification exploration, not proof of arbitrary TypeScript refinement |

All three positive candidates—the two independently coded variants and the original-domain adapter—pass all campaigns. The replay mutant fails all campaigns. The delayed mutant passes bounded depth 3 but fails sampled and transition-cover tests. In particular **100% abstract transition coverage is not a proof of an unknown implementation's complete state space**.

## Bounded model refinement versus unbounded proof

```sh
# Existing installations can add just the additional proof tool:
python3 scripts/setup-tools.py --refinement-only
npm run verify:refinement
```

The default bootstrap also installs checksum-pinned TLAPS 1.5.0 (the official Linux release), including its SMT and temporal backends.

**Full behavioral model, bounded check.** `spec/ConcreteRefinement.tla` independently models numeric status flags, per-ID quantities, cached free inventory and an ordered receipt journal. It does not call the abstract transition or response helpers. A refinement mapping constructs the specification's abstract bookings and key-indexed ledger; a hidden heartbeat maps to an abstract stuttering step. The property is `ConcreteSpec => A!Spec` under that mapping. A separate invariant checks every possible public reply against `A!Outcome`, because the abstract state relation alone would not check the labeled response of a stuttering retry.

TLC exhaustively checks **6,962 reachable concrete-model states**, including representation/cache invariants and all 24 replies per state, for the same finite IDs/keys/quantities/capacity configuration. A mutant allows cancellation after confirmation. The negative run omits only the early reply invariant so TLC can exhibit an actual **action-refinement violation**, exit 13, after reserve/confirm/cancel. This proves neither the unbounded model nor the real candidates: the concrete model was authored manually, not extracted or proved equivalent to TypeScript. It is finite model-refinement verification, not a universal proof.

**Unbounded kernel, proof.** `proof/RemainingRefinement.tla` imports the exact `Admission.tla` used by the behavioral specification. It specifies an independent remaining-capacity transition and proves the mapping `used = Capacity - free`. TLAPS discharges **31 obligations**, including initialization, acceptance equivalence for the same input quantity, step simulation, inductive bounds, stuttering and the temporal theorem `ConcreteSpec => AbstractSpec`. Capacity ranges over all natural numbers and requests over all positive natural quantities, without finite TLC bounds. There are no omitted/admitted proof steps; the runner uses `--nofp` and fresh artifact workspaces rather than trusting cached successes. A consume-one-extra mutant leaves two obligations unproved (expected exit 3).

This is an actual unbounded **mathematical admission-kernel refinement proof**, not a proof of the complete booking/receipt behavior, event-log implementation, TypeScript arithmetic/runtime, compiled binary, persistence, I/O or concurrency. TLAPS, its SMT/temporal backends and libraries are trusted; this run does not independently replay backend proofs in Isabelle (`-C`). It does not transfer a theorem to either candidate by naming similarity.

The different scopes are intentional: executable candidates have black-box conformance evidence; the independent full concrete model has a finite refinement check; the connected arithmetic specification has an unbounded checked refinement theorem. No single result is silently substituted for another.

## Trace checking without running candidates

```sh
python3 conformance/checker.py \
  --graph artifacts/conformance/graph.json \
  --requests artifacts/conformance/transition-cover-requests.ndjson \
  --responses artifacts/conformance/map-transition-cover.ndjson
```

The checker rejects missing/extra events, wrong outputs, wrong public observations, incorrect echoed commands, extra fields, mismatched initial state and inputs outside the relation. It validates **observed sequential traces**; it does not prove linearizability of overlapping calls, reconstruct missing observations, or infer unobserved internals. A supplied offline graph is a trusted input; the normal verification command regenerates it from the authored specification.

## Candidates cannot change the authority

The host verifier owns the specification, exported graph, requests and verdict. The sandbox mounts **only the single candidate bundle read-only** at `/candidate.mjs`: no checkout, specification, verifier, Docker socket or credentials are mounted. Containers run as UID/GID 65534 with a read-only root filesystem, no network, all capabilities dropped, no-new-privileges, bounded memory/CPU/PIDs/wall time/output, and a small writable `/tmp` tmpfs. Docker runs Node directly, not a candidate-provided shell entrypoint. Timeout cleanup removes the container, not just the client.

An executed sandbox probe verifies bundle/root/spec/verifier write attempts are blocked and spec/verifier/socket reads are unavailable; host digests are also compared before/after. Docker, the host kernel, pinned image, toolchain, trusted verifier and author-controlled specification remain in the trusted computing base. This is not a mathematical defense against kernel/container escape or a malicious host administrator. Read-only isolation protects authority; it does not force an implementation to obey it. Host builds or dependency install hooks from arbitrary candidates are outside the sandbox and must not be trusted/run.

Full research findings, considered tooling and adoption limits are in [docs/refinement-findings.md](../docs/refinement-findings.md). The ninth HTML lesson embeds the actual selected observations when you run `npm run verify:conformance` before `npm run tutorial`; a Node-only build explicitly reports evidence as absent.

All generated graphs, bundles, test cases, transcripts, failure traces and logs live under ignored `artifacts/conformance/`. No candidate is allowed to supply expected results or modify the verifier's expectations.
