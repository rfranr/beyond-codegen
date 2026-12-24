# Project: Beyond Code Generation

Create a self-contained, hands-on tutorial exploring how existing software engineering tools can provide the guarantees proposed by UltraLang, without introducing a new general-purpose programming language.

The guiding principle is: **AI writes the code. Humans define the rules.**

## Reference application

Build a minimal ticket reservation system using TypeScript.

The system must address:

- Limited ticket availability.
- Concurrent reservations.
- Duplicate requests.
- State transitions.
- Partial failures.
- Data persistence and recovery.

Keep the application deliberately small. The focus is verification, not application development.

## Tutorial modules

| Concern | Technologies and techniques |
|---|---|
| Formal specification | TLA+, Alloy |
| Program verification | Dafny, SPARK |
| Business invariants | Design by Contract |
| Automated test generation | Property-based testing with fast-check |
| Execution tracing | OpenTelemetry |
| Failure recovery | Erlang/OTP supervision patterns |
| Failure reproduction | Deterministic simulation |
| Safe evolution | State migration verification and rollback |

For each module:

1. Explain the problem the technique addresses.
2. Introduce a concrete failure scenario in the reference application.
3. Demonstrate the technique with a minimal executable example.
4. Introduce an intentional defect and demonstrate whether it is detected.
5. Explain what the technique guarantees and what it cannot guarantee.
6. Compare it with the techniques covered in previous modules.

Use small standalone examples in other languages when required by the specific tool. Do not rewrite the entire application for every module.

## Deliverables

- A complete, runnable Git repository.
- The TypeScript reference application.
- Executable examples for every module.
- Automated tests and verification scripts.
- A self-contained, interactive HTML tutorial containing explanations, diagrams, code examples and practical exercises.
- A README with prerequisites and execution instructions.
- A comparison matrix showing the guarantees, limitations and practical costs of each approach.

## Execution rules

- Prioritize simplicity and reproducibility.
- Use official, current documentation.
- Clearly distinguish testing, model checking and formal proofs.
- Do not claim guarantees that have not been verified.
- Avoid unnecessary frameworks and infrastructure.
- Execute and validate every example.
- Document any assumptions, limitations or unavailable tools.
- Do not leave TODOs or pseudocode.

Complete the entire repository autonomously in one pass, without requesting intermediate approval.
