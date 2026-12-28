#!/usr/bin/env python3
"""PRG と CHR に iNES ヘッダを付けて ROM にする (mapper 5 = MMC5)"""
import sys
prg = open(sys.argv[1], 'rb').read(); chrd = open(sys.argv[2], 'rb').read()
assert len(prg) % 16384 == 0 and len(chrd) % 8192 == 0
mapper = 5
# NES 2.0 ヘッダ: PRG-RAM なし, CHR-RAM なし
hdr = bytearray(b'NES\x1a')
hdr += bytes([len(prg)//16384, len(chrd)//8192, (mapper & 15) << 4, (mapper & 0xF0) | 0x08, 0, 0, 0, 0, 0, 0, 0, 0])
open(sys.argv[3], 'wb').write(bytes(hdr) + prg + chrd)
print('ROM %s: PRG %dKB CHR %dKB' % (sys.argv[3], len(prg)//1024, len(chrd)//1024))
