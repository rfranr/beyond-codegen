#!/usr/bin/env python3
"""Scoped source proofs, runtime checks and FsCheck properties; not ticket refinement."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/polyglot/extra'
SRC = ROOT / 'conformance/polyglot'


def run(name, args, cwd, *, env=None, code=0, markers=()):
    start = time.monotonic()
    result = subprocess.run([str(x) for x in args], cwd=cwd, env=env, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
    (ART / f'{name}.log').write_text(result.stdout)
    if result.returncode != code or any(marker not in result.stdout for marker in markers):
        raise RuntimeError(f'{name}: unexpected exit/diagnostic ({result.returncode}): {result.stdout}')
    return {'exit': result.returncode, 'seconds': round(time.monotonic() - start, 3), 'log': f'{name}.log'}


def fresh(name):
    path = ART / name
    if path.exists():
        shutil.rmtree(path)
    path.mkdir(parents=True)
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-tools', action='store_true', help='fail if either optional prover is absent')
    args = parser.parse_args()
    ART.mkdir(parents=True, exist_ok=True)
    results = {}
    kani = ROOT / '.tools/kani-installer/bin/kani'
    if kani.exists():
        env = {**os.environ, 'KANI_HOME': str(ROOT / '.tools/kani')}
        run('kani-version', [kani, '--version'], ART, env=env, markers=['0.69.0'])
        for variant in ['good', 'bad']:
            work = fresh('kani-' + variant)
            shutil.copy2(SRC / 'rust/admission_proof.rs', work)
            source = (SRC / 'rust/admission.rs').read_text()
            if variant == 'bad':
                assert source.count('Some(free - quantity)') == 1
                source = source.replace('Some(free - quantity)', 'Some(free - quantity + 1)')
            (work / 'admission.rs').write_text(source)
            results['kani-' + variant] = run('kani-' + variant, [kani, 'admission_proof.rs'], work, env=env,
                code=0 if variant == 'good' else 1,
                markers=['VERIFICATION:- SUCCESSFUL', '0 of 13 failed', 'CBMC 6.11.0'] if variant == 'good' else ['VERIFICATION:- FAILED', 'assertion failed: next == free - quantity'])
    else:
        results['kani'] = {'status': 'unavailable; run scripts/setup-polyglot-tools.py'}
    jml = ROOT / '.tools/openjml/openjml'
    if jml.exists():
        run('jml-version', [jml, '--version'], ART, markers=['21.0.30'])
        for variant in ['good', 'bad']:
            work = fresh('jml-' + variant)
            source = (SRC / 'java/Admission.java').read_text()
            if variant == 'bad':
                original = 'return quantity <= free ? free - quantity : -1;'
                assert source.count(original) == 1
                source = source.replace(original, 'return quantity <= free ? free - quantity + 1 : -1;')
            (work / 'Admission.java').write_text(source)
            results['jml-' + variant] = run('jml-' + variant, [jml, '--esc', '--progress', 'Admission.java'], work,
                code=0 if variant == 'good' else 6,
                markers=['Valid:        2', 'Invalid:      0', 'Error:        0', 'z3-5.1.0'] if variant == 'good' else ['Postcondition', 'Invalid:      1', 'Error:        0'])
            shutil.copy2(SRC / 'java/RuntimeCheck.java', work)
            run('rac-build-' + variant, [jml, '--rac', '-d', work, 'Admission.java', 'RuntimeCheck.java'], work)
            invocation = [ROOT / '.tools/openjml/openjml-java', '-Dorg.jmlspecs.openjml.rac=exception', '-cp', work, 'RuntimeCheck']
            if variant == 'bad':
                invocation.append('--expect-rejection')
            results['rac-' + variant] = run('rac-' + variant, invocation, work,
                markers=['PASS JML runtime contract' if variant == 'good' else 'REJECTED JML runtime postcondition mutant'])
    else:
        results['jml'] = {'status': 'unavailable; run scripts/setup-polyglot-tools.py'}
    work = fresh('fsharp-properties')
    for name in ['Domain.fs', 'Properties.fs', 'Properties.fsproj', 'packages.Properties.lock.json']:
        shutil.copy2(SRC / 'fsharp' / name, work)
    run('fscheck-restore', ['dotnet', 'restore', 'Properties.fsproj', '--locked-mode'], work)
    results['fscheck'] = run('fscheck', ['dotnet', 'run', '--project', 'Properties.fsproj', '-c', 'Release', '--no-restore'], work,
        markers=['receipt replay is stable-Ok, passed 300 tests.', 'positive quantity round trip-Ok, passed 300 tests.',
                 'Receipt-loss negative control: Failed', 'PASS FsCheck: two properties x 300 cases'])
    results['sourceHashes'] = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                               for p in SRC.rglob('*') if p.is_file()}
    results['versions'] = {'kani': '0.69.0 / CBMC 6.11.0' if 'kani-good' in results else None,
                           'openjml': '21.0.30 / Z3 5.1.0' if 'jml-good' in results else None,
                           'fscheck': '3.3.2'}
    results['scope'] = 'Kani: all u32 pairs, quantity > 0, loop-free linked helper. OpenJML: nonnegative int free/positive int quantity linked helper. RAC: one executed pair. FsCheck: generated metamorphic tests, no proof. No complete implementation refinement proof.'
    (ART / 'results.json').write_text(json.dumps(results, indent=2) + '\n')
    if args.require_tools and ('kani' in results or 'jml' in results):
        raise RuntimeError('Required proof tools unavailable; limitation recorded in results.json')
    print('PASS scoped supplementary verification; results in artifacts/polyglot/extra/results.json')


if __name__ == '__main__':
    main()
