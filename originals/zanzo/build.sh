#!/bin/bash
# ZANZO DRIVE：これ 1 本で dist/zanzo.nes，game.json，profile.json，theme/data.js と assets/ ができる
#   ./build.sh          全部作る（原画の計算に 1〜3 分）
#   ./build.sh --code   原画はそのまま，プログラムと曲だけ作り直す
set -euo pipefail
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1
PY=${PYTHON:-}
if [ -z "$PY" ]; then for p in python3 "$HOME/.pyenv/shims/python3" /usr/bin/python3; do if command -v "$p" >/dev/null && "$p" -c 'import numpy, PIL' 2>/dev/null; then PY=$p; break; fi; done; fi
[ -n "$PY" ] || { echo "numpy と Pillow の入った python3 が要ります（PYTHON=… で指定）"; exit 1; }
mkdir -p build dist out theme/assets docs
if [ "${1:-}" != "--code" ]; then echo "[1/5] 絵"; "$PY" tools/build_gfx.py; fi
echo "[2/5] 数表と敵の出方"; "$PY" tools/tables.py; "$PY" tools/scripts.py
echo "[3/5] 効果音と曲"; "$PY" tools/mml.py; "$PY" tools/songexp.py
echo "[4/5] 本体"
for f in main; do ca65 -g -o build/$f.o src/$f.s; done
ca65 -g -o build/banks.o build/banks.s; ca65 -g -o build/music_banks.o build/music_banks.s
ld65 -C src/mmc5.cfg -o build/prg.bin -Ln build/labels.txt -m build/map.txt build/main.o build/banks.o build/music_banks.o
echo "[5/5] 組み立て"; "$PY" tools/mkrom.py dist/zanzo.nes; "$PY" tools/export_theme.py
echo "できた：dist/zanzo.nes"
