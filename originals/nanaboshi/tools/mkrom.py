#!/usr/bin/env python3
"""PRG（nesasm --raw 出力）と CHR を結合して iNES ROM を作る（MMC5, PRG 256KB, CHR 512KB）"""
import sys
prg = open(sys.argv[1], 'rb').read(); chr_ = open(sys.argv[2], 'rb').read()
assert len(prg) == 262144, len(prg); assert len(chr_) == 524288, len(chr_)
hdr = bytes([0x4E, 0x45, 0x53, 0x1A, 16, 64, 0x50, 0x00, 0, 0, 0, 0, 0, 0, 0, 0])
open(sys.argv[3], 'wb').write(hdr + prg + chr_)
print('ROM: %s (%d bytes)' % (sys.argv[3], 16 + len(prg) + len(chr_)))
