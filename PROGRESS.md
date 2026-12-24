# Progress / resume notes

## Milestone 1 — reference application (validated)
- Implemented `src/domain.ts`, `src/store.ts`, `src/demo.ts` and five core tests.
- Checked: `npm run build`, `npm test` (5/5), `npm run demo`, `npm audit` (zero advisories).
- Node dependencies are exact-pinned with a lockfile; current OpenTelemetry consolidated SDK replaces deprecated packages.
- Storage assumptions: one OS process owns a snapshot; in-process duplicate owners rejected; POSIX local filesystem atomic rename and fsync. No distributed locks or physical power-loss validation.

## Next milestones
2. Formal models/proofs: TLA+ + Alloy, Dafny + SPARK, defect-detection runner.
3. Property tests, tracing, supervision (TypeScript + real Erlang/OTP), deterministic simulation, migration and rollback.
4. Offline interactive HTML, README, comparison matrix, CI, full validation report.

## Local tools / environment
- `.tools/` is intentionally untracked. Already downloaded: TLA+ 1.8.0 jar, Alloy 6.2.0 jar, Dafny 4.11.0 distribution, GNATprove FSF 16.2.0 bundle.
- Java 21, .NET 8, Docker available. No host Erlang; pulled `erlang:27-alpine` (digest `sha256:3a90f724a62532963b322d43ea0f3189e33c0279b783ee80566fe1e07892abe6`).
- GNATprove runs but may need GNAT compiler/toolchain installed separately; investigate at milestone 2.
- Official docs researched: TLA+ USE.md, Alloy quickguide/CLI help, Dafny reference, SPARK user's guide, fast-check arbitraries, OTel Node guide, Erlang supervisor principles. Final tutorial must link these sources.
- User requires commit + push after each validated milestone, no history rewriting. Remote: `origin` → https://github.com/rfranr/beyond-codegen.git.
