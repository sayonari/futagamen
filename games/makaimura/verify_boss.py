"""ボスに当てた数（$0647＋枠）と，武器ごとの効き目を，本物のゲームで数える．場面の途中に敵を1体だけ置き，自動で撃つ．
  python3 games/makaimura/verify_boss.py   （.cache/makaimura/ の t1.st・area*.st を使う）"""
from ml import *
W = [("ヤリ", 0x40, 0), ("短剣", 0x42, 0), ("たいまつ", 0x44, 2), ("オノ", 0x36, 1), ("十字架", 0x4F, 0)]
if __name__ == "__main__":
    for st, t, nm in (("t1", 5, "一角獣 1面"), ("area4", 5, "一角獣 2面"), ("area9", 0x15, "ドラゴン"), ("area11", 9, "サタン"), ("area13", 0x1F, "大魔王"), ("t1", 2, "レッドアリーマー"), ("area4", 8, "大男")):
        for wn, w, p in W:
            n = nes_at(st); n.run(40); r = n.ram; s = 6; x = int(r[0x583]) * 256 + int(r[0x5AF]) + 60
            for q in range(1, 17):
                if t != 0x1F: n.poke(0x4F0 + q, 0)
            if t != 0x1F:
                for a, v in ((0x631, t), (0x5AF, x & 255), (0x583, x >> 8), (0x599, int(r[0x599])), (0x56D, int(r[0x56D])), (0x4F0, 0xC0), (0x522, 0), (0x53B, 0), (0x647, 0)): n.poke(a + s, v)
            else: n.run(200)
            top = hits = 0; dead = None; last = 0; seen = 0
            for f in range(1500):
                r = n.ram; n.poke(0x4F0, int(r[0x4F0]) & ~0x28 | 0x80); n.poke(0x6F6, 1); n.poke(0x553, p); n.poke(0xC5, w); n.poke(0x53A, w)
                if t == 0x1F: c = [q for q in range(1, 17) if r[0x4F0 + q] & 0x80 and r[0x631 + q] == t]; s = c[0] if c else s
                for q in range(1, 17):
                    if q != s and q != 3 and (t != 0x1F or seen): n.poke(0x4F0 + q, 0)
                v = int(r[0x647 + s]); hits += v > last; last = v; top = max(top, v)
                if r[0x4F0 + s] & 0x80 and r[0x631 + s] == t: seen = 1
                elif seen: dead = f; break
                bx = int(r[0x583 + s]) * 256 + int(r[0x5AF + s]); by = int(r[0x599 + s]); px = int(r[0x583]) * 256 + int(r[0x5AF]); y0 = int(r[0x599])
                b = (["right"] if bx > px else ["left"]) if f % 40 < 2 or abs(bx - px) > 90 else []
                if f % 10 < 4: b.append("b")
                if by < y0 - 24 and f % 50 < 6: b.append("a")
                n.hold(*b); n.run(1)
            print(nm, wn, "当たり", hits, "最大の数え", top, "たおれた" if dead else "のこった", dead or "", flush=True)
