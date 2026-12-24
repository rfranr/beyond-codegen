# Validation record

Executed locally on **2026-12-24**, Linux x86_64. This is an authored summary of observed runs, not a claim that every possible execution is correct. Reproduce the evidence with the commands below; regenerated logs and binaries remain ignored under `artifacts/`.

The original baseline below is preserved as historical evidence. The ninth-module extension record follows it; it does not retroactively broaden the original claims.

## Original baseline environment

| Component | Observed version |
|---|---|
| Node / npm | 24.22.2 / 11.19.1 |
| Python | 3.14.4 (installer requires 3.12+) |
| Java | Temurin OpenJDK 21.0.9 |
| .NET SDK | 8.0.101 |
| TLA+ release | 1.8.0; TLC build identifies itself as 2026.12.24.010009 |
| Alloy | 6.2.0, SAT4J default solver |
| Dafny | 4.11.0 |
| GNATprove | FSF 16.2.0; bundled compiler, gprbuild and solvers |
| Erlang | Official OTP 27 Alpine image, digest pinned in the runner |
| Browser automation | Playwright 1.66.1, installed Chromium 161.0.8219.4 |
| Node test libraries | fast-check 5.0.1; OpenTelemetry API 1.10.0 / SDK 3.2.0 |

## Commands actually executed

- `python3 scripts/setup-tools.py`: all four pinned release checksums validated; distributions installed successfully. Reinstallation initially exposed read-only compiler library files; the installer was corrected to extract to a fresh staging directory and replace the old distribution, then rerun successfully.
- `npm ci`: clean lockfile install succeeds. npm reports an esbuild install-script review notice in this host configuration; the installed binary works and both tutorial bundling and tsx execution were tested.
- `npm run demo`: one of two concurrent buyers receives held, the other sold-out; identical retry returns held; reopening preserves reservation and receipts.
- `npm run verify`: TypeScript build, 13 Node tests, tutorial build, offline real-browser test, all formal runs, real OTP test and tracked-file hygiene audit all pass.
- `npm audit`: zero reported advisories at validation time; this is not a permanent security certification.
- `python3 scripts/check-hygiene.py --clean`: verified after the hygiene cleanup commit and again after the completed tutorial commit; checks tracked paths, binary content, ignore conflicts and working-tree status.

## Results and deliberate defects

| Check | Positive observation | Negative observation | Regenerated evidence |
|---|---|---|---|
| TLA+ / TLC | 55 states generated / 45 distinct; invariant checks complete; graph depth 7 | Cached-read model violates NoOversell, exit 12; four-step race after initial state | `artifacts/tlc-good.log`, `tlc-bad.log` |
| Alloy | Good witness exists; no GoodCapacity counterexample within scope 4 / 5-bit integers | BrokenCapacity has a counterexample after seat exclusivity is removed | `artifacts/alloy/receipt.json`, solution JSON |
| Dafny | 2 verified / 0 errors; executable assertions pass | +1 admission mutant fails a postcondition, exit 4 | `artifacts/dafny-good.log`, `dafny-bad.log` |
| SPARK | 3 checks proved; compiled example executes | +1 admission mutant fails a postcondition, exit 1 with checks-as-errors | `artifacts/spark-good.log`, `spark-bad.log`, `spark-execute.log` |
| Contracts + Store | Bounds, transitions, immutable snapshots, payload binding, serialized 20-buyer admission and persisted original responses tested | Invalid quantities, omitted guard, duplicate owners, key conflicts, corruption and capacity mismatch rejected | Node test output (`test/core.test.ts`) |
| fast-check | 300 oracle-checked histories of up to 60 actions; seed 20261224 | Omitted guard shrinks in 6 steps to quantity 4 at capacity 3; path `0:1:0:0:0:0:1` | `artifacts/property-counterexample.json` |
| OpenTelemetry | Parent/child span contexts, errors and exception event asserted using actual Store instrumentation | Omitted commit span fails the trace assertion | `artifacts/trace.json` |
| TypeScript recovery | Before-rename and after-commit reopen/retry converge; actual child workers SIGKILLed at both boundaries | Zero/exhausted restart budget refuses further retries; failed Store refuses further commands | Node tests (`recovery.test.ts`, `process-crash.test.ts`) |
| Erlang/OTP | Real permanent worker is killed, replaced with new PID, and reloads durable count 1 | Temporary worker is not restarted; absent child is detected | `artifacts/otp.log` |
| Simulation | All six legal two-client read/commit merges preserve capacity using real pure transition | Four stale-read schedules violate capacity; fixed schedule replays identically | `artifacts/schedule.json` |
| Migration | 200 generated valid states satisfy down(up(s)) = s; offline file upgrade + exact-byte rollback tested | Missing active occupancy rejected before writing; rollback after newer valid state refused | Node test output (`migration.test.ts`) |
| HTML | Eight lessons, 29 exact-source listings, eight quizzes, local checklist persistence, search, real-domain interactions, race replay and 390px mobile layout pass | Browser runtime errors, external requests, stale source listings and unintended horizontal overflow are asserted absent | `artifacts/tutorial.html`, `tutorial-desktop.png`, `tutorial-mobile.png` |

