# Progress / resume notes

## Milestone 1 — reference application (validated)
- Implemented `src/domain.ts`, `src/store.ts`, `src/demo.ts` and five core tests.
- Checked: `npm run build`, `npm test` (5/5), `npm run demo`, `npm audit` (zero advisories).
- Node dependencies are exact-pinned with a lockfile; current OpenTelemetry consolidated SDK replaces deprecated packages.
- Storage assumptions: one OS process owns a snapshot; in-process duplicate owners rejected; POSIX local filesystem atomic rename and fsync. No distributed locks or physical power-loss validation.

## Milestone 2 — formal models and proof kernels (validated)
- `npm run verify:formal` passes all nine tool invocations plus Alloy receipt assertions.
- TLC: good model 45 distinct states, no oversell; stale-read mutant produces NoOversell violation (exit 12).
- Alloy: positive Good witness, no GoodCapacity counterexample within scope 4 / 5-bit integers; BrokenCapacity counterexample present.
- Dafny: 2 verified / 0 errors; executable examples pass; +1 mutant rejected with postcondition errors (exit 4).
- SPARK: 3 checks proved; compiled executable passes; +1 mutant rejected with postcondition failure (exit 1).
- GNATprove bundle includes private compiler + gprbuild; no separate compiler needed.
- `scripts/setup-tools.py` downloads pinned checksum-checked tools. End-to-end reinstall now validated; read-only compiler files required fresh staging extraction rather than in-place overwrite.
- Logs/counterexamples regenerated under ignored `artifacts/`; runner never silently skips tools.
- Follow-up hygiene correction: Dafny generated compiler artifacts were inadvertently included in the milestone commit. Removed in a new commit (history preserved), redirected Dafny execution into `artifacts/`, and reran all formal checks successfully.

## Repository hygiene follow-up (user-requested, validated)
- Audited every tracked path and file; only manually authored source/specifications and project metadata remain tracked. Earlier generated Dafny files were removed in commit `e9b7d8e` without rewriting history.
- Strengthened `.gitignore` for compiler binaries, obj/bin/prover directories, caches, TLC traces and machine-local IDE files.
- Both good and mutant SPARK projects now run from copied sources under ignored `artifacts/`, matching Dafny/TLC/Alloy output isolation. Removed old local source-tree outputs.
- Added `scripts/check-hygiene.py` (`--clean` also checks Git status).
- Revalidated `npm ci`, TypeScript build, 5 core tests, all formal checks; `examples/` contains only authored sources afterward. Post-commit rerun confirmed clean status; cleanup pushed as `468d25b`.
- Restored the paused runtime work after the cleanup, reran build/tests/OTP and hygiene successfully.

## Milestone 3 — runtime verification and recovery (validated)
- TypeScript build and 13 tests pass, including 300 independent-oracle command histories, 200 migration round trips, fast-check shrinking to quantity 4, trace parent/error assertions, all 6 two-client schedules and defect detection, bounded supervision, offline upgrade and guarded byte-exact rollback.
- Actual SIGKILL child-process tests validate reopen/retry at before-rename and committed-but-unacknowledged boundaries. Not physical power-loss testing.
- `npm run verify:otp` compiles real Erlang modules with warnings as errors, checks permanent restart + restored durable count, and detects the temporary-child mutant.
- Runtime artifacts (property counterexample, exact replay schedule, OpenTelemetry JSON, OTP beams/log) all stay under `artifacts/`.
- `npm ci`, `npm run build`, `npm test`, `npm run verify:otp`, `scripts/check-hygiene.py` pass; no npm audit advisories.
- fast-check 5 has async `assert`, no `check`; tests await assertions and use a reporting plugin for the intentionally failing property. OTel 3 uses consolidated `TracerProvider` and processor options.

