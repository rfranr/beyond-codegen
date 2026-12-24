#!/usr/bin/env python3
"""Fail closed: unavailable tools, syntax errors, and missed mutants are failures."""
import json
import os
import pathlib
import shutil
import subprocess

root = pathlib.Path(__file__).resolve().parents[1]
os.chdir(root)
art = root / 'artifacts'
art.mkdir(exist_ok=True)
tools = root / '.tools'
spark = tools / 'gnatprove-x86_64-linux-16.2.0-1'
env = dict(os.environ)
env['PATH'] = str(spark / 'libexec/spark/bin') + os.pathsep + env['PATH']
results = []

def run(name, args, expected=0, contains=None):
    completed = subprocess.run([str(x) for x in args], text=True, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, env=env, timeout=180)
    (art / f'{name}.log').write_text(completed.stdout)
    if completed.returncode != expected or (contains and contains not in completed.stdout):
        print(completed.stdout)
        raise SystemExit(f'{name}: unexpected result {completed.returncode}; see artifacts/{name}.log')
    results.append({'name': name, 'exit': completed.returncode, 'expected': expected})
    print(f'PASS {name} (exit {completed.returncode}, expected {expected})')
    return completed.stdout

for variant, code, message in [('good', 0, 'No error has been found'), ('bad', 12, 'Invariant NoOversell is violated')]:
    run(f'tlc-{variant}', ['java', '-XX:+UseParallelGC', '-cp', tools / 'tla2tools.jar', 'tlc2.TLC',
        '-workers', '1', '-noGenerateSpecTE', '-config', f'examples/tla/{variant}.cfg',
        '-metadir', art / f'tlc-{variant}', 'examples/tla/Tickets.tla'], code, message)
run('alloy', ['java', '-jar', tools / 'alloy.jar', 'exec', '-q', '-f', '-c', '*', '-t', 'json',
              '-o', art / 'alloy', 'examples/alloy/tickets.als'])
commands = json.loads((art / 'alloy/receipt.json').read_text())['commands']
assert commands['Good'].get('solution'), 'Good predicate has no positive witness'
assert not commands['GoodCapacity'].get('solution'), 'Unexpected good-model counterexample'
assert commands['BrokenCapacity'].get('solution'), 'Alloy missed missing exclusivity constraint'
print('PASS Alloy witness + bounded no-counterexample + mutant counterexample')
dafny = tools / 'dafny/dafny'
good_dafny = art / 'Admission.dfy'
shutil.copy(root / 'examples/dafny/Admission.dfy', good_dafny)
run('dafny-good', [dafny, 'run', good_dafny], contains='2 verified, 0 errors')
bad = art / 'AdmissionBad.dfy'
bad.write_text((root / 'examples/dafny/Admission.dfy').read_text().replace('next := used + quantity;', 'next := used + quantity + 1;'))
run('dafny-bad', [dafny, 'verify', bad], 4, 'postcondition')
gnatprove = spark / 'bin/gnatprove'
def spark_workspace(name):
    directory = art / name
    if directory.exists(): shutil.rmtree(directory)
    directory.mkdir()
    for path in (root / 'examples/spark').iterdir():
        if path.suffix in {'.adb', '.ads', '.gpr'}:
            shutil.copy(path, directory / path.name)
    return directory

good_spark = spark_workspace('spark-good')
run('spark-good', [gnatprove, '-P', good_spark / 'admission.gpr', '-u', 'admission.adb', '--level=1', '--report=all'], contains='all checks proved')
run('spark-build', [spark / 'libexec/spark/bin/gprbuild', '-P', good_spark / 'admission.gpr'])
run('spark-execute', [good_spark / 'obj/main'], contains='SPARK admission examples passed')
bad_spark = spark_workspace('spark-bad')
body = bad_spark / 'admission.adb'
body.write_text(body.read_text().replace('Used := Used + Quantity;', 'Used := Used + Quantity + 1;'))
run('spark-bad', [gnatprove, '-P', bad_spark / 'admission.gpr', '-u', 'admission.adb', '--level=1', '--report=all', '--checks-as-errors=on'], 1, 'postcondition might fail')
(art / 'formal-results.json').write_text(json.dumps(results, indent=2) + '\n')
print('All formal checks and expected defect detections passed.')
