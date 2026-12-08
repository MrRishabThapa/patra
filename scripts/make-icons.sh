#!/usr/bin/env bash
# Builds the app icons and the in-app logo from public/Logo.png (white line art on black).
# The logo is only cropped, padded and resized, never redrawn. Needs ImageMagick.
set -euo pipefail
cd "$(dirname "$0")/../public"
SRC=Logo.png
BG='#000000'

tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
magick "$SRC" -background "$BG" -flatten "$tmp/flat.png"
# where the drawing is, ignoring near-black noise
read -r W H X Y < <(magick "$tmp/flat.png" -threshold 25% -format '%@\n' info: | tr 'x+' '  ')
LONG=$(( W > H ? W : H ))

# a square around the drawing in which its longer side takes up $1 percent
square() {
  local side=$(( LONG * 100 / $1 ))
  magick "$tmp/flat.png" -crop "${W}x${H}+${X}+${Y}" +repage -background "$BG" -gravity center -extent "${side}x${side}" -resize "$2x$2" -strip "$3"
}

square 82 192 icon-192.png
square 82 512 icon-512.png
square 62 512 icon-maskable-512.png   # stays inside Android's round and squircle masks
square 92 64 favicon.png
square 86 384 logo-mark.png           # in the app: at most 88px, so sharp on any screen
echo "icons written from $SRC"
