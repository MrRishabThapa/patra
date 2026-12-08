#!/usr/bin/env bash
# Placeholder icons: a "प" monogram in the accent colour, until Rishab's logo arrives.
# To use a real logo, replace the files this writes. Needs ImageMagick and Noto Sans Devanagari.
set -euo pipefail
cd "$(dirname "$0")/../public"
FONT="$(fc-match -f '%{file}' 'Noto Sans Devanagari:style=Bold')"
BG='#4F8A7B'
draw() { magick -size 1024x1024 "xc:$BG" -font "$FONT" -pointsize "$1" -fill white -gravity center -annotate +0+20 'प' -resize "$2x$2" -strip "$3"; }
draw 640 192 icon-192.png
draw 640 512 icon-512.png
draw 500 512 icon-maskable-512.png
draw 700 64 favicon.png
echo "icons written"
