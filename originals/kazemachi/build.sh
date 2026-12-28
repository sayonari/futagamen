#!/bin/bash
# 風待ちの砦 第2版：これ 1 本で dist/kazemachi.nes ができる
set -euo pipefail
cd "$(dirname "$0")"; export PATH="/opt/homebrew/bin:$PATH" PYTHONDONTWRITEBYTECODE=1
mkdir -p build dist out theme/assets
echo "[1/4] 絵と面"; python3 tools/build.py
echo "[2/4] 曲と効果音"; python3 tools/music.py
echo "[3/4] 本体"; ca65 -g -I src -I build src/main.s -o build/main.o; ld65 -C build/nes.cfg build/main.o -o build/prg.bin -Ln build/labels.txt -m build/map.txt
echo "[4/4] 組み立て"; python3 tools/package.py
python3 tools/export_theme.py; echo "できた：dist/kazemachi.nes"
