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
- `scripts/setup-tools.py` downloads pinned checksum-checked tools. Installer still needs an end-to-end rerun before final validation.
- Logs/counterexamples regenerated under ignored `artifacts/`; runner never silently skips tools.
- Follow-up hygiene correction: Dafny generated compiler artifacts were inadvertently included in the milestone commit. Removed in a new commit (history preserved), redirected Dafny execution into `artifacts/`, and reran all formal checks successfully.

## Next milestones
3. Property tests, tracing, supervision (TypeScript + real Erlang/OTP), deterministic simulation, migration and rollback.
4. Offline interactive HTML, README, comparison matrix, CI, full validation report.

## Local tools / environment
- `.tools/` is intentionally untracked. Already downloaded: TLA+ 1.8.0 jar, Alloy 6.2.0 jar, Dafny 4.11.0 distribution, GNATprove FSF 16.2.0 bundle.
- Java 21, .NET 8, Docker available. No host Erlang; pulled `erlang:27-alpine` (digest `sha256:3a90f724a62532963b322d43ea0f3189e33c0279b783ee80566fe1e07892abe6`).
- GNATprove uses its bundled private compiler/toolchain; verified and compiled successfully.
- Official docs researched: TLA+ USE.md, Alloy quickguide/CLI help, Dafny reference, SPARK user's guide, fast-check arbitraries, OTel Node guide, Erlang supervisor principles. Final tutorial must link these sources.
- User requires commit + push after each validated milestone, no history rewriting. Remote: `origin` → https://github.com/rfranr/beyond-codegen.git.
