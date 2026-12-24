import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
await mkdir('artifacts/conformance/candidates', { recursive: true });
for (const name of ['map', 'events', 'reference', 'replay-mutant', 'delayed-mutant']) {
  await build({ entryPoints: [`conformance/candidates/main-${name}.ts`],
    bundle: true, platform: 'node', format: 'esm', target: 'node24',
    outfile: `artifacts/conformance/candidates/${name}.mjs` });
}
console.log('Built five isolated candidate bundles (no verifier or specification dependencies).');