Intentional failures are assertions **inside successful tests**. The formal runner checks expected exit codes plus the relevant diagnostic text or Alloy receipt; random tool failures do not count as semantic defect detection. All compiler outputs and mutated copies are isolated under `artifacts/`.

## Boundaries and unavailable facilities

No required verification tool remained unavailable in the final local run. The host Flatpak Chrome could launch but could not access the checkout by file URL; installing Playwright's own Chromium resolved this. The browser test is genuinely offline and opens the generated file with `file://`, not a development server.

Not validated or claimed:

- Unbounded full ticket-workflow TLA+/Alloy theorems, liveness or a formal refinement proof of either actual TypeScript program. The later scoped TLAPS admission-kernel theorem is recorded separately below.
- Transfer of the separate Dafny/SPARK proof to the TypeScript domain or any file I/O.
- Arbitrary scheduler, network, OS, device or filesystem failures; physical power loss; NFS semantics.
- Multi-process ownership, distributed synchronization, replication, payment/external-effect exactly-once behavior.
- Live schema upgrade, a v2 service implementation, or rollback that preserves writes made after upgrade.
- A probability of production correctness from generated histories or schedule counts.
- Browser support beyond the observed Chromium run. Local storage may be disabled; the page falls back to a nonpersistent checklist.

## Observed remote CI

