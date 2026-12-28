#!/bin/bash
# ホリダシ 第2版：これ一つで dist/horidashi.nes と下画面の素材ができる
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
cd "$(dirname "$0")"
mkdir -p build dist
python3 tools/assets.py
CA=$(command -v ca65 || echo /opt/homebrew/bin/ca65); LD=$(command -v ld65 || echo /opt/homebrew/bin/ld65)
"$CA" -g -I build -I src --bin-include-dir build -o build/game.o src/main.s
"$LD" -C src/nes.cfg -o dist/horidashi.nes -Ln build/labels.txt -m build/map.txt build/game.o
[ -f tools/package.py ] && python3 tools/package.py || true
