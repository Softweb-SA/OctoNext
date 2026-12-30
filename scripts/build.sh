#!/usr/bin/env bash
# Builds the frontend, then the wheel and the source package into dist/ (or the folder given as argument).
# Needs: pip install build==1.6.1 setuptools==84.2.1
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$root/dist}"
version="$(node -p "require('$root/version.json').version")"

node "$root/scripts/sync-version.js"
npm --prefix "$root/frontend" run build
"${PYTHON:-python3}" -m build --no-isolation --outdir "$out" "$root"

# A package without the built frontend installs fine and shows nothing, so check it here.
"${PYTHON:-python3}" - "$out/octonext-$version-py3-none-any.whl" <<'PY'
import sys, zipfile
names = zipfile.ZipFile(sys.argv[1]).namelist()
for part in ("static/dist/browser/index.html", "static/boot.js", "templates/octonext_ui.jinja2", "layers.py"):
    assert f"octoprint_octonext/{part}" in names, f"missing in wheel: {part}"
print(f"wheel ok, {len(names)} files")
PY
