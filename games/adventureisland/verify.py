"""体力の番地 $76 と画面のゲージの本数の関係，1目盛りが減る間隔，ゲームオーバーの印 $45 を確かめる．"""
from al import *

def bars(frame):
    row = frame[40, 76:220].astype(int); pink = (row[:, 0] > 180) & (row[:, 2] > 100) & (row[:, 1] < 200)
    return int(sum(1 for i in range(1, len(pink)) if pink[i] and not pink[i - 1]))

if __name__ == "__main__":
    nes = Nes(game=GID); nes.run(5); load(nes, "start"); S = nes.save_state()
    print("開始時 $76=%d ゲージ %d 本" % (nes.ram[0x76], bars(nes.frame)))
    for v in (0, 1, 3, 7, 10, 12, 15):
        nes.load_state(S); nes.run(1); nes.poke(0x76, v); nes.run(8)
        print("$76=%2d → 画面のゲージ %d 本" % (v, bars(nes.frame)))
    nes.load_state(S); last = None; t = []
    for f in range(1100):
        r = nes.ram
        if last is not None and r[0x76] != last: t.append(f)
        last = int(r[0x76]); nes.run(1)
    print("減る間隔（コマ）", [t[i] - t[i - 1] for i in range(1, len(t))])
    nes.load_state(S); nes.run(1); nes.poke(0x3F, 1); nes.poke(0x76, 0); seen = []
    for f in range(900):
        nes.run(1); r = nes.ram; cur = (int(r[0x3F]), int(r[0x44]), int(r[0x45]))
        if not seen or seen[-1][1] != cur: seen.append((f, cur))
    print("最後の1人でやられる（残り人数,$44,$45）", seen)
    nes.load_state(S); nes.run(1); nes.poke(0x76, 0); seen = []
    for f in range(900):
        nes.run(1); r = nes.ram; cur = (int(r[0x3F]), int(r[0x44]), int(r[0x45]))
        if not seen or seen[-1][1] != cur: seen.append((f, cur))
    print("残り3人でやられる", seen)