GitHub Actions run [51559924204](https://github.com/rfranr/beyond-codegen/actions/runs/51559924204) completed **successfully** for tutorial commit `f0d367f`. On a fresh Ubuntu 24.04 runner it installed the pinned tools, pulled OTP, installed Chromium, ran the demo and full verification, passed npm audit and the clean-tree check, and published `tutorial-and-verification-evidence` (HTML, screenshots, logs and JSON; no compiler binaries).

CI is defined in `.github/workflows/verify.yml` with commit-pinned official actions and the same complete lab commands. This original remote success is observed independently of the local run; the extended pipeline requires its own observed run.

## Ninth-module extension: independent conformance and refinement

Executed locally with the same base environment, Java 21 JDK (including `javac`) and the additional official **TLAPS 1.5.0** Linux distribution (bundled Z3 4.8.9 / temporal backend). The default five-tool checksum bootstrap and `--refinement-only` installation both succeed. Candidates use the pinned Node container digest in `conformance/sandbox.py`.

The extended `npm run verify` preserves all 13 Node tests and original tool/OTP checks, then runs the new external conformance/refinement evidence before building the nine-lesson tutorial. No required tool is silently skipped. The new implementation set includes the two independently coded map/event variants, a candidate-owned adapter for the **original generated pure domain API**, and two intentionally incorrect variants. The verifier imports none of their business logic.

| Experiment | Observed result | Evidence |
|---|---|---|
| TLA authority export | 1,231 structurally deduplicated reachable states; 24 inputs; 29,544 edges; ordinary TLC traversal agrees and invariants hold | `artifacts/conformance/graph.json`, `export.log`, `tlc-behavior.log` |
| Exhaustive bounded black-box histories | All 14,425 length-0..3 words checked for each candidate. Map, event and original-domain candidates conform. Replay mutant rejected. Delayed mutant passes the entire campaign. | `results.json`, `*-bounded-depth-3.ndjson`, replay failure JSON |
| Sampled model-based tests | 200 specification walks of length 12, seed 20261224; all three positive candidates conform; both mutants rejected | `*-sampled-seed-20261224.ndjson`, failure JSON |
| Full abstract transition cover | 29,544 shortest-access-path + edge traces per candidate; all three positive candidates cover every abstract edge; both mutants rejected | `*-transition-cover.ndjson`, `results.json` |
| Checker/generator regression tests | Five tests pass, including wrong replies/views, missing/extra events, extra fields, JSON type mismatch, malformed graph edges and generation independent of edge/alphabet collection order | `conformance/tests/test_checker.py` output |
| Custom N-candidate CLI | Unchanged generic checker accepts supplied positive bundles; delayed-mutant custom mode exits 1 on mismatches rather than granting expected-failure exceptions | `custom-negative.log` (regenerate through the documented custom command) |
| Specification-only policy change | Artifact-only TLA change permits confirmed cancellation. Unchanged map observations/checker now fail at the cancel event; original authority remains unchanged. | `spec-change-evidence.json`, `policy-variant.log` |
| Authority isolation | Candidate-bundle/root/spec/verifier write attempts blocked; specification/verifier/socket reads unavailable; host authority hashes unchanged | `sandbox-probe.json`, runner's hash assertion |
| Full concrete-model refinement / TLC | All 6,962 states of flags + journal + cached-inventory model satisfy mapped abstract `Spec`, output equivalence and invariants for the configured bounds | `refinement-good.log` |
| Concrete-model mutant | Reserve → confirm → cancel violates the actual abstract action property, expected exit 13 | `refinement-bad.log` |
| Unbounded kernel refinement / TLAPS | All **31 obligations proved** against the same `Admission.tla` used by the behavioral spec, including acceptance, step simulation, bounds, stuttering and temporal refinement; fresh workspaces / `--nofp` | `tlaps-good.log`, `refinement-results.json` |
| Kernel mutant | Consumes one extra unit; **2/31 obligations unproved**, expected exit 3, not an accepted proof | `tlaps-bad.log` |
| Extended offline HTML | Nine lessons, 51 exact-source listings, nine quizzes. Selected actual expected/observed traces show the two independent positives, original-domain adapter and both mutants. Step-through, rejection indices, absent-evidence fallback and mobile layout tested with no network/runtime errors. | `artifacts/tutorial.html`, `tutorial-conformance.png`, desktop/mobile screenshots |

Commands executed: `npm ci`; full default tool bootstrap; `npm run verify:conformance`; external offline trace checker; custom-candidate rejection mode; `npm run verify:refinement`; complete `npm run verify`; `npm audit` (zero advisories). The browser test was additionally run after `node scripts/build-tutorial.mjs --without-evidence`; it verifies an explicit no-evidence notice/disabled controls, not invented results. The normal artifact was then rebuilt with actual observations.

### Exact extension boundaries

These are **not interchangeable guarantee levels**: sampled traces; exhaustive bounded histories; full abstract-edge coverage; exhaustive finite model refinement; and an unbounded mathematical **kernel** refinement proof. No universal refinement theorem for any complete TypeScript implementation or compiled binary is claimed. The concrete model is manually authored, not a justified extraction. TLAPS trusts its backends; no Isabelle replay is claimed. The exporter/serialization/checker bridge, host kernel/container runtime and trusted toolchains remain in the TCB.

The wire transport batches a complete trace per request, so candidates see later commands in the same trace; no online-causality, response-time, cross-reset, concurrent or persistent-Store guarantee follows. Candidate isolation prevents ordinary filesystem modification of the authority; it is not a theorem against kernel escape or a malicious host administrator. GraphWalker and Apalache were investigated through official documentation only, not executed or counted as proof evidence.

### Observed extension remote CI

Fresh GitHub Actions run [51605265056](https://github.com/rfranr/beyond-codegen/actions/runs/51605265056) completed **successfully** for extension commit `67dfdaf`. The Ubuntu 24.04 runner installed all five pinned tools, pulled both pinned container images and ran the complete extended verification, npm audit and clean-tree audit. The published `tutorial-and-verification-evidence` artifact is 680,107 bytes and includes the ninth-module HTML, screenshots, graph, conformance/refinement reports, selected failure traces and logs, without compiler binaries or the large raw transcript set.

This is an observed remote result for the new pipeline, not an inference from the original baseline run. All three extension milestones were committed/pushed normally; no history was rewritten.

## Polyglot conformance experiment

Reproduce with the additional Rust/Java/.NET prerequisites and `python3 scripts/setup-polyglot-tools.py`, then `npm run verify:experiment`. The [comparative report](docs/polyglot-conformance.md) includes the observed measurement snapshot and exact scope. This work is on `experiment/polyglot-conformance`; original TypeScript, history and authored TLA+ source are preserved.

- Four positive implementations (existing TypeScript map baseline, Rust, F#, Java) pass the same 14,425 exhaustive depth-0..3 histories, 200 seed-20261224 length-12 walks and 29,544 transition-cover traces each. Source relation: 1,231 states / 24 inputs. All three new-language confirmed-cancellation mutants are rejected in all campaigns. Request SHA-256 values are identical across implementations. The original domain adapter remains covered by the unchanged base conformance suite.
- Restricted native/JVM/.NET payloads retain the existing resource/isolation policy. Per-runtime executed probes block payload/root writes and find no authority/socket mounts; host protected-file digests are unchanged. Compiler/build tools and host/container security remain trusted.
- Kani 0.69.0/CBMC 6.11.0: 13 checks succeed for all positive-quantity u32 input pairs to the loop-free linked Rust arithmetic helper. Generated +1 mutant fails the exact-result assertion (exit 1). No full service, compiler or unbounded-natural theorem.
- OpenJML 21.0.30/Z3 5.1.0: constructor and linked Java helper valid under nonnegative-free/positive-quantity preconditions (2 methods); generated +1 mutant has a Postcondition failure (exit 6). No proof that all service callers establish preconditions or that the full workflow refines TLA.
- Separate OpenJML RAC executions: good (1,1) succeeds; arithmetic mutant triggers the expected postcondition exception. Runner explicitly enables exception mode; default RAC was observed to print and continue. Ordinary candidate builds are not RAC-instrumented.
- FsCheck 3.3.2: replay/state-stability and positive-quantity round-trip properties, 300 generated cases each, seed 20261224. Receipt-loss control fails on [0] with zero shrinks. Smart constructor rejects zero. Properties are metamorphic local tests, not an alternative ticket acceptance oracle.
- HTML now has 10 lessons / 66 exact embedded source listings / 10 quizzes, architecture flows, actual source guard comparisons and generated result tables/counterexample. Offline Chromium checks evidence-bearing and deliberately evidence-free builds, all interactions and mobile layout, with no runtime errors/network requests. An initial mobile overflow from long comparison paths was detected and fixed with heading wrapping before validation.
- Evidence adapter tests reject stale source/spec hashes, explicitly report absent results and tolerate missing optional supplemental results without inventing proofs. Generated artifacts remain ignored; Rust target/ is additionally excluded/audited.
- Full original TypeScript/formal/OTP/conformance/refinement regression still passes. No universal actual-program refinement or cross-language performance/readability winner is claimed.

Actual machine-readable data: ignored `artifacts/polyglot/{results.json,build-results.json,*-failure.json}` and `artifacts/polyglot/extra/{results.json,*.log}`. The offline HTML embeds those records at build time; a fresh Node-only build explicitly reports absent evidence. CI uses the existing workflow to run the full experiment and publish compact evidence/HTML, not binaries or complete large transcript sets.

Fresh remote validation: [GitHub Actions run 51637760705](https://github.com/rfranr/beyond-codegen/actions/runs/51637760705) for commit `906df2f` completed **successfully**, including both tool installers, Rust setup, all experiment/base checks, npm audit and clean-tree audit on Ubuntu 24.04. Published `tutorial-and-verification-evidence` artifact: 922,466 bytes. This is executed CI evidence, not a workflow-only claim.
