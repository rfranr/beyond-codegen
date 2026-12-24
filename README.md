# Beyond Code Generation

**AI writes the code. Humans define the rules.** A small TypeScript ticket system and **ten hands-on lessons** on specification, proofs, contracts, tests, tracing, recovery, simulation, safe evolution and **independent conformance of interchangeable implementations**, including a TypeScript/Rust/F#/Java experiment—without inventing a general-purpose language.

## Quickstart

Requires **Node.js 24+ and npm**. From the repository root:

```sh
npm ci
npm run demo
npm run tutorial
```

Open **`artifacts/tutorial.html`** directly in a browser. It is a single offline file with embedded explanations, diagrams, actual source code, a working reservation playground, race replay, quizzes and exercises. The ninth lesson includes a specification-versus-candidate trace explorer when actual conformance evidence has been generated; without it, the page explicitly shows evidence as unavailable rather than inventing verdicts. Lesson 10 adds cross-language architecture diagrams, actual cancellation-guard comparisons and recorded polyglot validation tables. Those tables explicitly report missing evidence until the experiment is run. No server, CDN, telemetry backend or external assets are needed. Shell commands shown in the page run in your terminal, not your browser. The browser playground is in-memory; it does not simulate disk durability.

`npm test` runs the 13 TypeScript tests, including the deliberate-defect checks. `npm run build` type-checks without emitting files. `npm audit` checks locked Node dependencies.

## Run the complete lab

The full reproducible environment is **Linux x86_64** with:

- Node.js 24+, npm, Python 3.12+, `curl`, `unzip` and Git.
- Java 21 **JDK** (`java` and `javac`) and .NET **8 SDK**, not only the .NET runtime (Dafny executable example).
- Docker with permission to run containers, for pinned official Erlang/OTP 27 and isolated Node 24 candidate images.
- Internet access for the initial npm/tool/image downloads and possibly the first .NET restore. Subsequent examples use local tools; documentation links are optional further reading.
- About **6 GB free disk** for dependencies, tools and generated output. The GNATprove archive alone is about 471 MB compressed.

```sh
python3 scripts/setup-tools.py
# Pull before execution: both test and candidate containers have networking disabled.
docker pull erlang:27-alpine@sha256:3a90f724a62532963b322d43ea0f3189e33c0279b783ee80566fe1e07892abe6
docker pull node:24-bookworm-slim@sha256:55fb5f5a527ea2c5c4a95f963e48ef90aa38c7b346054fdc8ee9957a2b55d205
npm run verify
```

The installer checks pinned release SHA-256 digests and installs tools under ignored `.tools/` without root. It intentionally supports Linux x86_64 only; use a compatible Linux VM for the full lab on other hosts. Tool versions: TLA+ 1.8.0, Alloy 6.2.0, Dafny 4.11.0, GNATprove FSF 16.2.0 and TLAPS 1.5.0. Existing base-tool installations can run `python3 scripts/setup-tools.py --refinement-only` to add just TLAPS. Exact Node versions are in `package-lock.json`; runtime observations and limitations are in [VALIDATION.md](VALIDATION.md).

**Missing tools are failures, never silent skips.** `npm run verify` type-checks, runs TypeScript tests, original formal tools/OTP, external conformance campaigns, checker unit tests, a specification-only policy mutation and scoped refinement checks/proofs, then builds/checks the HTML with actual evidence in a real browser and audits repository hygiene. The formal runner requires the expected diagnostics/receipts as well as exit codes; a broken parser is not counted as detecting a defect.

### Browser validation

The browser test uses Playwright with `CHROME_PATH` if set, a detected host Chrome, or Playwright's installed Chromium. If neither browser is available, install it once:

```sh
npx playwright install chromium
# If Linux browser libraries are absent, install the dependencies in a suitable VM/container:
# npx playwright install --with-deps chromium
npm run test:tutorial
```

No browser download is needed merely to open the tutorial yourself. Playwright is a development-only test driver, not an application framework.

## Lessons and commands

