"""スーパーメトロイドの確認用の状態を作る： python3 games/smetroid/states.py
  .cache/smetroid/ に title（題名）・ceres（コロニーのはじまり．通しの操作）・land（着陸地点．持ち物なし）・mid1 mid2 mid4 mid3 mid5（各エリア．途中の持ち物と地図）・end（ほぼ全部）・dead（ゲームオーバー）を置く
  land から後は**作った状態**：遊び始めの場面で $7E0998（場面）を 6 に，エリアとセーブ場所の番号を書いて読みこませ，持ち物・地図・アイテムの記録を書く．下画面の中では使わない"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "smetroid"); os.makedirs(C, exist_ok=True); n = Nes(game="smetroid"); b = n.romdata[len(n.romdata) % 1024:]
pc = lambda a: (a >> 16 & 0x7F) << 15 | a & 0x7FFF; u = lambda o: b[o] | b[o + 1] << 8
def go(s):
    for op in s.split():
        k, _, v = op.partition(":")
        if k != "w": n.hold(*k.split("+"))
        n.run(int(v)); n.pad = 0
def save(name): pickle.dump(n.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def load(name): n.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); n.run(1)
def w(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x)
def w16(a, v): w(a, v & 255, v >> 8)
def rooms():
    """部屋 → (エリア, 横, 縦, 幅, 高さ, アイテムの番号)"""
    out = {}; q = [0x91F8]
    while q:
        r = q.pop()
        if r in out: continue
        o = pc(0x8F0000 | r); p = o + 11; st = []
        while len(st) < 9:
            c = u(p)
            if c == 0xE5E6: st.append(p + 2); break
            k = 3 if c in (0xE612, 0xE629) else 4 if c == 0xE5EB else 2; st.append(pc(0x8F0000 | u(p + k))); p += k + 2
        it = set()
        for s in st:
            m = u(s + 20)
            if m < 0x8000: continue
            m = pc(0x8F0000 | m)
            while u(m): it |= {u(m + 4)} if 0xEED7 <= u(m) <= 0xEFCF else set(); m += 6
        out[r] = tuple(b[o + 1:o + 6]) + (it,); d = pc(0x8F0000 | u(o + 9))
        for _ in range(20):
            a = u(d); d += 2
            if a < 0x8000: break
            t = u(pc(0x830000 | a))
            if t < 0x8000: continue
            if not 0x91F8 <= t < 0xE000: break
            q.append(t)
    return out
def warp(area, st, rich=True):
    load("intro"); w16(0x7E09C2, 99); w16(0x7E09C4, 99); w16(0x7E079F, area); w16(0x7E078B, st); w16(0x7ED914, 5)
    if rich:
        for a, v in ((0x9A2, 0xF32F), (0x9A4, 0xF32F), (0x9A6, 0x1007), (0x9A8, 0x100F), (0x9C2, 799), (0x9C4, 899), (0x9C6, 45), (0x9C8, 60), (0x9CA, 8), (0x9CC, 15), (0x9CE, 7), (0x9D0, 10), (0x9D4, 200), (0x9D6, 120)): w16(0x7E0000 + a, v)
    w16(0x7E0998, 6); go("w:400")
def mid(area, st, name, frac, seed, boss, got):
    random.seed(seed); warp(area, st); ex = [bytearray(256) for _ in range(7)]; it = bytearray(20)
    for a, x, y, W, H, ids in R.values():
        if frac < 1 and (a == 5 or random.random() > frac): continue
        for j in range(H):
            for i in range(W): X, Y = x + i, y + j + 1; ex[a][(128 if X & 32 else 0) + Y * 4 + ((X & 31) >> 3)] |= 0x80 >> (X & 7)
        for k in ids:
            if random.random() < got: it[k >> 3] |= 1 << (k & 7)
    for a in range(7): w(0x7ECD52 + a * 256, *ex[a]); w(0x7ED908 + a, 1)
    w(0x7E07F7, *ex[area]); w16(0x7E0789, 1); w(0x7ED870, *it); w(0x7ED8B0, *[random.randrange(256) | random.randrange(256) for _ in range(32)]); w(0x7ED828, *boss); go("w:10"); save(name); print(name, "部屋 %04X 場面 %02X" % (int.from_bytes(n.peek(0x7E079B, 2).tobytes(), "little"), n.peek(0x7E0998)[0]))
R = rooms(); print("部屋", len(R), "アイテム", len(set().union(*[r[5] for r in R.values()])))
go("w:700"); save("title"); go("w:100 start:5 w:200 start:5 w:100 a:5 w:200 a:5 w:200 start:5 w:200 start:5 w:300 start:5 w:400"); save("intro")
warp(0, 0, False); save("land"); mid(1, 0, "mid1", .7, 1, (4, 3, 2, 0, 0, 0), .5); mid(2, 0, "mid2", .6, 2, (4, 3, 2, 0, 0, 0), .5); mid(4, 0, "mid4", .8, 3, (4, 3, 3, 1, 2, 0), .7); mid(3, 0, "mid3", .7, 5, (4, 3, 2, 0, 0, 0), .5); mid(5, 0, "mid5", 1, 6, (4, 3, 7, 1, 3, 0), .9); mid(0, 0, "end", 1, 4, (4, 3, 7, 1, 3, 0), .97)
load("land"); w16(0x7E09C2, 0)
w16(0x7E0998, 0x13); go("w:600"); save("dead"); print("たおれた後の場面 %02X" % n.peek(0x7E0998)[0]); n.screenshot(os.path.join(C, "dead.png"), 1)
load("intro")
for k in range(400):      # はじめの話を ボタンで送って コロニーへ
    go("start:4 w:30 a:4 w:30")
    if n.peek(0x7E0998)[0] == 8: break
go("w:120"); save("ceres"); print("コロニー 場面 %02X エリア %d" % (n.peek(0x7E0998)[0], n.peek(0x7E079F)[0])); n.screenshot(os.path.join(C, "ceres.png"), 1)
