# The specification, not the implementation, owns the verdict

## Research question and result

Can existing tools independently establish that **N interchangeable generated implementations conform to one implementation-independent specification**, rather than verifying a model and trusting that the programs resemble it?

**For the executed, bounded behavioral domain: yes, with an explicit bridge and external isolation. For arbitrary TypeScript executions: the tests in this repository are not a proof.** TLA+ can be the behavioral source of truth; TLC alone is not a TypeScript verifier. We additionally need a public operation/observation contract, a TLA evaluation/export adapter, specification-derived generation, an external trace checker, and execution isolation. A universal refinement claim additionally needs a justified connection from each real program's semantics to the specification, not a second model drawn to look like that program.

This extension preserves the first eight modules and adds executable evidence of both progress and the remaining gap.

## Authority and data flow

```text
Human-owned TicketInterface.tla + Admission.tla + TicketBehavior.tla
                  │ evaluated, not manually reimplemented
                  ▼
      TLC → exact finite labeled transition relation
                  │                    │
                  ▼                    ▼
        model-based generators    external trace checker → verdict
                  │                    ▲
                  ▼                    │
      requests on stdin → isolated candidate → public responses on stdout
                          map / events / N others
```

An additional candidate wraps the original generated `src/domain.ts` public API. The adapter belongs to the candidate, not the oracle, so the existing pure domain code now receives the same independent conformance checks instead of being trusted by resemblance. Store persistence remains outside this module's contract.

The specification is parameterized by IDs, request keys, positive quantities and capacity. It defines original-response replay, payload conflicts, all reservation states, inventory consumption and fresh-key rejection receipts. Its abstract memory is not an implementation data-structure prescription. An imperative map service and an event-history service satisfy the same public interface without sharing business logic.

The graph exporter has **no ticket decisions**: it asks TLC for initial/successor states and evaluates the specification's `Replies` and `Observation`. The Python verifier has **no ticket decisions**: it performs relation lookup, validates exact observed outputs/public state, and rejects mismatches. Neither imports candidate code or the existing reference application's `transition`. Specification-owned initial state, reply and observation are all checked; capacity safety alone would miss wrong-but-capacity-valid responses.

The source of truth is the authored TLA+, not a cached JSON file: normal verification regenerates the graph and cross-checks its state count against an ordinary TLC run. Offline trace checking deliberately trusts its supplied graph. The exporter, parser, configuration, JSON conversion and checker are part of the trusted computing base, not verified translators.

### Does editing the specification actually change the verdict?

Yes, in an executable negative test. `scripts/check-spec-authority.py` changes **only an artifact copy** of the specification to allow confirmed-ticket cancellation, exports that new relation, and checks the **unchanged** map implementation's recorded traces with the **unchanged** checker. They are rejected against the new policy. The original authority, implementation and verifier files are preserved. This demonstrates that the verdict is not secretly hard-coded to the current candidates.

## Evidence ladder, with deliberately different claims

