#!/usr/bin/env python3
"""Bounded full-model refinement and unbounded kernel theorem: distinct evidence."""
import json
import os
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/conformance'
SPEC = ROOT / 'conformance/spec'
ART.mkdir(parents=True, exist_ok=True)
results = []
env = dict(os.environ)
env['PATH'] = str(ROOT / '.tools/tlaps/lib/tlaps/bin') + os.pathsep + env['PATH']


def run(name, args, expected=0, contains=None, cwd=ROOT):
    result = subprocess.run([str(x) for x in args], cwd=cwd, env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
    (ART / f'{name}.log').write_text(result.stdout)
    if result.returncode != expected or (contains and contains not in result.stdout):
        raise RuntimeError(f'{name}: unexpected exit/diagnostic: {result.returncode}\n{result.stdout}')
    results.append({'name': name, 'exit': result.returncode, 'expected': expected})
    print(f'PASS {name} (exit {expected})')
    return result.stdout


jar = ROOT / '.tools/tla2tools.jar'
base = ['java', '-Xmx1g', '-XX:+UseParallelGC', '-cp', jar, 'tlc2.TLC', '-workers', '1', '-noGenerateSpecTE']
run('refinement-good', base + ['-config', SPEC / 'refinement.cfg', '-metadir', ART / 'refinement-good', SPEC / 'ConcreteRefinement.tla'], contains='No error has been found')
bad_config = ART / 'refinement-bad.cfg'
# Omit the output invariant in the negative run so the actual next-state refinement
# violation is observed, not just an earlier mismatch in a possible reply.
bad_config.write_text((SPEC / 'refinement.cfg').read_text().replace('Broken = FALSE', 'Broken = TRUE').replace(' OutputsRefine', ''))
run('refinement-bad', base + ['-config', bad_config, '-metadir', ART / 'refinement-bad', SPEC / 'ConcreteRefinement.tla'], 13, 'Error: Action property')

for variant in ['good', 'bad']:
    directory = ART / f'proof-{variant}'
    if directory.exists(): shutil.rmtree(directory)
    directory.mkdir()
    shutil.copy(SPEC / 'Admission.tla', directory / 'Admission.tla')
    proof = (ROOT / 'conformance/proof/RemainingRefinement.tla').read_text()
    if variant == 'bad': proof = proof.replace('THEN free - q ELSE free', 'THEN free - q - 1 ELSE free')
    (directory / 'RemainingRefinement.tla').write_text(proof)
    run(f'tlaps-{variant}', [ROOT / '.tools/tlaps/bin/tlapm', '--nofp', '--threads', '1', 'RemainingRefinement.tla'],
        0 if variant == 'good' else 3,
        'All 31 obligations proved' if variant == 'good' else '2/31 obligations failed', cwd=directory)
(ART / 'refinement-results.json').write_text(json.dumps(results, indent=2) + '\n')
print('PASS bounded model-refinement checks + unbounded admission-kernel refinement proof; neither proves the TypeScript binaries')
