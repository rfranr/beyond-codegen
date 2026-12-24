# Validation record

Executed locally on **2026-12-24**, Linux x86_64. This is an authored summary of observed runs, not a claim that every possible execution is correct. Reproduce the evidence with the commands below; regenerated logs and binaries remain ignored under `artifacts/`.

## Environment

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

- Unbounded TLA+/Alloy theorems, liveness or formal refinement from either model to TypeScript.
- Transfer of the separate Dafny/SPARK proof to the TypeScript domain or any file I/O.
- Arbitrary scheduler, network, OS, device or filesystem failures; physical power loss; NFS semantics.
- Multi-process ownership, distributed synchronization, replication, payment/external-effect exactly-once behavior.
- Live schema upgrade, a v2 service implementation, or rollback that preserves writes made after upgrade.
- A probability of production correctness from generated histories or schedule counts.
- Browser support beyond the observed Chromium run. Local storage may be disabled; the page falls back to a nonpersistent checklist.

## Observed remote CI

GitHub Actions run [51559924204](https://github.com/rfranr/beyond-codegen/actions/runs/51559924204) completed **successfully** for tutorial commit `f0d367f`. On a fresh Ubuntu 24.04 runner it installed the pinned tools, pulled OTP, installed Chromium, ran the demo and full verification, passed npm audit and the clean-tree check, and published `tutorial-and-verification-evidence` (HTML, screenshots, logs and JSON; no compiler binaries).

CI is defined in `.github/workflows/verify.yml` with commit-pinned official actions and the same complete lab commands. This remote success is observed independently of the local run; future runs and environment changes still need their own results.
