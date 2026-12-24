#!/usr/bin/env python3
"""Build trusted repository candidates; all generated files stay in artifacts/polyglot."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'artifacts/polyglot'
SRC = ROOT / 'conformance/polyglot'
IMAGES = {
    'rust': 'node:24-bookworm-slim@sha256:55fb5f5a527ea2c5c4a95f963e48ef90aa38c7b346054fdc8ee9957a2b55d205',
    'java': 'eclipse-temurin@sha256:c49679030e6d840bd2ec87f6f0fe4bef44f788db4b80128c2b09f71563aa1a7f',
    'fsharp': 'mcr.microsoft.com/dotnet/runtime@sha256:21b0f8ba67bef2f121781d17a8e21956aeaa2d8da8e4b5db0da1ea8f91e2b6a1',
}


def run(name, args):
    start = time.monotonic()
    result = subprocess.run([str(x) for x in args], cwd=ROOT, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300)
    (ART / f'{name}.log').write_text(result.stdout)
    if result.returncode:
        raise RuntimeError(f'{name} failed: {result.stdout}')
    return round(time.monotonic() - start, 3)


def main():
    ART.mkdir(parents=True, exist_ok=True)
    for language, image in IMAGES.items():
        run('pull-' + language, ['docker', 'pull', image])
    times = {}
    rust = ART / 'rust'
    rust.mkdir(exist_ok=True)
    times['rust'] = run('build-rust', ['cargo', 'build', '--locked', '--release', '--manifest-path', SRC / 'rust/Cargo.toml', '--target-dir', ART / 'cargo'])
    shutil.copy2(ART / 'cargo/release/ticket-candidate', rust)
    java = ART / 'java'
    java.mkdir(exist_ok=True)
    jar = java / 'gson.jar'
    if not jar.exists():
        urllib.request.urlretrieve('https://repo.maven.apache.org/maven2/com/google/code/gson/gson/2.13.2/gson-2.13.2.jar', jar)
    if hashlib.sha256(jar.read_bytes()).hexdigest() != 'dd0ce1b55a3ed2080cb70f9c655850cda86c206862310009dcb5e5c95265a5e0':
        raise RuntimeError('Gson checksum mismatch')
    times['java'] = run('build-java', ['javac', '--release', '21', '-Xlint:all', '-Werror', '-cp', jar, '-d', java, SRC / 'java/TicketCandidate.java', SRC / 'java/Admission.java'])
    project = ART / 'fsharp-project'
    project.mkdir(exist_ok=True)
    for path in (SRC / 'fsharp').iterdir():
        if path.is_file():
            shutil.copy2(path, project)
    times['fsharp'] = run('build-fsharp', ['dotnet', 'publish', project / 'TicketCandidate.fsproj', '-c', 'Release', '-o', ART / 'fsharp', '--nologo'])
    versions = {}
    for name, args in {'rust': ['rustc', '--version'], 'java': ['java', '-version'], 'fsharp': ['dotnet', '--version']}.items():
        versions[name] = subprocess.run(args, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, check=True).stdout.strip()
    (ART / 'build-results.json').write_text(json.dumps({'buildSeconds': times, 'versions': versions, 'images': IMAGES}, indent=2) + '\n')
    print('PASS polyglot builds', times)


if __name__ == '__main__':
    main()
