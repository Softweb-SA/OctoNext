#!/usr/bin/env bash
# Makes frontend/src/styles/_icons.scss from the names in frontend/src/icons.txt: 60 icons, 8 KB, instead of all
# Material Symbols with 350 KB. The font is part of the stylesheet, so icon names never show up as text while it loads.
# Run after adding a name. Needs hb-shape and hb-subset (brew install harfbuzz) and pip install fonttools brotli.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
names="$root/frontend/src/icons.txt"
out="$root/frontend/src/styles/_icons.scss"
font="$root/frontend/node_modules/@fontsource/material-symbols-rounded/files/material-symbols-rounded-icons-400-normal.woff2"
work="$(mktemp -d)"
# hb reads plain fonts, not woff2
"${PYTHON:-python3}" -c 'import sys; from fontTools.ttLib import TTFont; f = TTFont(sys.argv[1]); f.flavor = None; f.save(sys.argv[2])' "$font" "$work/all.ttf"

gids=""
while read -r name; do
  [ -n "$name" ] || continue
  gid="$(hb-shape --no-glyph-names --no-positions --no-clusters "$work/all.ttf" "$name" | tr -d '[]')"
  case "$gid" in *'|'* | '' | 0) echo "Not an icon: $name" >&2; exit 1 ;; esac
  gids="$gids,$gid"
done < "$names"

# Without closure, or the letters would bring back every icon that can be spelled with them
hb-subset "$work/all.ttf" --output-file="$work/some.ttf" --gids="${gids#,}" --text="abcdefghijklmnopqrstuvwxyz_" --no-layout-closure --layout-features='*'
"${PYTHON:-python3}" -c 'import sys; from fontTools.ttLib import TTFont; f = TTFont(sys.argv[1]); f.flavor = "woff2"; f.save(sys.argv[2])' "$work/some.ttf" "$work/some.woff2"
cat > "$out" <<SCSS
// Made by scripts/icons.sh, do not edit. Material Symbols Rounded, Apache-2.0, https://github.com/google/material-design-icons
@font-face {
  font-family: 'Material Symbols Rounded';
  font-style: normal;
  font-weight: 400;
  font-display: block;
  src: url(data:font/woff2;base64,$(base64 < "$work/some.woff2" | tr -d '\n')) format('woff2');
}
SCSS
echo "$(wc -l < "$names" | tr -d ' ') icons, $(wc -c < "$work/some.woff2" | tr -d ' ') bytes"
