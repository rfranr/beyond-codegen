#!/usr/bin/env python3
"""Demonstrate independent conformance; --candidate verifies any compatible bundle."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'conformance'))
from checker import Oracle, Mismatch, canonical
from generate import bounded, sampled, transition_cover
from sandbox import run_candidate

ART = ROOT / 'artifacts/conformance'
SPEC = ROOT / 'conformance/spec'


def run_tool(name, arguments):
    result = subprocess.run([str(x) for x in arguments], cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
    (ART / (name + '.log')).write_text(result.stdout)
    if result.returncode:
        raise RuntimeError(f'{name} failed: {result.stdout}')
    return result.stdout


def export_spec():
    classes = ART / 'classes'
    classes.mkdir(parents=True, exist_ok=True)
    jar = ROOT / '.tools/tla2tools.jar'
    run_tool('compile-exporter', ['javac', '-cp', jar, '-d', classes, ROOT / 'conformance/ExportGraph.java'])
    run_tool('export', ['java', '-Xmx1g', '-cp', f'{classes}:{jar}', 'ExportGraph', SPEC / 'TicketBehavior', SPEC / 'finite', ART / 'graph.json'])
    # Independent standard TLC traversal cross-checks the adapter's reachable state count.
    output = run_tool('tlc-behavior', ['java', '-Xmx1g', '-XX:+UseParallelGC', '-cp', jar, 'tlc2.TLC',
        '-workers', '1', '-noGenerateSpecTE', '-config', SPEC / 'finite.cfg', '-metadir', ART / 'tlc', SPEC / 'TicketBehavior.tla'])
    graph = json.loads((ART / 'graph.json').read_text())
    distinct = re.search(r'(\d+) distinct states found', output)
    if not distinct or int(distinct.group(1)) != len(graph['nodes']) or 'No error has been found' not in output:
        raise RuntimeError('TLC/exporter state counts or invariant outcomes disagree')
    return graph


def protected_files():
    paths = [p for p in (ROOT / 'conformance').rglob('*') if p.is_file() and 'candidates' not in p.parts and '__pycache__' not in p.parts]
    paths += [ROOT / 'scripts/verify-conformance.py']
    return {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


def write_requests(path, graph, commands):
    with path.open('w') as stream:
        for trace in commands:
            stream.write(canonical({'configuration': graph['configuration'], 'commands': trace}) + '\n')


def check_campaign(oracle, bundle, campaign, inputs, *, name=None, runtime=None, directory=ART):
    name = name or bundle.stem
    output = directory / f'{name}-{campaign}.ndjson'
    run_candidate(bundle, inputs, output, **(runtime or {}))
    count, covered, failure = 0, set(), None
    with inputs.open() as requests, output.open() as responses:
        from itertools import zip_longest
        for index, (request, response) in enumerate(zip_longest(requests, responses)):
            if request is None or response is None:
                raise Mismatch('Candidate request/response line counts differ')
            commands = json.loads(request)['commands']
            observed = json.loads(response)
            count += 1
            try:
                covered.update(oracle.check(commands, observed))
            except Mismatch as error:
                if failure is None:
                    failure = {'case': index, 'commands': commands, 'observed': observed, 'diagnostic': str(error)}
    result = {'candidate': name, 'campaign': campaign, 'traces': count, 'coveredEdges': len(covered), 'conforms': failure is None}
    if failure:
        (directory / f'{name}-{campaign}-failure.json').write_text(json.dumps(failure, indent=2) + '\n')
    print(('CONFORMS' if failure is None else 'REJECTED'), result, flush=True)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--candidate', action='append', type=Path, help='one read-only compiled .mjs bundle; repeat for N candidates; any mismatch exits nonzero')
    args = parser.parse_args()
    ART.mkdir(parents=True, exist_ok=True)
    before = protected_files()
    graph = export_spec()
    oracle = Oracle(graph)
    campaigns = {'bounded-depth-3': bounded(graph), 'sampled-seed-20261224': sampled(graph), 'transition-cover': transition_cover(graph)}
    for name, traces in campaigns.items():
        write_requests(ART / f'{name}-requests.ndjson', graph, traces)
    probe = ART / 'sandbox-probe.json'
    empty = ART / 'empty-input'
    empty.write_text('')
    run_candidate(ROOT / 'conformance/candidates/sandbox-probe.mjs', empty, probe)
    if set(json.loads(probe.read_text()).values()) != {'blocked', 'not-exposed'}:
        raise RuntimeError('Sandbox write/read isolation probe failed')
    results = []
    directory = ART / 'candidates'
    candidates = args.candidate or [directory / 'map.mjs', directory / 'events.mjs', directory / 'reference.mjs', directory / 'replay-mutant.mjs', directory / 'delayed-mutant.mjs']
    for bundle in candidates:
        for campaign in campaigns:
            result = check_campaign(oracle, bundle.resolve(), campaign, ART / f'{campaign}-requests.ndjson')
            results.append(result)
            if not args.candidate:
                expected = bundle.stem in {'map', 'events', 'reference'} or (bundle.stem == 'delayed-mutant' and campaign == 'bounded-depth-3')
                if result['conforms'] != expected:
                    raise RuntimeError('Demonstration did not produce its expected positive/negative result')
                if expected and bundle.stem in {'map', 'events', 'reference'} and campaign == 'transition-cover':
                    if result['coveredEdges'] != len(graph['nodes']) * len(graph['commands']):
                        raise RuntimeError('Transition cover missed specification edges')
    if before != protected_files():
        raise RuntimeError('Specification or verifier files changed during candidate execution')
    (ART / 'results.json').write_text(json.dumps({'specStates': len(graph['nodes']), 'inputs': len(graph['commands']), 'sandboxProbe': 'passed', 'campaigns': results}, indent=2) + '\n')
    if args.candidate and any(not r['conforms'] for r in results):
        raise SystemExit(1)
    print('PASS independent conformance demonstration; no universal TypeScript refinement proof claimed')


if __name__ == '__main__':
    main()
