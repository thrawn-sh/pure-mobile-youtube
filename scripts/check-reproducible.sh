#!/usr/bin/env bash
# Builds the .xpi twice from scratch and compares the checksums. The second
# build runs with a different umask, time zone and fresh file times, none of
# which may change the result.
set -euo pipefail

cd "$(dirname "$0")/.."

build() {
  rm -rf dist artifacts
  npm run --silent build >/dev/null
  npm run --silent package >/dev/null
  sha256sum artifacts/*.xpi | cut -d ' ' -f 1
}

first="$(build)"
second="$(umask 077 && sleep 2 && TZ=Pacific/Auckland build)"
echo "first build:  $first"
echo "second build: $second"
if [ "$first" != "$second" ]; then
  echo "the builds differ" >&2
  exit 1
fi
echo "reproducible"
