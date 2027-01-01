"""武器の効き目を数える：1 面のボスの前で，とびらの体力を 200 にして，B を 1 秒に 10 回おす．5 秒で へった量．  python3 games/contra/measure.py"""
from scene import *
if __name__ == "__main__":
    n = boot(); get(n, "boss1"); S = n.save_state()
    for dist in (150, 60):
        for w, nm in enumerate(("はじめの銃", "M", "F", "S", "L")):
            for rp in (0, 16):
                for hold in (0, 1):
                    n.load_state(S); n.run(1)
                    for i in range(16):
                        if n.ram[0x528 + i] != 0x11: n.poke(0x4B8 + i, 0); n.poke(0x528 + i, 0); n.poke(0x30A + i, 0)
                        else: d = i
                    n.pad = 0; n.poke(0x334, 161 - dist + 0); n.poke(0xAA, w | rp); n.poke(0x578 + d, 200); m = 0
                    for f in range(300):
                        god(n); n.poke(0x31A, 180); n.poke(0xC6, 0); n.poke(0xC4, 0); n.poke(0x334, 161 - dist); n.hold(*(["b"] if hold or f % 6 < 3 else [])); n.run(1); m = max(m, int((n.ram[0x368:0x378] > 0).sum()))
                    if not hold or w == 1: print("距離", dist, nm, "R" if rp else "-", "おしっぱなし" if hold else "連打", "へった", 200 - int(n.ram[0x578 + d]), "弾", m)
    for dist in (150, 60):          # レーザーは，前の光が消える前に打つと消えるので，間をあけて
        for per in (12, 20, 30, 45, 60):
            n.load_state(S); n.run(1)
            for i in range(16):
                if n.ram[0x528 + i] != 0x11: n.poke(0x4B8 + i, 0); n.poke(0x528 + i, 0); n.poke(0x30A + i, 0)
                else: d = i
            n.poke(0x578 + d, 200)
            for f in range(300): god(n); n.poke(0xAA, 4); n.poke(0x31A, 180); n.poke(0xC6, 0); n.poke(0xC4, 0); n.poke(0x334, 161 - dist); n.hold(*(["b"] if f % per < 3 else [])); n.run(1)
            print("距離", dist, "L", per, "コマごと へった", 200 - int(n.ram[0x578 + d]))
