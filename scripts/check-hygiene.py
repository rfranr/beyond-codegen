#!/usr/bin/env python3
"""Audit tracked files; optionally require a clean working tree after verification."""
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parents[1]

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root).decode()

paths = git('ls-files', '-z').split('\0')
problems = []
for name in filter(None, paths):
    path = pathlib.PurePosixPath(name)
    if any(part in {'obj', 'bin', 'target', 'node_modules', '.tools', '__pycache__', 'gnatprove'} for part in path.parts):
        problems.append(f'generated directory tracked: {name}')
    if path.parts[0] == 'artifacts' and name != 'artifacts/.gitkeep':
        problems.append(f'generated artifact tracked: {name}')
    if path.suffix.lower() in {'.dll', '.exe', '.pdb', '.o', '.ali', '.beam', '.class', '.jar', '.cache', '.pyc'}:
        problems.append(f'compiler output tracked: {name}')
    if name.startswith('examples/dafny/') and path.suffix != '.dfy':
        problems.append(f'non-source Dafny output tracked: {name}')
    file = root / name
    if file.exists() and b'\0' in file.read_bytes():
        problems.append(f'binary tracked: {name}')
ignored = git('ls-files', '-ci', '--exclude-standard')
if ignored: problems.append('tracked files match ignore rules:\n' + ignored)
if '--clean' in sys.argv:
    status = git('status', '--porcelain', '--untracked-files=all')
    if status: problems.append('verification changed working tree:\n' + status)
if problems: raise SystemExit('\n'.join(problems))
print('PASS repository hygiene' + (' and clean working tree' if '--clean' in sys.argv else ''))
