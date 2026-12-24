# Polyglot conformance experiment

## Result and scope

**TypeScript, Rust, F# and Java all pass the same external behavioral campaigns.** A confirmed-cancellation defect in each new language is independently rejected. Stronger types did not prevent that policy error. The original TypeScript implementation and all authored TLA+ files are preserved.

The subject is the existing **valid-input, sequential, in-memory ticket interface**, not four persistent Stores. Two IDs, three keys, quantities 1/2, capacity 1 and 24 input commands define the finite campaign. Requests contain entire histories; candidates can see future commands. This does not test online causality, malformed input, arbitrary identifiers, overflow outside the configuration, concurrency, crash recovery or persistence.

The external acceptance oracle remains `conformance/spec/TicketBehavior.tla`, evaluated by TLC. Neither the Python checker nor the generator contains ticket decisions. Additional source contracts and local properties below are narrower, authored checks; they do not supply expected ticket responses to the conformance verifier.

## Reproduce

From the repository root, first follow the base prerequisites in [README.md](../README.md): Linux x86_64, Node 24+, Python, Java 21 JDK, .NET 8 SDK, Docker, and `.tools/tla2tools.jar`. Add Rust/cargo/rustup (observed Rust 1.99.1; CI selects that version). Allow roughly **5 GB additional space** for this experiment's images, proof distributions, Rust toolchain, dependencies and outputs. Initial downloads need network access; candidate execution has none.

```sh
npm ci
npm run verify:polyglot
# Optional tools are installed separately; conformance does not depend on them.
python3 scripts/setup-polyglot-tools.py
npm run verify:polyglot:extra
npm run tutorial
npm run test:tutorial -- --require-evidence --require-polyglot-evidence
```

`verify:polyglot` builds trusted repository code and regenerates the specification relation. It runs **21 candidate/campaign combinations** and fails on an unexpected positive or negative verdict. `verify:polyglot:extra` requires both proof tools and fails on missing tools, unexpected diagnostics or wrong exit codes. To investigate a machine without optional provers, run `python3 scripts/verify-polyglot-extra.py` without `--require-tools`; missing tools are explicitly recorded as unavailable, never as proofs. FsCheck and conformance remain usable. A present but malfunctioning tool is an error, not a skip.

For the entire extended lab, use `npm run verify:experiment` after installing the base and optional tools. The original `npm run verify` remains available with its original prerequisites. The experiment command runs that regression too, then rebuilds the tutorial with polyglot evidence.

Repository-local builds, downloaded tool distributions, generated requests, responses, counterexamples, proof binaries and logs stay under ignored `artifacts/polyglot/` or `.tools/`. Cargo/NuGet/rustup also use their normal user caches and Rust toolchain directories outside the checkout. Cargo/NuGet lockfiles are dependency metadata, not build output. Never run arbitrary candidate dependency hooks/build scripts on the host: only this repository's authored build inputs are trusted here.

### Files and evidence

| Path | Purpose |
|---|---|
| `conformance/polyglot/{rust,fsharp,java}/` | Independent implementations, linked arithmetic helpers and supplemental checks |
| `scripts/build-polyglot.py` | Trusted builds, runtime-image pins, checksum-pinned Gson download, build timing |
| `scripts/verify-polyglot.py` | Reuses existing exporter, generator, checker and sandbox; identical requests for every candidate |
| `scripts/verify-polyglot-extra.py` | Fresh-workspace Kani/OpenJML/RAC/FsCheck runs with negative controls |
| `artifacts/polyglot/results.json` | Actual verdicts, times, request/source/spec hashes, line/byte counts, runtime probes |
| `artifacts/polyglot/*-failure.json` | First actual mismatch per mutant/campaign, including observed response |
| `artifacts/polyglot/extra/results.json` | Actual supplementary exits, times, versions and source hashes |
| `artifacts/polyglot/extra/*.log` | Full prover, runtime-check and generated-property diagnostics |

## Architecture and authority

