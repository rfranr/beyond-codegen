#!/usr/bin/env python3
"""Regenerate unchanged TLA relation and run identical campaigns in isolated runtimes."""
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import time
sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'conformance'))
spec = importlib.util.spec_from_file_location('conformance_runner', ROOT / 'scripts/verify-conformance.py')
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
ART = ROOT / 'artifacts/polyglot'


def main():
    ART.mkdir(parents=True, exist_ok=True)
    runner.ART.mkdir(parents=True, exist_ok=True)
    before = runner.protected_files()
    start = time.monotonic()
    graph = runner.export_spec()
    export_seconds = time.monotonic() - start
    oracle = runner.Oracle(graph)
    campaigns = {'bounded-depth-3': runner.bounded(graph), 'sampled-seed-20261224': runner.sampled(graph), 'transition-cover': runner.transition_cover(graph)}
    hashes = {}
    for name, traces in campaigns.items():
        path = ART / f'{name}-requests.ndjson'
        runner.write_requests(path, graph, traces)
        hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    build = json.loads((ART / 'build-results.json').read_text())
    images = build['images']
    candidates = [
        ('typescript', ROOT / 'artifacts/conformance/candidates/map.mjs', {}),
        ('rust', ART / 'rust', {'image': images['rust'], 'argv': ['/candidate/ticket-candidate']}),
        ('java', ART / 'java', {'image': images['java'], 'argv': ['java', '-XX:+UseSerialGC', '-Xmx128m', '-cp', '/candidate:/candidate/gson.jar', 'TicketCandidate']}),
        ('fsharp', ART / 'fsharp', {'image': images['fsharp'], 'argv': ['dotnet', '/candidate/TicketCandidate.dll']}),
    ]
    probes = []
    empty = ART / 'empty-input'
    empty.write_text('')
    for name, payload, runtime in candidates[1:]:
        # Trusted probe, same image/payload/resource policy as the real candidate.
        script = ('test ! -e /var/run/docker.sock && test ! -e /conformance && '
                  'test ! -e /spec && test ! -e /checker.py && '
                  '! (echo forbidden > /candidate/.write-probe) 2>/dev/null && '
                  '! (echo forbidden > /root-write-probe) 2>/dev/null && '
                  'printf "blocked-and-not-exposed\\n"')
        output = ART / f'{name}-sandbox-probe.txt'
        runner.run_candidate(payload, empty, output, image=runtime['image'], argv=['/bin/sh', '-c', script])
        if output.read_text() != 'blocked-and-not-exposed\n':
            raise RuntimeError(f'{name} sandbox probe failed')
        probes.append(name)
    # Same confirmed-cancellation defect in each new language; never special-cased in checker.
    candidates += [(name + '-mutant', path, {**runtime, 'argv': runtime['argv'] + ['--mutant']}) for name, path, runtime in candidates[1:]]
    results = []
    for name, payload, runtime in candidates:
        for campaign in campaigns:
            start = time.monotonic()
            result = runner.check_campaign(oracle, payload, campaign, ART / f'{campaign}-requests.ndjson', name=name, runtime=runtime, directory=ART)
            result['seconds'] = round(time.monotonic() - start, 3)
            result['requestSha256'] = hashes[campaign]
            results.append(result)
            expected = not name.endswith('-mutant')
            if result['conforms'] != expected:
                raise RuntimeError(f'Unexpected conformance verdict: {name}/{campaign}')
            if expected and campaign == 'transition-cover' and result['coveredEdges'] != len(graph['nodes']) * len(graph['commands']):
                raise RuntimeError('Incomplete edge cover')
    if before != runner.protected_files():
        raise RuntimeError('Authority changed during execution')
    source_files = [p for p in (ROOT / 'conformance/polyglot').rglob('*') if p.is_file()]
    source_files += [ROOT / path for path in ['conformance/candidates/map.ts', 'conformance/candidates/main-map.ts',
                                              'conformance/candidates/runner.ts', 'conformance/interface.ts']]
    source_hashes = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in source_files}
    groups = {
        'typescript': ['conformance/candidates/map.ts', 'conformance/candidates/main-map.ts', 'conformance/candidates/runner.ts', 'conformance/interface.ts'],
        'rust': ['conformance/polyglot/rust/main.rs', 'conformance/polyglot/rust/admission.rs'],
        'java': ['conformance/polyglot/java/TicketCandidate.java', 'conformance/polyglot/java/Admission.java'],
        'fsharp': ['conformance/polyglot/fsharp/Domain.fs', 'conformance/polyglot/fsharp/Program.fs'],
    }
    metrics = {name: {'files': paths, 'physicalLines': sum(len((ROOT / p).read_text().splitlines()) for p in paths),
                      'sourceBytes': sum((ROOT / p).stat().st_size for p in paths)} for name, paths in groups.items()}
    spec_hashes = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                   for p in runner.SPEC.iterdir() if p.is_file()}
    (ART / 'results.json').write_text(json.dumps({
        'specStates': len(graph['nodes']), 'inputs': len(graph['commands']),
        'exportSeconds': round(export_seconds, 3), 'build': build, 'sandboxProbes': probes,
        'sourceHashes': source_hashes, 'specHashes': spec_hashes, 'campaigns': results, 'sourceMetrics': metrics,
        'timingScope': 'One warm local run; wall time includes container startup, I/O and checker; not a benchmark.'
    }, indent=2) + '\n')
    print('PASS identical specification-derived campaigns: four positive implementations, three rejected mutants')


if __name__ == '__main__':
    main()
