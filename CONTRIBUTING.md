# Contributing

Keep the reservation application small. Add a human-readable rule before changing behavior, and test the rule independently where possible.

1. Install prerequisites from [README.md](README.md), then run `npm ci`.
2. Modify authored sources under `src/`, `examples/`, `test/`, `tutorial/` or `scripts/`. Never edit or commit `.tools/`, compiler output or `artifacts/`.
3. Run `npm run verify` and `npm audit`. Keep known-defect checks: a nonzero parser/tool failure is not a valid detected semantic defect.
4. Update lesson explanations, [comparison claims](docs/comparison.md) and [validation evidence](VALIDATION.md) when guarantees or bounds change.
5. Commit the authored changes, then run `python3 scripts/check-hygiene.py --clean`. Push only normal commits; do not rewrite shared history.

The HTML is built from `tutorial/template.html`, `tutorial/content.mjs`, actual source files, and browser TypeScript into `artifacts/tutorial.html`. It must remain self-contained and work with the network disabled. The browser test checks those properties and core interactions. Add tests for changed interactions rather than relying only on HTML string checks.

For interchangeable candidates, never import implementation business logic into the verifier or let candidate mounts include the specification/verifier. Extend the external specification first; expected results must come from its evaluation, not a second handwritten business oracle. Keep the delayed mutant and policy-only change test: they make the remaining gap and authority visible. New proof claims must identify their exact subject and semantics bridge; a handwritten concrete model is not a verified extraction of a real program.

Claims must distinguish finite testing, exhaustive bounded histories, bounded model refinement, and discharged unbounded formal refinement obligations. Document ownership, filesystem and maintenance assumptions instead of hiding them behind broad promises.