```text
human-owned, unchanged TLA+                     trusted host
        │
        ▼
   TLC / ExportGraph ──► finite relation ──► generator ──► identical NDJSON requests
                              │                                  │
                              │                      ┌───────────┴─────────────┐
                              │                      │ restricted container    │
                              │                      │ TS | Rust | F# | Java   │
                              │                      │ only own payload mounted│
                              │                      └───────────┬─────────────┘
                              │                                  │ public traces
                              └──────────────► checker ◄─────────┘
                                                 │
                                                 ▼
                                           host-owned verdict
```

The existing sandbox now accepts a trusted runtime image/argv and either the original `.mjs` file or one payload directory. Candidates cannot specify additional mounts. The runtime entrypoint is explicitly overridden. All retain no network, read-only root/payload, UID/GID 65534, no capabilities, no-new-privileges, 256 MB memory, one CPU, 32 PIDs, 120-second deadline, 128 MB output bound and an 8 MB `/tmp` tmpfs. Docker removes timed-out containers, not just clients. Only stdin/stdout carry the protocol.

Rust runs as a native executable in the existing pinned Debian/Node image (Node is not invoked). Java receives classfiles/Gson in a pinned Temurin 21 JRE image; F# receives a framework-dependent publish directory in a pinned .NET 8 runtime image. The build script records immutable digests. Native ABI compatibility was exercised on this Linux x86_64 setup; portability to another architecture/libc is not established.

Executed probes in **each new runtime image** found payload/root writes blocked and spec/verifier/socket paths not exposed. The original Node attack probe and policy-authority regression still pass. Digests of authority/verifier files are compared before/after execution. This is practical isolation, not a proof against container/kernel escape or a malicious host administrator. Host builds, compilers, dependencies, TLC bridge, checker, Docker and kernel remain trusted.

## Actual conformance results

Validated local milestone run, after linking the admission helpers:

| Campaign | Same requests per candidate | TypeScript | Rust | F# | Java |
|---|---:|---|---|---|---|
| Exhaustive histories, depth 0..3 | 14,425 | pass | pass | pass | pass |
| Specification walks, length 12, seed 20261224 | 200 | pass | pass | pass | pass |
| Shortest access path + each abstract transition | 29,544 | pass | pass | pass | pass |
| Confirmed-cancellation mutant, all three campaigns | same files above | existing mutants retained separately | rejected | rejected | rejected |

TLC again exports **1,231 states / 29,544 edges**, cross-checked against normal TLC exploration. Each positive covers all 29,544 abstract edges. Each campaign's SHA-256 is recorded and shared across all implementations, including mutants. No language-specific expected results exist.

A shortest mutant counterexample reserves an ID, confirms it with a fresh key, then cancels it with another fresh key. The specification returns `invalid-transition`, retains the confirmed booking and consumes inventory. Each mutant returns `cancelled` and releases it. The checker rejects a well-formed behavioral trace, not a compiler failure or malformed JSON.

Depth-three exhaustive histories happen to expose this particular defect. They do not prove absence of delayed defects: the original TypeScript delayed mutant still passes that bound and fails longer campaigns. Complete abstract-edge coverage likewise does not enumerate every possible hidden implementation state.

### Measured cost, not a language benchmark

One warm local run used Rust 1.99.1, Temurin JDK 21.0.9 and .NET SDK 8.0.101. Export plus the independent TLC traversal took **2.942 s**. Candidate times below include container startup, protocol I/O and Python checking; they are not isolated application execution times. No repetitions, confidence intervals, memory profiles, compiler-normalized optimization experiment or human readability study were performed. Regenerated evidence may show different timings.

| Implementation | Physical source lines | Warm build seconds | Depth-three seconds | Sampled seconds | Transition-cover seconds |
|---|---:|---:|---:|---:|---:|
| TypeScript map baseline | 74 | not timed in this experiment | 1.950 | 0.318 | 3.758 |
| Rust | 89 | 0.658 | 1.495 | 0.278 | 3.357 |
| F# | 88 | 2.698 | 2.337 | 0.447 | 4.992 |
| Java | 92 | 0.784 | 2.737 | 0.640 | 4.994 |

