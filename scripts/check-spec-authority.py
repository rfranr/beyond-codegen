#!/usr/bin/env python3
"""Changing only a specification rule must change the external verdict."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'conformance'))
from checker import Oracle, Mismatch, check_files

art = ROOT / 'artifacts/conformance'
variant = art / 'policy-variant'
if variant.exists(): shutil.rmtree(variant)
variant.mkdir()
for source in (ROOT / 'conformance/spec').iterdir():
    if source.suffix in {'.tla', '.cfg'}: shutil.copy(source, variant / source.name)
source = variant / 'TicketBehavior.tla'
original = source.read_text()
old = 'ELSE IF bookings[c.id].status = "confirmed" THEN "invalid-transition" ELSE "cancelled"'
if original.count(old) != 1: raise RuntimeError('Expected exactly one policy rule to change')
source.write_text(original.replace(old, 'ELSE "cancelled"'))
# No candidate or checker edit. Only this artifact copy of the authority changes.
command = ['java', '-Xmx1g', '-cp', f'{art / "classes"}:{ROOT / ".tools/tla2tools.jar"}',
           'ExportGraph', str(variant / 'TicketBehavior'), str(variant / 'finite'), str(variant / 'graph.json')]
result = subprocess.run(command, cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=180)
(art / 'policy-variant.log').write_text(result.stdout)
if result.returncode: raise RuntimeError(result.stdout)
oracle = Oracle(json.loads((variant / 'graph.json').read_text()))
try:
    with (art / 'transition-cover-requests.ndjson').open() as requests, (art / 'map-transition-cover.ndjson').open() as observed:
        check_files(oracle, requests, observed)
except Mismatch as error:
    (art / 'spec-change-evidence.json').write_text(json.dumps({
        'changed': 'only artifact copy of specification cancellation policy',
        'candidateAndVerifierChanged': False,
        'oldCandidateConformsToNewPolicy': False,
        'diagnostic': str(error)
    }, indent=2) + '\n')
    print('PASS specification-only policy change rejects unchanged candidate traces')
else:
    raise RuntimeError('Verifier did not respond to changed specification policy')
if (ROOT / 'conformance/spec/TicketBehavior.tla').read_text() != original:
    raise RuntimeError('Authored specification was modified')
