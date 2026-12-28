#!/bin/bash
# 帯の切りかえの待ち（IRQDLY）を変えて，境目の左右の端を並べた画を作る：test/irqtune.sh 出力.png 1 2 3 …
cd "$(dirname "$0")/.."; export PATH="/opt/homebrew/bin:$PATH"; o=$1; shift; C=../../.cache/naraku; cp build/gen.inc $C/gen.bak
for d in "$@"; do sed "s/^IRQDLY = .*/IRQDLY = $d/" $C/gen.bak > build/gen.inc; ca65 -g -I src -I build src/main.s -o build/t.o 2>/dev/null && ld65 -C build/nes.cfg build/t.o -o build/t.bin
python3 -c "a=open('dist/naraku.nes','rb').read(16);open('build/t$d.nes','wb').write(a+open('build/t.bin','rb').read()+open('build/art.chr','rb').read())"; NK_ROM=build/t$d.nes python3 test/nk.py $C/i$d.png "act:${ACT:-0} w:260 shot" 1 >/dev/null; done
cp $C/gen.bak build/gen.inc; rm -f build/t.* build/t?.nes
python3 - $o "$@" <<'P'
import sys, numpy as np; from PIL import Image
o = []
for d in sys.argv[2:]:
    a = np.array(Image.open('../../.cache/naraku/i%s.png' % d).convert('RGB')); r = []
    for y in (24, 128, 176, 192): c = a[y - 3:y + 4]; r += [np.hstack([c[:, :40], c[:, -60:]]), np.full((2, 100, 3), 255, np.uint8)]
    o.append(np.pad(np.vstack(r), ((0, 6), (0, 4), (0, 0))))
o += [np.zeros_like(o[0])] * (-len(o) % 3); i = Image.fromarray(np.vstack([np.hstack(o[k:k + 3]) for k in range(0, len(o), 3)])); i.resize((i.width * 4, i.height * 6), 0).save(sys.argv[1])
P