Counts include blank/comment lines and wire/transport code, but exclude project metadata, lockfiles and supplemental proof/test programs. TypeScript includes `map.ts`, `main-map.ts`, `runner.ts`, and `interface.ts`; Rust includes `main.rs`/`admission.rs`; Java includes `TicketCandidate.java`/`Admission.java` (including JML comments); F# includes `Domain.fs`/`Program.fs`. Formatting and shared TypeScript transport affect these numbers. They describe these artifacts, not intrinsic language succinctness. `results.json.sourceMetrics` records paths, lines and bytes automatically. An initial Rust dependency build took 8.703 s; the warm incremental build above is not a clean-build comparison. Dependency/image downloads are excluded.

## Code and type comparison

These are actual cancellation-guard excerpts; full sources are embedded in lesson 10. JSON spellings are the same in all four languages.

```ts
// conformance/candidates/map.ts
else if (slot.status === 'confirmed') result = 'invalid-transition';
```

```rust
// conformance/polyglot/rust/main.rs
(Kind::Cancel, Confirmed) if !mutant => InvalidTransition,
```

```fsharp
// conformance/polyglot/fsharp/Domain.fs
| Cancel, Confirmed _ when not mutant -> InvalidTransition, booking, state.Available
```

```java
// conformance/polyglot/java/TicketCandidate.java
if (b.status().equals("confirmed") && !mutant) yield "invalid-transition";
```

All need an explicit policy guard. None of their ordinary type systems infers that confirmed cancellation is forbidden by this external specification.

| Dimension | TypeScript | Rust | F# | Java |
|---|---|---|---|---|
| Readability evidence | 43-line map class; imperative switch and string-literal unions | Pattern matching; explicit ownership/borrowing and cloned public snapshots | 45-line pure domain; booking/action/result unions and immutable state updates; 43-line manual JSON adapter | Records for payload/view/receipt; imperative switch; Gson removes adapter boilerplate |
| Size/complexity evidence | 74 physical lines including shared protocol/runner | 89 lines; two maps, cached inventory, owned snapshots | 88 lines; two immutable maps, cached inventory, DU-to-wire conversion | 92 lines; two maps, cached inventory, record snapshots |
| Types actually used | Checked command-kind/status literal unions; erased at runtime, JSON cast is not validation | Exhaustive command/status enums, `u32`, `Option`, borrow checker; one broad status enum still permits impossible booking statuses in principle | Private positive quantity constructor; `Absent` cannot carry a quantity; held/confirmed/cancelled carry one; exhaustive action/booking matches | Command enum and immutable records; booking/result strings are less restrictive in this implementation; records do not validate nonnegative counts |
| Formal experiment | Existing TLA/TLAPS models and separate proof kernels; no whole-TS source proof | Kani verifies the linked loop-free `u32` helper, not the service | No deductive F# proof attempted; FsCheck is testing | OpenJML proves linked annotated integer helper; not the Gson/service workflow |
| Toolchain observed | npm lock + esbuild + pinned Node runtime | Cargo lock + two direct serde dependencies + native ABI; Kani adds separate compiler/CBMC | SDK + FSharp.Core 8.0.101 pinned explicitly; no extra application package; FsCheck 3.3.2 is test-only | JDK/JRE + one checksum-pinned Gson jar; OpenJML adds bundled Java/Z3 and separate RAC build |
| Defect detection | Existing replay/delayed mutants preserve earlier findings | Cancellation mutant rejected externally; arithmetic +1 rejected by Kani | Cancellation mutant rejected externally; receipt loss rejected by FsCheck | Cancellation mutant rejected externally; arithmetic +1 rejected statically and by executed RAC |
| Practical limit | Runtime contracts still needed at untyped boundaries | Memory safety is not policy correctness; proof compiler differs from release compiler | Smart constructors perform runtime checking, not static positivity proofs; `int` can overflow outside tested bounds | Signed integers/strings need contracts or stronger wrappers; JML preconditions are caller obligations |

These are inspectable representation differences, **not an objective readability ranking**. No developer comprehension study was run. Java could also use sealed booking types; Rust could use a payload-carrying booking enum; TypeScript could brand validated quantities. Their absence here is an implementation choice, not a limitation theorem about those languages. The F# design prevents some invalid shapes, yet still compiles the intentional policy mutant.

## Additional verification: four evidence levels

```text
ordinary types ──► permissible representation shapes (not policy truth)
smart constructors / RAC ──► executed runtime checks
Kani / OpenJML ──► stated arithmetic source obligations under assumptions
external TLA conformance ──► observed complete public ticket traces in the finite campaign
```

