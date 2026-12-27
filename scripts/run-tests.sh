#!/usr/bin/env bash
# Local verification helper for Cutline. Run from the repository root:
#   bash scripts/run-tests.sh
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f "node_modules/@playwright/test/package.json" ]]; then
  npm install
fi

if ! npx playwright --version >/dev/null 2>&1; then
  npm install
fi

mkdir -p public
if ! cmp -s index.html public/index.html 2>/dev/null; then
  cp index.html public/index.html
  echo "Synced public/index.html from index.html"
fi

python3 - <<'PY'
import json
from pathlib import Path
for path in sorted(Path('examples').glob('*.json')):
    json.loads(path.read_text())
    print(f'JSON syntax OK: {path}')
PY

npx playwright test
