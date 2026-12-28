#!/bin/bash
# 処理の余裕：1 コマごとに空回しを足した試験用の ROM で遊ばせ，処理落ちが出始める量を探す（1 単位＝約 1290 サイクル，1 コマ＝29780）：test/load.sh 演目 4 8 …
cd "$(dirname "$0")/.."; export PATH="/opt/homebrew/bin:$PATH"; act=$1; shift
for b in "$@"; do ca65 -g -D BURN=$b -I src -I build src/main.s -o build/burn$b.o && ld65 -C build/nes.cfg build/burn$b.o -o build/burn$b.bin -Ln build/burn$b.txt
python3 -c "a=open('dist/naraku.nes','rb').read(16);open('build/burn$b.nes','wb').write(a+open('build/burn$b.bin','rb').read()+open('build/art.chr','rb').read())"
echo "BURN=$b"; NK_SYM=build/burn$b.txt NK_ROM=build/burn$b.nes python3 test/act.py $act ../../.cache/naraku/burn.png 60 5000 | grep lag; rm -f build/burn$b.*; done