1. **Language guarantees.** Rust ownership checks memory/aliasing properties of safe code; F# unions separate booking shapes; Java records hold immutable component references; TypeScript unions constrain checked source. None by itself proves inventory, response replay or the external workflow. Dependencies/runtimes and compiler correctness remain assumptions.
2. **Formal source obligations.** Rust's actually called `remaining(free, quantity)` returns `Option<u32>`. Kani 0.69.0/CBMC 6.11.0 checks every machine-`u32` pair with positive quantity: acceptance iff it fits, exact subtraction, and no increase/overflow. The loop-free harness has **13 successful checks**, no unwinding assumption or disabled safety checks. This is exhaustive symbolic machine-domain verification, not an unbounded-natural theorem. The +1 mutant fails the exact-result assertion (exit 1). OpenJML 21.0.30/Z3 5.1.0 discharges **two methods** (constructor and actually called helper), requiring nonnegative free capacity and positive quantity and ensuring the exact result/sentinel. The +1 mutant fails its postcondition (exit 6). No proof establishes all service callers' preconditions or full booking/receipt behavior. Kani uses a separate beta Rust compiler; neither proof verifies the ordinary release compiler/binary. Verus/Creusot were not run; Kani fulfilled the selected Rust investigation.
3. **Runtime contracts.** F# `Quantity.create` rejects zero at runtime and its private constructor restricts ordinary source construction. OpenJML RAC-instrumented helper passes one `(1,1)` request and rejects the +1 mutant's false postcondition on that request. **Observed trap:** default RAC reports violations but continues; the demonstration explicitly sets `-Dorg.jmlspecs.openjml.rac=exception`. Normal Java candidate builds ignore JML comments and do not include RAC. A runtime rejection on one pair is not the static proof above.
4. **Properties and conformance.** FsCheck runs two properties, **300 cases each**, seed `20261224`: retrying the same completed command preserves response/state across generated prefixes, and the positive-quantity wrapper round-trips. The test-only receipt-loss control fails on `[0]` (reserve quantity one), with **zero shrinks** in the observed run. This checks the actual domain module without a second ticket oracle. It is not a full workflow property or proof. External campaigns separately validate the whole exposed behavior against TLA and reject the cancellation mutant.

Observed supplementary wall times: Kani good/bad **0.266/0.277 s**; OpenJML ESC good/bad **2.689/2.851 s**; RAC good/bad execution **0.214/0.217 s**; FsCheck invocation including compile/startup **2.843 s**. Installation and RAC compilation are excluded from those particular times. Full logs and subsequent run times are generated, not committed. All tools installed and verified on this host; unsupported hosts, unavailable downloads and version drift remain practical limitations rather than successful results.

## Conclusions supported by the experiment

- The unchanged wire protocol and TLA relation judged all four language implementations. No language-specific business oracle was needed; execution adaptation was runtime packaging and argv.
- All positives conformed and all three equivalent policy mutants failed. This evidence supports interchangeability **within this campaign and interface**, not language-wide reliability or universal implementation refinement.
- Stronger representation types remove some invalid shapes but do not decide externally authored policy. Local contracts/proofs add useful narrow guarantees without replacing independent behavioral acceptance.
- The tiny linked Rust/Java arithmetic functions were tractable for formal tools; full collections, JSON, receipt histories, I/O and compilation were not proved. Kani/OpenJML proofs are not automatically the existing TLAPS theorem or a refinement mapping to TLA.
- Packaging, proof toolchains and trusted dependencies differ measurably. The observed one-run timings and source counts do not justify a general speed, readability or complexity winner.

For authority, finite-scope and residual-refinement details see [the common interface guide](../conformance/README.md) and [earlier findings](refinement-findings.md). Official sources: [Kani installation](https://model-checking.github.io/kani/install-guide.html), [OpenJML downloads](https://www.openjml.org/downloads/), [RAC failure behavior](https://www.openjml.org/tutorial/RACOutput), [FsCheck quick start](https://fscheck.github.io/FsCheck/QuickStart.html). Newer online documentation may differ; observed pinned tools delimit this report.
