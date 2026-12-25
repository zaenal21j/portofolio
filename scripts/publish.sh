#!/usr/bin/env bash
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
if [[ "$(git branch --show-current)" != main ]]; then
  echo 'Run this command from main.' >&2
  exit 1
fi
if [[ $# != 1 || -z "$1" ]]; then
  echo 'Usage: bash scripts/publish.sh "Commit message"' >&2
  exit 1
fi
if ! git diff --quiet; then
  echo 'Stage the intended changes before publishing.' >&2
  exit 1
fi
git diff --cached --check
npm run lint
npm test
NEXT_PUBLIC_PORTFOLIO_STATIC=true npm run build
if ! git diff --quiet; then
  echo 'The working tree changed during verification.' >&2
  exit 1
fi
if ! git diff --cached --quiet; then
  git commit -m "$1"
fi
git push origin main
