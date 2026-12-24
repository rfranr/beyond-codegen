#!/usr/bin/env python3
"""Optional Linux x86_64 proof tools. Requires rustup/cargo; downloads stay in .tools/."""
import hashlib
import os
from pathlib import Path
import subprocess
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / '.tools'


def download(name, url, checksum):
    path = TOOLS / name
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != checksum:
        raise RuntimeError(f'Checksum mismatch: {path}')
    return path


def main():
    TOOLS.mkdir(exist_ok=True)
    archive = download('openjml-21.0.30.zip',
        'https://github.com/OpenJML/OpenJML/releases/download/21.0.30/openjml-ubuntu-24.04-21.0.30.zip',
        'e1abe989d7e14c0d2b50e67fa15199e880fc83b67249e78594541b8e4d271c9a')
    if not (TOOLS / 'openjml/openjml').exists():
        # unzip preserves executable permissions, unlike zipfile.extractall.
        subprocess.run(['unzip', '-q', archive, '-d', TOOLS / 'openjml'], check=True)
    subprocess.run([TOOLS / 'openjml/openjml', '--version'], check=True)
    bundle = download('kani-0.69.0-x86_64-unknown-linux-gnu.tar.gz',
        'https://github.com/model-checking/kani/releases/download/kani-0.69.0/kani-0.69.0-x86_64-unknown-linux-gnu.tar.gz',
        '1e1085ea784c153027bc0160b37fc530efbebad31751158f2a8063684de23e35')
    installer = TOOLS / 'kani-installer/bin/kani'
    if not installer.exists():
        subprocess.run(['cargo', 'install', '--locked', 'kani-verifier', '--version', '0.69.0', '--root', TOOLS / 'kani-installer'], check=True)
    env = {**os.environ, 'KANI_HOME': str(TOOLS / 'kani')}
    if not (TOOLS / 'kani/kani-0.69.0/bin/kani-driver').exists():
        subprocess.run([installer, 'setup', '--use-local-bundle', bundle], env=env, check=True)
    subprocess.run([installer, '--version'], env=env, check=True)
    print('PASS optional Kani/OpenJML installation; run verify:polyglot:extra for actual proofs')


if __name__ == '__main__':
    main()