| Module | Execute | Expected evidence |
|---|---|---|
| 1. TLA+ and Alloy | `npm run verify:formal` | TLC bounded state exploration + stale-read trace; Alloy witness and mutant counterexample |
| 2. Dafny and SPARK | `npm run verify:formal` | Discharged kernel obligations, compiled runs, rejected +1 mutations |
| 3. Design by Contract | `node --import tsx --test test/core.test.ts` | Invalid commands/states rejected; concurrency, persistence and retry tests |
| 4. fast-check | `node --import tsx --test test/properties.test.ts` | 300 oracle histories + minimized capacity-guard defect |
| 5. OpenTelemetry | `node --import tsx --test test/tracing.test.ts` | Related error spans; intentionally missing child detected |
| 6. Supervision | `node --import tsx --test test/recovery.test.ts test/process-crash.test.ts` and `npm run verify:otp` | Durable retry, actual SIGKILL recovery, real OTP restart and temporary-child defect |
| 7. Deterministic simulation | `node --import tsx --test test/simulation.test.ts` | Six schedules, four mutant violations, exact replay |
| 8. Migration and rollback | `node --import tsx --test test/migration.test.ts` | 200 round trips; bad availability and destructive rollback refused |
| 9. External conformance / refinement | `npm run verify:conformance` and `npm run verify:refinement` | Same TLA authority judges N isolated candidates; bounded trace/model checks distinguished from unbounded kernel proof |
| 10. Polyglot experiment | `npm run verify:polyglot` and `npm run verify:polyglot:extra` | TypeScript/Rust/F#/Java share identical campaigns; three policy mutants rejected; scoped Kani/OpenJML checks and FsCheck properties |

Every negative example is contained in a test or generated copy. A passing suite means the intentional failure was **observed as expected**, not that the mutant is safe. See the [comparison matrix](docs/comparison.md) for precise guarantees, limits and practical costs.

## The refinement-gap research module

The original eight modules remain intact; their model/implementation gaps were not retroactively declared solved. The new [research findings](docs/refinement-findings.md) and [conformance guide](conformance/README.md) address the central question directly:

- **Authority:** implementation-independent `conformance/spec/TicketBehavior.tla`; input vocabulary and admission arithmetic in separate specification modules.
- **Independent oracle:** TLC evaluates the specification into 1,231 reachable states / 24 inputs / 29,544 edges. The exporter/checker contain no ticket business logic and import no candidate implementation.
- **Interchangeability:** wire-only NDJSON interface; independent map/cached-inventory and event-log candidates, an adapter for the original generated pure domain API, plus replay and delayed-failure mutants. No common implementation logic is used as the verifier.
- **Authority isolation:** each container receives only one read-only candidate bundle, public configuration and inputs. It has no specification, verifier, checkout or Docker-socket mount; an executed attack probe tests this boundary. Host tools/kernel/runtime remain trusted.
- **Observed evidence:** all three positive candidates pass all 14,425 length-0..3 histories, 200 sampled length-12 walks and all 29,544 abstract transition-cover tests. The replay mutant fails; the delayed mutant passes every short history and fails longer tests. A specification-only policy change changes the verdict without candidate/verifier edits.
- **Refinement scope:** TLC checks an independent concrete model against the same abstract spec over 6,962 states; **TLAPS proves an unbounded admission-kernel refinement theorem (31 obligations)**. Neither is silently claimed as a universal proof of the actual TypeScript programs.

To judge N already-built self-contained `.mjs` implementations without changing the verifier:

```sh
python3 scripts/verify-conformance.py \
  --candidate artifacts/conformance/candidates/map.mjs \
  --candidate artifacts/conformance/candidates/events.mjs
```

Custom-candidate mode exits nonzero on **any** mismatch. Never execute arbitrary candidate dependency hooks/build scripts on the host. Protocol, offline trace checking, trusted-tool assumptions and limitations are documented in `conformance/README.md`. These new implementations cover a sequential in-memory interface, not the original Store's persistence/concurrency behavior. TLA+ is the behavioral source of truth; an unverified bridge from an arbitrary real program's semantics still prevents a universal refinement claim.

## Polyglot experiment

The [comparative report](docs/polyglot-conformance.md) records implementation sizes, actual validation/timing results, type-model differences, toolchain costs and limitations. All four positive implementations pass the same three campaigns generated from the **unchanged** TLA+ specification. Rust/F#/Java confirmed-cancellation mutants are rejected in every campaign. The original TypeScript and persistent Store remain intact; the new implementations expose only the existing sequential in-memory interface.