## Milestone 4 — complete tutorial and full local validation
- Authored `tutorial/content.mjs`, `tutorial/template.html`, `tutorial/browser.ts`; built self-contained `artifacts/tutorial.html` (ignored, deliberately not committed as a generated artifact).
- Eight modules each explain a problem, concrete failure, executable technique, intentional defect, guarantee boundary, comparison, exercise with answer and interactive quiz.
- Bundled real domain/simulator code powers the playground and race explorer. All 29 source listings are embedded from current files. No CDN/assets/network needed.
- Real Playwright Chromium file:// tests pass offline: all eight quizzes, exact embedded-source checks, checklist persistence, search, duplicate/conflict/transition/capacity playground paths, both race policies and mobile overflow check. Screenshots visually reviewed.
- Full README with API, prerequisites, troubleshooting; comparison matrix, CONTRIBUTING, MIT LICENSE, and authored VALIDATION report added.
- CI workflow pins official actions to release commit SHAs; installs Linux prerequisites, verifies the full lab, checks clean status and publishes HTML + evidence without compiler binaries.
- Installer rerun passed all pinned checksums. It now handles read-only tool library files by extracting in a fresh directory.
- `npm ci`, `npm run demo`, complete `npm run verify`, and `npm audit` all pass locally. Thirteen Node tests, all formal positive/negative checks and real OTP pass. No required tools unavailable.
- Host Flatpak Chrome could not access checkout file://; installed Playwright Chromium instead and documented the issue.

## New research extension — closing the refinement gap (in progress)

User requests one implementation-independent source of truth, N interchangeable implementations, an external verifier inaccessible to candidates, and honest separation of sampled tests, bounded exhaustive evidence and refinement proofs. Preserve all original modules.

Planned validated milestones (commit/push each):
1. TLA+ behavioral specification, TLC-evaluated graph export (no handwritten business oracle), common NDJSON protocol, two independent candidate implementations plus mutants, sandboxed external conformance and trace checker.
2. Concrete-to-abstract model refinement checks and a mechanically checked unbounded refinement theorem for an explicitly scoped kernel; demonstrate why neither implies a proof of arbitrary TypeScript binaries. Include a delayed mutant that defeats short exhaustive histories.
3. Ninth interactive tutorial module, findings/API/security documentation, CI integration, full local and remote validation, clean Git audit.

### Extension milestone 1 — validated
- Added implementation-independent `conformance/spec/TicketBehavior.tla` and shared admission operator. Java adapter evaluates TLA directly through TLC; exports 1,231 exact states and 24 input-labeled successors each (29,544 edges). Normal TLC run cross-checks state count and invariants.
- Added wire-only interface, independent map/cached-free and event-log candidates, replay mutant and delayed-after-three-operations mutant. Candidate bundles contain no verifier/spec imports.
- Host-only Python checker/generator uses graph lookup, not business logic or `src/domain.ts`. Strict observed trace checking and custom `--candidate` mode support N compiled bundles.
- Docker mounts only one read-only candidate bundle, no authority or host checkout, no network/socket, unprivileged user/cap-drop/read-only root with resource limits. Executed sandbox attack probe and before/after authority hashes pass.
- `npm run build`, `npm run verify:conformance`, offline CLI trace checker and 4 checker unit tests pass. Each good candidate passes 14,425 exhaustive depth-3 histories, 200 sampled length-12 walks and all 29,544 abstract transition-cover tests. Replay mutant rejected everywhere; delayed mutant passes all depth-3 histories and fails longer campaigns, explicitly demonstrating the remaining black-box gap.
- `conformance/README.md` documents the interface, evidence levels and security/behavior limits. All outputs isolated under artifacts; Python bytecode disabled for these runners.
- Milestone 1 committed/pushed as `467b196`; original full verification still passes and checkout was clean after commit.

### Extension milestone 2 — validated
- Separated `TicketInterface.tla` vocabulary from authoritative behavioral rules; generated relation and candidate conformance results unchanged (1,231 states / 24 inputs).
- `ConcreteRefinement.tla`: independently authored numeric flags + cached inventory + ordered journal, mapped to the same abstract booking/receipt spec. Heartbeat is an abstract stuttering step. TLC checks `A!Spec` plus outputs/cache/type invariants over all 6,962 reachable finite concrete states. Confirmed-cancellation mutant triggers an actual action-refinement violation (exit 13).
- `RemainingRefinement.tla`: imports the SAME `Admission.tla` used by the behavioral spec. TLAPS proves unbounded initialization, acceptance equivalence, per-input step simulation, inductive bounds and full temporal kernel refinement under used = Capacity - free. All 31 obligations discharged; consume-extra mutant leaves 2/31 unproved (exit 3). This is a kernel theorem, NOT a proof of arbitrary TypeScript candidates or the entire ticket workflow.
- TLAPS 1.5.0 installed from official Linux release, hash-pinned in bootstrap. `setup-tools.py --refinement-only` rerun passes. Default bootstrap now installs all five tools. Proof runner configures bundled backends via PATH, uses fresh artifact directories + --nofp, and fails closed on wrong diagnostics.
- Added `npm run verify:refinement`, broadened .gitignore for .tlacache as defense in depth; actual proof caches/logs remain under artifacts. No source-tree caches left.
- `npm run verify:refinement`, full conformance campaigns/unit tests and TypeScript build pass. Conformance README explicitly distinguishes the three scopes and the TCB (no Isabelle replay claimed).
- Milestone 2 committed/pushed as `306a1f4`; original full verification still passes and checkout was clean after commit.

