"""解析用：保存した状態を読み込み，RAM(2KB) と SRAM($6000〜) から値を探す．  python3 games/mother/probe.py 状態名 値 [値…]"""
import os, pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
import numpy as np
C = ".cache/mother"
def load(nes, name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def find(mem, seq, base=0):
    seq = list(seq); n = len(seq); out = []
    for i in range(len(mem) - n + 1):
        if all(int(mem[i + k]) == seq[k] for k in range(n)): out.append(base + i)
    return out
if __name__ == "__main__":
    nes = Nes(game="mother"); load(nes, sys.argv[1])
    ram, sram = nes.ram, nes.sram
    print("sram", len(sram))
    for a in sys.argv[2:]:
        seq = [int(x, 16) for x in a.split(",")]
        print(a, "RAM:", ["%04X" % x for x in find(ram, seq)][:30], "SRAM:", ["%04X" % x for x in find(sram, seq, 0x6000)][:30])
