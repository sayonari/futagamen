#!/usr/bin/env python3
"""iNES 形式にまとめる: ヘッダ + PRG (256KB) + CHR (1MB)．マッパー 5 (MMC5)"""
import sys
prg = open('build/prg.bin', 'rb').read(); chr_ = open('build/chr.bin', 'rb').read()
assert len(prg) == 32 * 8192, len(prg)
assert len(chr_) % 8192 == 0 and len(chr_) // 8192 <= 255
hdr = bytes([0x4E, 0x45, 0x53, 0x1A, len(prg) // 16384, len(chr_) // 8192, 0x50, 0x00]) + bytes(8)
open(sys.argv[1], 'wb').write(hdr + prg + chr_)
print('ROM', sys.argv[1], len(hdr) + len(prg) + len(chr_), 'bytes')
# ラベル -> Lua / JSON
import json
sym = {}
for line in open('build/labels.txt'):
    p = line.split()
    if len(p) == 3 and not p[2].startswith('.@') and not p[2].startswith('.__'):
        sym[p[2][1:]] = int(p[1], 16)
import re
for f in ('src/ram.s', 'build/songs_fixed.inc', 'build/music.inc', 'build/scenes.inc', 'src/enemies.s'):
    for line in open(f):
        m = re.match(r'^([A-Z][A-Z_0-9]+)\s*=\s*(\$?[0-9A-Fa-f]+)\s*(;.*)?$', line)
        if m: sym[m.group(1)] = int(m.group(2)[1:], 16) if m.group(2).startswith('$') else int(m.group(2))
json.dump(sym, open('build/sym.json', 'w'))
with open('build/sym.lua', 'w') as f:
    f.write('SYM = {\n' + ''.join('  ["%s"]=%d,\n' % kv for kv in sorted(sym.items())) + '}\n')
