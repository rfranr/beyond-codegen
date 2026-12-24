# Contributing

Keep the reservation application small. Add a human-readable rule before changing behavior, and test the rule independently where possible.

1. Install prerequisites from [README.md](README.md), then run `npm ci`.
2. Modify authored sources under `src/`, `examples/`, `test/`, `tutorial/` or `scripts/`. Never edit or commit `.tools/`, compiler output or `artifacts/`.
3. Run `npm run verify` and `npm audit`. Keep known-defect checks: a nonzero parser/tool failure is not a valid detected semantic defect.
4. Update lesson explanations, [comparison claims](docs/comparison.md) and [validation evidence](VALIDATION.md) when guarantees or bounds change.
5. Commit the authored changes, then run `python3 scripts/check-hygiene.py --clean`. Push only normal commits; do not rewrite shared history.

The HTML is built from `tutorial/template.html`, `tutorial/content.mjs`, actual source files, and browser TypeScript into `artifacts/tutorial.html`. It must remain self-contained and work with the network disabled. The browser test checks those properties and core interactions. Add tests for changed interactions rather than relying only on HTML string checks.

Claims must distinguish finite testing, bounded model checking, and discharged formal proof obligations. Document ownership, filesystem and maintenance assumptions instead of hiding them behind broad promises.