### Extension milestone 3 — complete, validated locally and remotely
- Added research findings in `docs/refinement-findings.md`: TLA as behavioral authority, necessary tooling/TCB, tested evidence ladder, hidden-state counterexample, reviewed GraphWalker/Apalache (not claimed as executed), and the justified-semantics connection still needed for universal actual-program refinement.
- Added a third positive candidate adapting the ORIGINAL `src/domain.ts` public API. It is sandboxed candidate code, not trusted oracle code. Existing pure domain now receives direct external conformance evidence; Store persistence/concurrency is explicitly out of scope.
- Added specification-only policy mutation test: modify artifact-copy cancellation rule, export new relation, reject unchanged map candidate observations with unchanged verifier; authored authority unchanged.
- Canonicalized generator input/edge order; a fifth unit test reverses exporter order and verifies identical bounded, seeded and transition-cover histories.
- Ninth tutorial lesson includes all required explanatory/defect/limits/comparison/exercise material. Browser explorer embeds selected ACTUAL expected/observed traces from generated evidence; never runs candidate code. Without evidence, displays explicit absence and disabled controls. Both build modes were tested offline in Chromium; final HTML has nine lessons, 51 exact source listings and nine quizzes. Screenshots reviewed, including the actual stale-response mismatch.
- README/prerequisites, common-interface guide, matrix, CONTRIBUTING and VALIDATION updated. Default five-tool bootstrap rerun succeeds. Node candidate image now explicitly pulled in CI; complete npm verify includes conformance and refinement BEFORE HTML build, requires actual evidence and publishes compact extension reports/graph/failure traces (not raw binaries or all large transcripts).
- Complete local `npm ci && npm run verify` and audit pass, preserving the original 13 Node tests, original formal tools/OTP and adding 15 candidate campaigns, five checker/generator tests, spec-authority mutation, bounded refinement and unbounded kernel proof.
- Final complete verification with canonicalized generator and five unit tests now passes; audit reports zero advisories. Default bootstrap has also been rerun with all five tools. Explicitly documented that the wire transport batches full traces (future inputs visible), so no online-causality or cross-reset claim is made.
- Milestone 3 committed/pushed as `67dfdaf`; complete post-commit verification + npm audit + `scripts/check-hygiene.py --clean` pass.
- Observed fresh remote CI run https://github.com/rfranr/beyond-codegen/actions/runs/51605265056 completed SUCCESS for `67dfdaf`, including all five tool installs, both Docker images, full extended verification, audit and clean-tree check. Published compact tutorial/evidence artifact: 680,107 bytes, no compiler binaries or full large transcript set.
- No remaining implementation steps or unavailable required tools. Extension entry points: `conformance/README.md`, `docs/refinement-findings.md`, `VALIDATION.md`, and ninth lesson in generated `artifacts/tutorial.html`.
- Final handoff records the observed CI result in a normal documentation commit. Preserve all original work and history; generated output remains ignored. Run `npm run verify` then `python3 scripts/check-hygiene.py --clean` to reproduce. The universal TypeScript-refinement gap remains explicitly documented, not claimed solved.

## Original task — completed handoff
- Tutorial milestone committed/pushed as `f0d367f`; complete post-commit verification and `scripts/check-hygiene.py --clean` pass with no source-tree outputs or dirty files.
- Observed remote CI run https://github.com/rfranr/beyond-codegen/actions/runs/51559924204 completed **successfully** on fresh Ubuntu 24.04, including tool installation, full verification, npm audit and clean-tree audit.
- Remote artifact `tutorial-and-verification-evidence` was published (315,320 bytes) with HTML, screenshots and logs/JSON, not compiler binaries.
- No remaining implementation steps or unavailable required tools. Generated local tutorial: `artifacts/tutorial.html`; entry point: `README.md`; exact claims: `VALIDATION.md` and `docs/comparison.md`.
- All milestones and hygiene fixes were committed/pushed normally; shared history was never rewritten. The generated Dafny files accidentally included in `1ca941f` were removed in follow-up commits, not hidden by rewriting history.
- For future work, run `npm ci`, `npm run verify`, and (after committing authored changes) `python3 scripts/check-hygiene.py --clean`. Tool bootstrap and browser prerequisites are in README. No stash remains.

