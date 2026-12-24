"""Run one untrusted candidate with no specification/verifier/host checkout mounts."""
import os
from pathlib import Path
import selectors
import subprocess
import time
import uuid

IMAGE = 'node:24-bookworm-slim@sha256:55fb5f5a527ea2c5c4a95f963e48ef90aa38c7b346054fdc8ee9957a2b55d205'


def run_candidate(bundle: Path, inputs: Path, output: Path, timeout=120, byte_limit=128 * 1024 * 1024,
                  *, image=IMAGE, argv=None):
    """Only the payload is mounted. Runtime/argv are trusted harness configuration.

    Legacy bundles retain /candidate.mjs; polyglot payload directories use /candidate.
    No candidate-supplied entrypoint, host runtime or additional mounts are used.
    """
    target = '/candidate' if bundle.is_dir() else '/candidate.mjs'
    argv = argv if argv is not None else ['node', '/candidate.mjs']
    name = 'conformance-' + uuid.uuid4().hex
    command = ['docker', 'run', '--rm', '-i', '--name', name, '--network', 'none',
               '--read-only', '--user', '65534:65534', '--cap-drop', 'ALL',
               '--security-opt', 'no-new-privileges', '--pids-limit', '32',
               '--memory', '256m', '--cpus', '1', '--log-driver', 'none',
               '--tmpfs', '/tmp:rw,noexec,nosuid,size=8m',
               '--mount', f'type=bind,source={bundle.resolve()},target={target},readonly',
               '--entrypoint', argv[0], image, *argv[1:]]
    output.parent.mkdir(parents=True, exist_ok=True)
    process = None
    try:
        with inputs.open('rb') as source, output.open('wb') as sink:
            process = subprocess.Popen(command, stdin=source, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
            os.set_blocking(process.stdout.fileno(), False)
            total, deadline = 0, time.monotonic() + timeout
            with selectors.DefaultSelector() as selector:
                selector.register(process.stdout, selectors.EVENT_READ)
                eof = False
                while not eof:
                    if time.monotonic() > deadline:
                        raise RuntimeError('Candidate exceeded wall-clock budget')
                    for key, _ in selector.select(0.1):
                        chunk = os.read(key.fileobj.fileno(), 65536)
                        if not chunk:
                            eof = True
                            break
                        total += len(chunk)
                        if total > byte_limit:
                            raise RuntimeError('Candidate exceeded output budget')
                        sink.write(chunk)
            code = process.wait(timeout=max(0.1, deadline - time.monotonic()))
            if code != 0:
                raise RuntimeError(f'Candidate/container failed with exit {code}; see {output}')
    finally:
        if process and process.poll() is None:
            process.kill()
            process.wait()
        if process and process.stdout:
            process.stdout.close()
        # Killing the client is not sufficient to stop a container.
        subprocess.run(['docker', 'rm', '-f', name], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
