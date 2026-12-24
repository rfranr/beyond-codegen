#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p artifacts/otp
# Pinned official Erlang image. No network or ports inside the test container.
image='erlang:27-alpine@sha256:3a90f724a62532963b322d43ea0f3189e33c0279b783ee80566fe1e07892abe6'
docker run --rm --network none --user "$(id -u):$(id -g)" \
  -v "$PWD/examples/otp:/src:ro" -v "$PWD/artifacts/otp:/out" -w /out \
  "$image" sh -ec 'erlc -Werror -o /out /src/*.erl; erl -noshell -pa /out -eval "otp_check:run(), halt(0)."' \
  | tee artifacts/otp.log
grep -q 'PASS OTP permanent restart' artifacts/otp.log
grep -q 'PASS OTP temporary-child defect detected' artifacts/otp.log
