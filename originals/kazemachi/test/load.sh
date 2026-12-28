#!/bin/bash
# 処理の余裕を測る：空回しを足した試験用 ROM で 8 面を遊ばせ，処理落ちが出始める量を探す（1 単位＝約 1280 サイクル．1 コマ＝29780）
cd "$(dirname "$0")/.."; export PATH="/opt/homebrew/bin:$PATH"
for b in "$@"; do ca65 -D BURN=$b -I src -I build src/main.s -o build/burn$b.o && ld65 -C build/nes.cfg build/burn$b.o -o build/burn$b.bin 2>/dev/null
python3 -c "a=open('dist/kazemachi.nes','rb').read(16);open('build/burn$b.nes','wb').write(a+open('build/burn$b.bin','rb').read()+open('build/art.chr','rb').read())"
echo "BURN=$b"; KZ_ROM=build/burn$b.nes python3 test/stage.py 8 "" 1 5 2 | sed 's/np\.[a-z0-9]*(\([0-9.]*\))/\1/g'; done
