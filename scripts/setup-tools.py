#!/usr/bin/env python3
"""Install pinned official tool releases, Linux x86_64 only. No root required."""
import argparse
import hashlib
import pathlib
import platform
import subprocess
import tarfile
import shutil
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--refinement-only', action='store_true', help='install only TLAPS for an existing base-tool installation')
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parents[1]
tools = root / '.tools'
tools.mkdir(exist_ok=True)
if platform.system() != 'Linux' or platform.machine() != 'x86_64':
    raise SystemExit('This installer supports Linux x86_64. Use a Linux x86_64 VM for the full lab.')
assets = [
    ('https://github.com/tlaplus/tlaplus/releases/download/v1.8.0/tla2tools.jar', 'tla2tools.jar', '146093074e502bcb04763af8c32bb70d29f7ce7bc1a0f1107b139725385dcf89'),
    ('https://github.com/AlloyTools/org.alloytools.alloy/releases/download/v6.2.0/org.alloytools.alloy.dist.jar', 'alloy.jar', '6b8c1cb5bc93bedfc7c61435c4e1ab6e688a242dc702a394628d9a9801edb78d'),
    ('https://github.com/dafny-lang/dafny/releases/download/v4.11.0/dafny-4.11.0-x64-ubuntu-22.04.zip', 'dafny.zip', 'a46a9ff7cdd720f7955854c78e95df13f4cfe6b80691b05f8654fe19e8267179'),
    ('https://github.com/alire-project/GNAT-FSF-builds/releases/download/gnatprove-16.2.0-1/gnatprove-x86_64-linux-16.2.0-1.tar.gz', 'spark.tar.gz', 'dd9f64eb8c42cbac6344564e9197c2d4b4a7180db5aecbe7313c8a68f2099597'),
    ('https://github.com/tlaplus/tlapm/releases/download/202210041448/tlaps-1.5.0-x86_64-linux-gnu-inst.bin', 'tlaps-inst.bin', 'ebb7a3f271bdb564f74cb0a2767ef7b9ff7045621a9be7c50d363a03c2e6f08a'),
]
def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()

for url, name, expected in assets:
    if args.refinement_only and name != 'tlaps-inst.bin':
        continue
    path = tools / name
    print('Checking', name, flush=True)
    if not path.exists() or digest(path) != expected:
        download = tools / (name + '.download')
        subprocess.run(['curl', '-fL', '--retry', '3', '-o', str(download), url], check=True)
        if digest(download) != expected:
            download.unlink()
            raise SystemExit(f'Checksum mismatch: {name}')
        download.replace(path)
    if name.endswith(('.zip', '.tar.gz')):
        # Fresh extraction also makes reruns safe with read-only compiler library files.
        directory = 'dafny' if name.endswith('.zip') else 'gnatprove-x86_64-linux-16.2.0-1'
        with tempfile.TemporaryDirectory(dir=tools) as staging:
            if name.endswith('.zip'):
                # unzip preserves the executable permission bits used by Dafny/Z3.
                subprocess.run(['unzip', '-qo', str(path), '-d', staging], check=True)
            else:
                with tarfile.open(path) as archive:
                    archive.extractall(staging, filter='data')
            target = tools / directory
            if target.exists(): shutil.rmtree(target)
            shutil.move(str(pathlib.Path(staging) / directory), target)
        path.unlink()
    elif name == 'tlaps-inst.bin':
        path.chmod(0o755)
        target = tools / 'tlaps'
        if target.exists(): shutil.rmtree(target)
        subprocess.run([str(path), '-d', str(target)], check=True)
print('Tools installed. Run npm run verify:formal and npm run verify:refinement')
