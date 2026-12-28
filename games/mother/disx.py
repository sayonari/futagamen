"""解析用の逆アセンブル：8KB バンクを好きな番地に置いて表示．  .cache/venv/bin/python games/mother/disx.py <開始番地16進> <行数> [バンク@番地 …]
   既定：バンク 30→$C000，31→$E000（固定）．例： disx.py C123 40 19@8000 23@A000"""
import sys
sys.path.insert(0, "tools")
import gamelib
from py65.devices.mpu6502 import MPU
from py65.disassembler import Disassembler
g = gamelib.game("mother"); prg = gamelib.prg(gamelib.rom_bytes(g))
mpu = MPU()
def put(b, a): mpu.memory[a:a + 0x2000] = list(prg[b * 0x2000:(b + 1) * 0x2000])
put(30, 0xC000); put(31, 0xE000)
for s in sys.argv[3:]:
    b, a = s.split("@"); put(int(b), int(a, 16))
d = Disassembler(mpu); pc = int(sys.argv[1], 16)
for _ in range(int(sys.argv[2])):
    n, t = d.instruction_at(pc)
    print("%04X  %-9s %s" % (pc, " ".join("%02X" % mpu.memory[pc + i] for i in range(n)), t)); pc += n