| Approach | Executed here | What follows | What does not follow |
|---|---|---|---|
| Model-based sampled conformance | 200 specification walks of 12 completed operations for each candidate | Each passing observed trace belongs to the exported relation | Arbitrary future histories, liveness, concurrency, or a program theorem |
| Specification-derived exhaustive bounded tests | Every length 0..3 word over 24 commands: 14,425 fresh-instance traces | Conformance for every such bounded history, for the observed deterministic runs | Conformance at operation 4 or for hidden implementation state |
| Specification transition coverage | Shortest access path to each abstract state, then every outgoing edge: 29,544 traces | Every edge of the finite abstract graph has a passing observed realization in all three positive candidates | Every concrete state was reached, or every access path to an abstract state was equivalent |
| Trace conformance checking | Offline checker validates recorded initial observation and every labeled response/public observation | Membership of those finite sequential traces in that supplied relation | Missing events reconstructed, overlapping calls linearized, or the real internal state proved consistent |
| Exhaustive bounded formal refinement | TLC checks a concrete representation model, mapping and abstract `Spec` over all 6,962 reachable model states, plus output equivalence | Model refinement for the finite constants and explicit mapping (subject to TLC's fingerprinting) | Equivalence of that handwritten concrete model to either compiled TypeScript candidate |
| Formal proof of refinement | TLAPS discharges 31 obligations for a remaining-capacity kernel against the same imported `Admission.tla` | Unbounded mathematical initialization, acceptance/step simulation, invariant and temporal refinement for that kernel | The full ticket workflow, TypeScript code, compiler/runtime, I/O, crash behavior or a proof for N arbitrary binaries |

### Why 100% abstract coverage is not enough

A delayed mutant behaves correctly on its first three operations and deliberately lies on its fourth. It passes **all 14,425** depth-three histories, not just a lucky random sample. It fails longer sampled and transition-cover campaigns. A different mutant could hide the same defect until operation 100,000 or until a particular untested history.

Likewise, two histories may end in the same abstract booking/receipt state but different hidden concrete counters. Exercising each abstract edge from one access path does not prove that edge behaves correctly from all those hidden states. No state bound, implementation determinism theorem, W-method applicability assumptions or completeness theorem for arbitrary programs is silently assumed here. Candidates can also branch on environmental inputs absent from the model; the sandbox reduces environmental exposure but does not prove it irrelevant.

The result is stronger than “tests passed”: it identifies precisely **which behavior was exhaustively covered and which state-space connection is missing**.

## The formal refinement experiments

### Full behavior: an independent representation model

`ConcreteRefinement.tla` uses numeric flags, quantities, cached free inventory and an ordered receipt journal. Its behavior is written independently of `TicketBehavior`'s outcome/transition helpers. The mapping constructs abstract bookings and the key-indexed receipt ledger. A heartbeat changes only a hidden concrete variable and therefore maps to an abstract stuttering step.

The checked temporal property is the abstract `A!Spec`; separate invariants check representation/cache validity and `Reply(c) = A!Outcome(c)` for every input at every reachable state. **That output condition matters:** state refinement alone could overlook a wrong reply on a request that leaves abstract state unchanged. A mutant allowing confirmed cancellation violates the actual abstract action relation after reserve → confirm → cancel. The negative run deliberately omits the earlier output invariant to exhibit that action violation instead of merely stopping at a possible wrong response.

This is formal model-to-model refinement checking at the same finite constants as the executable conformance graph. It does not inspect or extract actual TypeScript source/bytecode. A human claim that this model “represents” an implementation is not promoted into a theorem.

### Unbounded proof: a connected arithmetic kernel

`RemainingRefinement.tla` imports the exact `Admission.tla` used by the behavioral specification, not a newly invented arithmetic oracle. The concrete step independently subtracts an accepted quantity from `free`. The abstraction is `used = Capacity - free`. The proof establishes:

1. Concrete initialization establishes abstract initialization and bounds.
2. The same input quantity is accepted by the concrete and abstract guards.
3. Each concrete step simulates the abstract admission step and preserves bounds.
4. Concrete stuttering simulates abstract stuttering.
5. Every behavior of the concrete mathematical kernel satisfies the abstract temporal specification.

Capacity is any natural number and quantity any positive natural: this is **not finite enumeration**. TLAPS checks all 31 obligations; no `OMITTED`, unchecked axiom replacing the theorem, or cached result is used. A consume-one-extra mutation leaves two obligations unproved. TLAPS, SMT, temporal backends and libraries are trusted; this run does not use Isabelle certificate replay. Mathematical integers are not JavaScript floating-point semantics. The proof scope is explicitly the kernel, not the whole workflow or a generated executable.

## Can TLA+ be the sole source of truth?

**Behavioral authority: yes. Universal implementation verifier by itself: no.**

- TLC can execute a finite configuration of the authored transition relation. This project uses its pinned Java evaluation API to obtain both test inputs and expected observations directly from TLA+.
- TLA+ refinement mappings and TLAPS can express/check model refinements and unbounded proofs. A mapping and proof obligations must connect actual concrete semantics, including outputs and stuttering. Simply checking capacity invariants in two separate models is not refinement.
- The common wire protocol, observation mapping, finite configuration, graph exporter, external checker and sandbox are additional necessary tooling in this experiment. They are kept small and visible rather than hidden behind a claim that TLC verifies arbitrary code.
- A program verifier could prove a candidate implementation against an external contract or a verified translation of a restricted TLA fragment. That translation and the interface/runtime connection become obligations too. Automatically maintaining a verified bridge for arbitrary TypeScript is not implemented here.
- Generating a table interpreter from the same graph could make a restricted implementation correct by construction, but checking that interpreter against its own table would not independently establish correctness of unrelated AI-generated implementations. It would also require its own interpreter/toolchain proof to make an unbounded executable claim.

### Other tooling considered, not executed or claimed as evidence

- **GraphWalker** generates tests from behavioral models and supports model-coverage strategies. It can replace exploration plumbing, not establish arbitrary-program refinement or eliminate a separately mistranslated model. This project directly walks TLC's relation to avoid maintaining a second behavioral model.
- **Apalache** symbolically checks TLA+ and requires its own supported-language/typing assumptions. It can help scale model checks; it is not an automatic semantic extraction/proof tool for these TypeScript programs. No Apalache result is claimed here.
- **Trace-validation tooling** documents how logged implementation executions can be checked against a TLA model. Such checks still depend on a faithful logging/abstraction bridge. Here the harness observes completed public responses from outside the candidate instead of trusting candidate-supplied internal execution logs. The candidate's public observations are part of the API, not proof of hidden physical storage.

## Isolation protects the authority, not the business behavior

Candidates receive only public configuration and commands. The host chooses the specification, regenerates expectations and decides the verdict. The sandbox exposes only `/candidate.mjs` as a read-only mount. It provides no host checkout, spec/verifier mounts, Docker socket, network or credentials; it runs unprivileged with a read-only root, dropped capabilities, no-new-privileges and resource limits. A real attack probe verifies denied authority/bundle writes and absent authority/socket reads. Host authority-file digests are also checked before/after.

A malicious candidate can still emit plausible lies, exhaust its budget or exploit a vulnerability in the trusted isolation stack. A pass establishes conformance of observed API behavior, not benevolence or absence of exploits. Docker/kernel escape resistance is not a mathematical theorem here. Never execute arbitrary candidate dependency hooks/build scripts on the host; custom verification accepts already-built self-contained bundles. The host author/admin can of course edit the authority—this is not a protection against the trusted human defining the rules.

## Remaining limitations and adoption path

The module specifies **sequential, in-memory completed operations**, valid finite inputs and explicit observations. The NDJSON transport batches a full trace per request: candidates see future commands in that trace. The checker validates the returned finite behavior; it does not establish online causality, response timing or cross-reset behavior. It preserves but does not claim refinement for the original persistent Store. No malformed-input policy, overlapping call histories, linearizability, fairness, liveness, filesystem fault model, external side effect or live migration is included. Process timeouts are operational verifier limits, not specified real-time correctness requirements. General nondeterministic specifications need a set-of-possible-states trace checker; this adapter fails closed unless each input has exactly one successor.

For a stronger real-program claim, choose and state a tractable connection:

1. Restrict critical implementations to an existing verifiable subset/language and discharge simulation obligations against the external contract; account for calls, machine arithmetic and effect boundaries.
2. Extract a model from each actual implementation with a justified semantics-preserving translation, rather than authoring a convenient concrete model by hand.
3. Establish a complete finite-state bound and deterministic controllability/observability assumptions before claiming exhaustive black-box equivalence; otherwise retain the bounded-testing label.
4. For concurrent or durable services, extend the **specification first**, then supply external invocation/response/crash observations and the necessary linearization/recovery mapping.

This requires additional engineering and trusted-tool reasoning, but **not a new general-purpose language**. The meaningful outcome is an explicit evidence ladder with an independently controlled authority—not a promise that more test generation alone closes every refinement gap.

## Official sources consulted

- [Lamport: refinement mappings in PlusCal/TLA+](https://lamport.azurewebsites.net/tla/tutorial/session11-1.html)
- [TLA+ trace validation](https://www.docs.tlapl.us/using:tlc:trace_validation)
- [TLC FastTool evaluation source](https://github.com/tlaplus/tlaplus/blob/master/tlatools/org.lamport.tlatools/src/tlc2/tool/impl/FastTool.java)
- [TLAPS official repository and releases](https://github.com/tlaplus/tlapm)
- [TLAPS proof tutorial](https://proofs.tlapl.us/doc/web/content/Documentation/Tutorial/The_example.html)
- [GraphWalker official documentation](https://graphwalker.github.io/)
- [Apalache getting started](https://apalache-mc.org/docs/apalache/index.html) and [supported-language limitations](https://apalache-mc.org/docs/apalache/known-issues.html)

Executable commands, protocol details, isolation configuration and reproductions are in [conformance/README.md](../conformance/README.md). Actual observations are recorded in [VALIDATION.md](../VALIDATION.md); generated evidence stays under `artifacts/conformance/`.