## Local tools / environment
- `.tools/` is intentionally untracked. Already downloaded: TLA+ 1.8.0 jar, Alloy 6.2.0 jar, Dafny 4.11.0 distribution, GNATprove FSF 16.2.0 bundle.
- Java 21, .NET 8, Docker available. No host Erlang; pulled `erlang:27-alpine` (digest `sha256:3a90f724a62532963b322d43ea0f3189e33c0279b783ee80566fe1e07892abe6`).
- GNATprove uses its bundled private compiler/toolchain; verified and compiled successfully.
- Official docs researched: TLA+ USE.md, Alloy quickguide/CLI help, Dafny reference, SPARK user's guide, fast-check arbitraries, OTel Node guide, Erlang supervisor principles. Final tutorial must link these sources.
- User requires commit + push after each validated milestone, no history rewriting. Remote: `origin` → https://github.com/rfranr/beyond-codegen.git.

## Polyglot experiment — checkpoint 0
- Branch: `experiment/polyglot-conformance` (already selected when task began). Original work retained; task recorded in `TASK-experiment__polyglot-conformance.md`.
- Inspected NDJSON interface, TLC exporter, relation checker, campaigns and Docker sandbox. Original TLA+ files will remain unchanged. Rust 1.99.1, Java 21 and .NET 8.0.101 are available; prover availability is not yet established.
- Plan: (1) three typed executables + generalized restricted sandbox + identical positive/negative campaigns; (2) scoped Rust/Java proof experiments and F# generated properties; (3) measured comparative report and offline tutorial, full regression and hygiene.
- Generated builds, dependencies, logs and transcripts stay under ignored artifacts/ or .tools/. Host builds are only for repository-authored trusted code.
- Next: implement candidates and executable manifests, run all common campaigns, commit/push validated milestone. No polyglot results claimed yet.

## Polyglot milestone 1 — validated
- Added Rust (serde/serde_json, locked dependencies), Java 21 (records, checksum-pinned Gson 2.13.2), F#/.NET 8 (positive quantity wrapper, booking/action/result unions, no extra runtime package). Each serves the unchanged NDJSON protocol; original TypeScript remains untouched.
- Generalized existing sandbox to a single read-only payload directory, pinned runtime image and trusted argv; preserved original bundle invocation and all isolation/resource limits. No checkout/spec/verifier mounts. Builds use artifacts/polyglot only.
- `npm run verify:polyglot`: regenerates original TLC relation (1,231 states / 29,544 edges); exact same request files/hashes across four positives and three mutants. All positives pass 14,425 bounded histories + 200 seed walks + 29,544 transition-cover traces each. Each confirmed-cancellation mutant is rejected in all three campaigns. Actual observations/timings/hashes: ignored artifacts/polyglot/results.json and verification.log.
- Regression: npm run verify:conformance (including sandbox probe, five unit tests, policy-authority test), npm run build, npm test and hygiene pass. Original specification unchanged.
- Next: Kani/OpenJML availability and scoped proofs with negative controls; generated F# properties; then report/tutorial and final regression.

## Polyglot milestone 2 — validated
- Installed and executed Kani 0.69.0/CBMC 6.11.0 and OpenJML 21.0.30/Z3 5.1.0; checksum-pinned bootstrap is scripts/setup-polyglot-tools.py. No required tool unavailable. Kani installs a separate beta Rust toolchain; OpenJML includes its own Java/solver runtime. Verus/Creusot not attempted because Kani supplies the requested Rust experiment.
- Rust and Java candidates now actually call their small admission helpers. Kani symbolically checks all u32 free/quantity pairs with positive quantity: 13 checks succeed; a free-minus-quantity-plus-one mutant fails the exact-result assertion (exit 1). OpenJML proves both constructor/helper methods under explicit nonnegative-free/positive-quantity preconditions; same arithmetic mutant fails Postcondition (exit 6). No full-domain or compiler-equivalence proof claimed.
- OpenJML RAC separately executes one fitting pair; instrumented mutant raises the expected postcondition exception. Important observed limitation: default RAC only prints violations; runner explicitly selects `-Dorg.jmlspecs.openjml.rac=exception`. Normal candidate build is NOT RAC-instrumented.
- FsCheck 3.3.2 (locked test-only dependency) runs two metamorphic/smart-constructor properties x 300 cases using seed 20261224; a receipt-loss negative control fails on [0]. These are local authored properties, not another behavioral oracle. No shrinking claim: the observed counterexample required zero shrinks.
- `npm run verify:polyglot:extra`, pinned installer rerun, complete 21 shared polyglot campaigns after helper integration and repository hygiene all pass. Per-language runtime probes verify payload/root writes blocked and spec/verifier/socket not exposed. Evidence: artifacts/polyglot/extra/{results.json,*.log}.
- Next: comparative report with measured size/timing and explicit guarantee boundaries, offline lesson embedding actual results, final complete regression and normal push.

