"""魔界塔士Sa・Ga の確認用の状態を作る： python3 games/saga1/states.py
  題名から仲間を 1 人えらんで歩き出す所までは本物の操作．場所の移動と戦いは，ゲームが階段や会話で使う番号（$C3A9〜$C3AB）を書いて起こす．下画面の中では使わない"""
import os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "dq12gb", "dev"), os.path.join(H, "..", "dq3gb", "dev"), H]
from k import N
from gbt import T
import saga1rom as R
class S(N):
    def __init__(s):
        os.makedirs(os.path.join(H, "..", "..", ".cache", "saga1"), exist_ok=True); N.__init__(s, "saga1"); s.r = R.Rom(s.n.romdata); s.ex = {}; s.inv = {v: k for k, v in R.CH.items()}
        for i in range(0x200):
            e = s.r.exit(i)
            if e[0] < 0xC7 and e[1] < 64 and e[2] < 62: s.ex.setdefault(e[0], []).append(i)
    def p(s, a, n=1): return s.n.peek(a, n)
    def w(s, a, v): s.wr((a, v))
    def warp(s, room, k=0): i = s.ex[room][k]; s.wr((0xC5BA, 0), (0xC3AA, i & 255), (0xC3A9, 5 + (i >> 8)), (0xC3AB, 1)); s.n.run(240); return s
    def fight(s, t, f=300): s.wr((0xC3AA, t), (0xC3A9, 8), (0xC3AB, 1)); s.n.run(f); return s
    def flag(s, n, v): a = 0xCC91 + (n >> 1); q = int(s.p(a)[0]); s.w(a, q & 0xF0 | v if n & 1 else q & 15 | v << 4)
    def give(s, *ids):
        for k, i in enumerate(ids): s.wr((0xCC7C + k * 2, i), (0xCC7D + k * 2, s.r.uses()[i]))
    def party(s, ks, names, hp=None, st=None, items=None):
        """ゲームの「肉で変身した時に能力を入れる処理」（$0605）で 4 人ぶんの記録を作る"""
        t = T("saga1"); t.load(s.st())
        for j, k in enumerate(ks):
            t.wr(0xC3AC, j); t.wr(0xC3C8, k); t.call(0x0605); b = 0xCC00 + 31 * j; nm = [s.inv[c] for c in names[j]] + [255] * 4; t.wr(b, 0)
            for q in range(4): t.wr(b + 1 + q, nm[q])
            if hp and hp[j]: [t.wr(b + a, v) for a, v in ((6, hp[j] & 255), (7, hp[j] >> 8), (8, hp[j] & 255), (9, hp[j] >> 8))]
            if st and st[j]: [t.wr(b + 11 + q, st[j][q]) for q in range(4)]
            if items and items[j]:
                for q in range(8): i = items[j][q] if q < len(items[j]) else 255; t.wr(b + 15 + q * 2, i); t.wr(b + 16 + q * 2, s.r.uses()[i])
            if k >= 0xAD: t.wr(b + 10, t.rd(b + 10)[0] & 0xF0 | 3)
        for q, v in enumerate(t.rd(0xCC00, 124)): s.w(0xCC00 + q, v)
        return s
