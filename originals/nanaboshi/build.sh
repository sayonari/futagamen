#!/bin/bash
# NANABOSHI SESSION ビルド（これ1本で ROM まで作る）
set -euo pipefail
NESASM=${NESASM:-$(command -v nesasm || echo "$HOME/bin/nesasm")}      # nesasm 3.6（ClusterM 版）
cd "$(dirname "$0")"
mkdir -p build dist theme/assets
export PYTHONDONTWRITEBYTECODE=1
echo "=== 画像（CHR・画面） ==="
python3 tools/gfx_build.py
echo "=== DPCM・周期表 ==="
python3 tools/dpcm_gen.py
echo "=== 曲・譜面 ==="
python3 tools/songc.py
echo "=== アセンブル ==="
"$NESASM" --raw -l 2 -L build/main.lst -o build/prg.bin src/main.asm > build/asm.log 2>&1 || { cat build/asm.log; exit 1; }
grep -iE "error|warning" build/asm.log && exit 1
python3 tools/mkrom.py build/prg.bin build/chr.bin build/nanaboshi.nes
python3 tools/symbols.py
[ -x build/nesemu ] || /usr/bin/cc -O2 -o build/nesemu test/nesemu.c -lm
cp build/nanaboshi.nes dist/nanaboshi.nes
python3 tools/export_theme.py
echo "=== できあがり: dist/nanaboshi.nes ==="