## Polyglot milestone 3 — validated locally; remote run next
- Added docs/polyglot-conformance.md: reproduction, authority/runtime architecture, actual verdicts and labeled warm-run timing snapshot, reproducible source metrics, code guard comparison, types/readability/toolchain/verification/defect/limits matrix. No subjective language winner; no full-program proof claim. README, conformance guide, CONTRIBUTING and VALIDATION link the experiment and distinguish all evidence levels.
- Offline lesson 10 embeds complete candidate/proof/runner/report sources; new results panel displays actual records, counterexample, hashes/versions, timings and exact current cancellation guards. No candidate runs in the browser. Evidence loader verifies source/spec digests and explicitly handles absent/partial evidence. Tests exercise current, disabled, stale source/spec, absent and partial result files without editing authored sources/specs.
- HTML validated in offline Chromium: 10 lessons, 66 exact source listings, 10 quizzes, existing playground/race/trace interactions, current result tables, counterexample, guard excerpts and mobile layout. Evidence-bearing and --without-evidence builds pass. Initial long-path heading overflow was caught and fixed; final screenshot artifacts/tutorial-polyglot.png inspected.
- `npm run verify:experiment` now runs new campaigns + supplementary checks + evidence tests + COMPLETE original npm verify + strict polyglot browser evidence test. Final command passed (artifacts/polyglot/final-verification.log), npm audit has zero vulnerabilities; git diff --check and hygiene pass. Original conformance/spec and src have no diff against starting commit 4fec99b.
- Existing CI workflow extended (no new orchestration service): pinned Rust 1.99.1, optional tool bootstrap, full experiment and compact evidence publishing. FSharp.Core explicitly pinned at 8.0.101 to keep locked FsCheck restores compatible across .NET 8 SDK patch versions. Rust target/ excluded/audited as generated output.
- Next checkpoint: commit/push this validated milestone; inspect resulting remote CI if available, record outcome/limitations and final clean-tree audit. No remaining local implementation deliverables. Reproduce from a fresh checkout with README prerequisites, both setup scripts and npm run verify:experiment.

## Polyglot experiment — completed handoff
- Milestones committed/pushed normally: plan `212a9ce`, executables/shared campaigns `9ac47f7`, supplementary verification `2585f36`, report/tutorial/full pipeline `906df2f`. No force-push, history rewrite, merge to main, source/spec accommodation or added orchestration service.
- Fresh remote CI for `906df2f`: https://github.com/rfranr/beyond-codegen/actions/runs/51637760705 completed SUCCESS, including both tool bootstraps, pinned Rust, all 21 cross-language campaigns, supplementary positive/negative checks, original full regression, browser evidence checks, audit and clean-tree hygiene. Compact tutorial/evidence artifact published: 922,466 bytes. Earlier milestone baseline CI runs also succeeded.
- Final report wording clarifies literal-union types (not stronger discrimination), FsCheck compile/startup timing and ordinary package/rustup user caches. Rebuilt offline HTML and strict browser validation after those documentation edits; pass.
- Entry points: docs/polyglot-conformance.md (report/reproduction), README.md (commands), VALIDATION.md (scope and remote result), artifacts/tutorial.html (generated offline tutorial). Main command: npm run verify:experiment after installing base and optional tools. All generated outputs remain ignored.
- All deliverables completed and validated. No unavailable requested proof tool, pending implementation, or remaining approval step. Universal compiled-program refinement, persistence/concurrency, arbitrary-input safety and language-wide performance/readability rankings remain explicitly outside the established evidence.
- Final handoff is a documentation-only normal commit; run python3 scripts/check-hygiene.py --clean after committing. Another agent need not repeat completed work.