if __name__ == "__main__":
    s = S(); s.go("w:400", 0); s.save("title"); s.go("start:5:60 a:5:60 start:5:60 a:5:60 start:5:120 a:5:60 a:5:200 a:5:200 a:5:200 a:5:60 start:5:120 a:5:60 a:5:60 a:5:60 start:5:60 a:5:60 a:5:60 w:60 down:20 down:20 left:20", 0); s.save("first"); s.snap()
    s.party([0xB1, 0xB0, 0x12, 0x90], ["あか", "あお", "きい", "みど"], [60, 40, 30, 60]); s.wr((0xCC5D + 15 - 15 + 1, s.inv["み"])); s.save("early"); s.warp(0x01); s.save("town"); s.snap(); s.warp(0x4F); s.save("hero"); s.snap(); s.warp(0x5E); s.save("cave"); s.snap(); s.warp(2); s.go("down:40:5", 0); s.save("f2"); s.snap()
    s.fight(26); s.save("b1"); s.snap(); s.load("f2"); s.fight(19); s.save("b3"); s.snap(); s.load("f2"); s.warp(0x47); s.save("chest"); s.snap()
    mid = dict(hp=[260, 210, 180, 240], st=[(40, 20, 22, 0), (20, 18, 24, 30), None, None], items=[[0x25, 0x2C, 0x59, 0x53, 0x5F], [0x2D, 0x6A, 0x58], None, None])
    for f, v in ((1, 4), (2, 3), (3, 2), (4, 6), (10, 1)): s.flag(f, v)
    s.load("f2"); s.party([0xB1, 0xB0, 0x20, 0x92], ["あか", "あお", "きい", "みど"], **mid)
    for f, v in ((1, 4), (2, 3), (3, 2), (4, 6), (10, 1)): s.flag(f, v)
    s.w(0xCCC5, 5); s.warp(0x66); s.go("w:60"); s.save("sea"); s.give(0x14); s.warp(0x6B); s.save("yashi"); s.snap(); s.give(0x15, 0x01); s.warp(0x72); s.save("ryugu"); s.snap(); s.fight(80); s.save("b_mid"); s.snap(); s.load("ryugu"); s.fight(3); s.save("b_sei"); s.snap()
    s.load("ryugu"); s.flag(10, 2); s.flag(6, 4); s.w(0xCCC5, 10); s.give(0x1A, 0x07); s.warp(0x7A); s.save("sky"); s.snap(); s.warp(0x83); s.save("castle"); s.snap()
    late = dict(hp=[880, 760, 640, 820], st=[(90, 60, 80, 0), (60, 50, 70, 90), None, None], items=[[0x37, 0x42, 0x5B, 0x54, 0x60, 0x6E], [0x32, 0x6E, 0x81, 0x5C, 0xF2, 0xE0], None, None])
    s.party([0xB1, 0xB0, 0x23, 0x94], ["あか", "あお", "きい", "みど"], **late); s.flag(10, 3); s.flag(6, 12); s.flag(8, 8); s.w(0xCCC5, 16); s.give(0x08, 0x07, 0x0B); s.warp(0x8C); s.save("city"); s.snap(); s.warp(0xA0); s.save("genpatsu"); s.snap(); s.fight(100); s.save("b_late"); s.snap()
    s.load("genpatsu"); s.flag(10, 4); s.flag(8, 14); s.w(0xCCC5, 22); s.warp(0x16); s.save("f22"); s.snap(); s.fight(129); s.save("b_ashura"); s.snap()
    s.load("f22"); s.flag(0, 1); s.warp(0x1C); s.save("again"); s.snap(); s.flag(0, 3); s.warp(0x2F); s.save("god"); s.snap(); s.sheet("st", 8)
    # ゲームの中でセーブして，題名の「つづき」から始める
    s.load("cave"); s.go("start:5:40 down:5:20 a:5:40 a:5:120 b:5:40 b:5:60", 0); q = s.p(0x4000000, 0x200).copy(); before = s.p(0xCC00, 0xD0).tobytes(); s.load("title"); s.wr(*[(0x4000000 + i, int(v)) for i, v in enumerate(q)]); s.go("start:5:60 down:5:30 a:5:200 w:100", 0); s.snap(); s.save("cont"); after = s.p(0xCC00, 0xD0).tobytes(); print("再開後に違う番地", ["%04X" % (0xCC00 + i) for i in range(0xD0) if before[i] != after[i]])
    # たおれるまで：味方の HP を 1 にして負ける
    s.load("b_ashura"); [s.wr((0xD003 + 32 * i, 1), (0xD004 + 32 * i, 0)) for i in range(4)]
    for i in range(500):
        s.go("a:5:40", 0)
        if all(s.p(0xD003 + 32 * k)[0] == 0 for k in range(4)) or s.p(0xD3E9)[0] != 198: break
    s.save("lose"); s.snap()
    for i in range(12): s.go("a:5:80", 0); s.snap()
    s.save("over"); s.sheet("st2", 8)
