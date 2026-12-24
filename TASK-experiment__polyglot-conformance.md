# Experiment: Language-independent software conformance

Extend the existing beyond-codegen repository with a comparative experiment across programming languages.

## Objective

Evaluate how different programming languages fit a development paradigm where AI generates interchangeable implementations and an independent specification determines their acceptance.

## Implementations

Preserve the existing TypeScript implementation as the baseline.

Create three additional implementations of the same behavioral interface:

- Rust
- F#
- Java

Use idiomatic code, static typing and minimal dependencies.

## Constraints

- Preserve the existing TLA+ specification.
- Reuse the existing conformance checker and wire protocol.
- Do not duplicate business rules in the verifier.
- Adapt the execution harness to support isolated executables from different languages.
- Apply identical specification-derived test campaigns to every implementation.
- Include intentional defects to demonstrate independent rejection.

## Additional verification

Investigate and demonstrate, where feasible:

- Rust: Verus, Creusot or Kani.
- Java: OpenJML.
- F#: type-driven domain modeling and property-based testing.

Clearly distinguish language guarantees, formal proofs, runtime contracts and behavioral conformance testing.

## Comparative report

Compare each language according to:

- Human readability.
- Code size and complexity.
- Expressiveness of the type system.
- Formal verification capabilities.
- Toolchain complexity.
- Verification time.
- Defect detection.
- Practical limitations.

Base conclusions on observed evidence, not subjective language preferences.

Extend the existing offline HTML tutorial with the experiment, architecture diagrams, code comparisons and actual validation results.

## Autonomous execution

Work autonomously until completion. Keep the scope limited to the existing ticket-reservation domain.

Prioritize working implementations and external conformance before additional formal verification experiments.

Use a separate branch named `experiment/polyglot-conformance`.

Maintain PROGRESS.md, commit and push each validated milestone, and exclude all generated artifacts from Git.

Do not rewrite history, force-push, modify the original specification to accommodate candidates, or merge into main.

If a tool cannot be installed or verified, document the limitation and continue with the remaining work.

## Autonomous execution and progress persistence

- Work autonomously without requesting intermediate approval.
- Commit and push every completed and validated milestone.
- Keep `PROGRESS.md` updated with completed work, validation results, pending tasks and next steps.
- Make the project resumable by another agent without access to the original conversation.
- If interrupted by quota exhaustion or resource limits, resume from the last checkpoint when execution becomes available again.
- Do not repeat completed work.
- Preserve repository hygiene and never force-push.
- Do not introduce additional orchestration or supervision infrastructure.
- Continue until all deliverables are completed and validated.
