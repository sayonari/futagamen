"""PRG の中から，ある番地を読み書きしている命令を探す（解析用）． python3 games/kirby/refs.py 05E3 [ゲームid]"""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
OPS = {0x8D: "STA", 0xAD: "LDA", 0xAE: "LDX", 0xAC: "LDY", 0xCD: "CMP", 0x8E: "STX", 0x8C: "STY", 0xEE: "INC", 0xCE: "DEC", 0xBD: "LDA,X", 0xB9: "LDA,Y",
       0x9D: "STA,X", 0x99: "STA,Y", 0x2C: "BIT", 0x0D: "ORA", 0x2D: "AND", 0xEC: "CPX", 0xCC: "CPY", 0x6D: "ADC", 0xED: "SBC", 0x4D: "EOR", 0x0E: "ASL", 0x4E: "LSR"}
def refs(prg, addr, bank=0x2000):
    lo, hi = addr & 255, addr >> 8; out = []
    for i in range(len(prg) - 2):
        if prg[i + 1] == lo and prg[i + 2] == hi and prg[i] in OPS:
            out.append((i, i // bank, i % bank, OPS[prg[i]]))
    return out
if __name__ == "__main__":
    g = gamelib.game(sys.argv[2] if len(sys.argv) > 2 else "kirby"); prg = gamelib.prg(gamelib.rom_bytes(g))
    for a in sys.argv[1].split(","):
        for i, b, o, op in refs(prg, int(a, 16)): print("%s  PRG %05X  bank %02X +%04X  %s" % (a, i, b, o, op))
