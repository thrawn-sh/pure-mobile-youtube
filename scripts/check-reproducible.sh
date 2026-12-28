#!/usr/bin/env bash
# Builds the .xpi three times and compares the checksums: twice from the
# git checkout, the second time with a different umask, time zone and fresh
# file times, and once from the source archive for addons.mozilla.org
# (`mise run source`), which has no git history. None of this may change
# the result.
set -euo pipefail

cd "$(dirname "$0")/.."

build() {
  rm -rf dist artifacts/*.xpi
  npm run --silent build >/dev/null
  npm run --silent package >/dev/null
  sha256sum artifacts/*.xpi | cut -d ' ' -f 1
}

first="$(build)"
second="$(umask 077 && sleep 2 && TZ=Pacific/Auckland build)"

# the source archive holds the last commit: changes not committed yet
# would make it differ
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "uncommitted changes: commit them first, the source archive holds the last commit" >&2
  exit 1
fi
source_directory="$(mktemp -d)"
trap 'rm -rf "$source_directory"' EXIT
rm -f artifacts/*-source.zip
npm run --silent source >/dev/null
unzip -q artifacts/*-source.zip -d "$source_directory"
third="$(cd "$source_directory" && npm ci --no-fund --no-audit --silent >/dev/null && build)"

echo "first build:       $first"
echo "second build:      $second"
echo "from the sources:  $third"
if [ "$first" != "$second" ] || [ "$first" != "$third" ]; then
  echo "the builds differ" >&2
  exit 1
fi
echo "reproducible"