With the base prerequisites above, add Rust/cargo/rustup (observed/CI Rust 1.99.1) and roughly **5 GB additional disk**:

```sh
npm run verify:polyglot
# Optional supplementary verification, separate from behavioral acceptance:
python3 scripts/setup-polyglot-tools.py
npm run verify:polyglot:extra
# Full original regression + experiment + evidence-bearing HTML/browser tests:
npm run verify:experiment
```

The build pulls digest-pinned Java/.NET runtime images and checksum-verifies Gson; Rust dependencies and test-only FsCheck are locked. Candidate containers still have no network or authority mounts. The optional installer pins Kani 0.69.0 and OpenJML 21.0.30; Kani adds a separate Rust compiler/CBMC, and OpenJML includes Java/Z3. Both verified on the observed host. If unavailable, record the limitation with `python3 scripts/verify-polyglot-extra.py` (without `--require-tools`) and continue conformance; the strict npm command does not count unavailable provers as successes.

Kani/OpenJML cover **small admission helpers actually called by the candidates**, not the complete ticket workflow or release binaries. FsCheck supplies generated replay properties, not deductive proof. F# smart constructors and Java RAC illustrate runtime checking. None substitutes for external conformance or closes the universal implementation-refinement gap. The HTML embeds current recorded results and rejects stale source/spec hashes rather than presenting old measurements as new evidence.

## Reference application

This is a library and executable demo, not an HTTP service. There are no users, payments, queues, brokers or databases to configure.

```ts
import { Store } from './src/store.ts';
const store = await Store.create('/tmp/tickets.json', 2);
try {
  console.log(await store.execute({
    kind: 'reserve', key: 'request-1', id: 'alice', quantity: 1
  })); // { status: 'held' }
  console.log(await store.execute({
    kind: 'confirm', key: 'request-2', id: 'alice'
  })); // { status: 'confirmed' }
} finally { await store.close(); }
```

Use a new empty path to initialize inventory. Reopening an existing snapshot requires the same capacity and validates the stored v1 schema. An existing snapshot is never silently reinitialized after a parse or validation error.

### API and business rules

- `Store.create(path, capacity, tracer?)`: opens/initializes one snapshot; capacity is a nonnegative safe integer. `tracer` is an optional OpenTelemetry API tracer.
- `execute(command, options?)`: serialized asynchronous command, returning `{status}`. All commands require nonempty `key` and `id` strings of at most 100 characters. `reserve` additionally requires a positive safe-integer `quantity`; other kinds are `confirm` and `cancel`.
- `reserve`: creates a `held` reservation or returns `sold-out` / `exists`. Active inventory counts **held + confirmed**, not cancelled.
- `confirm`: held → confirmed; confirmed remains confirmed. Cancelled → `invalid-transition`. Unknown ID → `missing`.
- `cancel`: held → cancelled; cancelled remains cancelled. Confirmed → `invalid-transition`. Unknown ID → `missing`.
- An identical key and payload returns the **original response**, even after resource state changes. A different payload under the same key throws `ContractError`. Sold-out/missing/invalid-transition results are also persisted. A cancelled ID cannot be reused.
- `snapshot()`: defensive copy of current memory; after a persistence failure this may be stale. Reopen storage to resolve uncertain outcome.
- `close()`: waits for queued work and releases in-process ownership. Do not issue new work while closing.
- `options.fault`: test-only `'before-rename'` or `'after-commit'`. A write failure poisons the instance; close and reopen before retrying. `omitPersistenceSpan` is a test-only instrumentation defect.
- Pure domain functions and full types are in `src/domain.ts`. `transition(..., true)` is an explicit test-only capacity-guard defect, never enabled by the Store.

### Storage and failure assumptions

**Exactly one OS process may own a snapshot path.** A guard rejects duplicate owners within one process, but there is no cross-process lock. The queue is not distributed synchronization. Local POSIX atomic rename and working file/directory `fsync` are required; do not assume the same behavior on NFS, network filesystems or arbitrary Windows filesystems.

