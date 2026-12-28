"""ROM を読む部品（解析用）．prg は $8000〜$FFFF にそのまま置かれる（マッパー 0）．"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
G = gamelib.game("portopia"); ROM = gamelib.rom_bytes(G); PRG = gamelib.prg(ROM)
def b(a): return PRG[a - 0x8000]
def w(a): return PRG[a - 0x8000] | PRG[a - 0x7FFF] << 8
def find(pat, start=0):
    out = []; i = start - 1
    while True:
        i = PRG.find(bytes(pat), i + 1)
        if i < 0: return out
        out.append(i + 0x8000)
def dis(addr, n):
    from py65.devices.mpu6502 import MPU
    from py65.disassembler import Disassembler
    m = MPU(); m.memory[0x8000:0x10000] = list(PRG); d = Disassembler(m); out = []
    for _ in range(n):
        l, t = d.instruction_at(addr); out.append("%04X  %-9s %s" % (addr, " ".join("%02X" % m.memory[addr + i] for i in range(l)), t)); addr += l
    return "\n".join(out)
if __name__ == "__main__":
    print(dis(int(sys.argv[1], 16), int(sys.argv[2])))
