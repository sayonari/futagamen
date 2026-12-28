#!/bin/sh
# FamilyBird3 (MMC5) ビルド: グラフィック変換 → 楽曲コンパイル → アセンブル → リンク → ROM
set -e
cd "$(dirname "$0")"
mkdir -p build dist theme/assets art/slots
export PYTHONDONTWRITEBYTECODE=1
CA=$(command -v ca65 || echo /opt/homebrew/bin/ca65); LD=$(command -v ld65 || echo /opt/homebrew/bin/ld65)
python3 tools/build_gfx.py
python3 tools/songc.py
"$CA" src/main.s -o build/main.o -g -l build/main.lst
"$LD" -C src/mmc5.cfg build/main.o -o build/prg.bin -Ln build/labels.txt -m build/map.txt
python3 tools/mkrom.py build/prg.bin build/chr.bin build/FamilyBird3.nes
cp build/FamilyBird3.nes dist/familybird3.nes
[ ! -f tools/export_theme.py ] || python3 tools/export_theme.py