Each command rewrites a small JSON snapshot containing reservations **and receipts**. It syncs staged bytes, renames, then syncs the directory. A crash before rename leaves old committed state; a lost acknowledgement after commit leaves a replayable receipt. Uncertain failures require reopen. The tests inject faults and SIGKILL real processes at those boundaries; they do not test physical power loss or every intermediate I/O failure. Corrupted committed data fails closed; no repair, replication, backup service or external-side-effect exactly-once protocol exists. Receipts/tombstones grow without compaction. There is no hold expiry or cancellation of confirmed tickets.

### Migration API

`up(state)` and `down(v2)` check the new representation and convert between versions. `upgradeFile(path)` creates `path.backup` once and replaces a validated v1 snapshot with v2. `rollbackFile(path)` restores exact original bytes **only** if no bytes changed since upgrade (also accepts already-restored bytes).

These are standalone **offline maintenance** examples: stop all writers first. The Store remains v1 and rejects upgraded v2 files. This is not a live upgrade or a v2 service implementation. Backup files are intentionally retained; subsequent upgrades require deliberate backup management. New post-upgrade writes require a separately designed lossless reverse migration or a forward fix. The rollback byte guard does not replace a lock or disaster recovery.

## Repository map

- `src/`: domain, durable Store, demo, OTP-inspired retry and migration kernels.
- `examples/`: authored TLA+, Alloy, Dafny, SPARK, real Erlang and deterministic simulator sources.
- `test/`: executable positive examples and assertions that deliberate defects are detected.
- `conformance/`: external TLA authority, wire interface, independent candidates, generic checker/generators, sandbox and proof sources; see its README.
- `tutorial/`: authored lesson content, HTML template and browser interaction source.
- `scripts/`: checksum-checked tools, formal/OTP/browser runners, HTML builder and hygiene audit.
- `docs/comparison.md`, `docs/refinement-findings.md`, `VALIDATION.md`: guarantee boundaries, research findings and observed execution.
- `.tools/`, `node_modules/`, `artifacts/`: local ignored tools/dependencies/output. All compiler output, mutated sources, traces, receipts, beams and the built tutorial live in `artifacts/`, never among the authored examples.

To check that verification did not dirty a committed checkout:

```sh
python3 scripts/check-hygiene.py --clean
```

The build leaves authored files untouched. CI performs the full lab and the clean-tree check, and publishes the generated tutorial and evidence as an artifact. Normal verification never installs tools or changes lockfiles.

## Troubleshooting

| Symptom | Action |
|---|---|
| Missing `.tools/` binary/JAR | Run `python3 scripts/setup-tools.py`; requires Linux x86_64, curl/unzip and download access. |
| Dafny verifies but cannot execute | Install the .NET 8 SDK; check `dotnet --list-sdks`. Initial restore may require network access. |
| OTP/candidate image unavailable or Docker denied | Start Docker, obtain container permission and pull both pinned images before rerunning verification. |
| Missing TLAPS or backend | Run `python3 scripts/setup-tools.py --refinement-only`; the runner configures the bundled SMT/temporal backends. Proof caches are not accepted as a substitute for execution. |
| Ninth lesson says no evidence is embedded | Run `npm run verify:conformance` then `npm run tutorial`; the Node-only quickstart intentionally does not invent recorded conformance results. |
| Browser executable missing / host sandbox reports `ERR_FILE_NOT_FOUND` | Run `npx playwright install chromium`, or set `CHROME_PATH` to an unsandboxed browser able to read the checkout. Flatpak host browsers may hide repository paths. |
| Snapshot failed / key conflict | Close and reopen after persistence failure; retry the identical payload/key. A key conflict is a business caller error, not a transient failure. |
| Corrupt snapshot or v2 rejected by Store | Do not delete business data to silence the error. Inspect bytes; use the documented stopped-writer rollback only within its guard. |
| Changed bounds stop a formal runner | Review the property and expected defect outcome. Larger capacity can make this specific mutant unobservable; an expected-failure assertion must not be blindly removed. |

## Provenance and contribution

Official current documentation is linked inside the self-contained tutorial. Tool versions are pinned for reproducibility even where newer documentation describes additional features. The runnable scripts and observed outputs delimit all guarantee claims. “UltraLang” is used only as motivation from the brief; this repository does not assert or implement an external UltraLang specification.

See [CONTRIBUTING.md](CONTRIBUTING.md). Project source is [MIT-licensed](LICENSE); downloaded third-party tools retain their own licenses and are not vendored.
