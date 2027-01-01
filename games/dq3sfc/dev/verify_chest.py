"""宝の表の確かめ： python3 games/dq3sfc/dev/verify_chest.py 地図の番号 [個数]
実際に歩いて（行ける所を1歩ずつ広げて）宝の前まで行き，調べて，下画面の表どおりの旗が立つかと，出たせりふを絵に残す"""
import json, os, sys
sys.argv, A = sys.argv[:1], sys.argv[1:]
import states as S
from PIL import Image
n = S.n; m = int(A[0]); lim = int(A[1]) if len(A) > 1 else 4
t = open(os.path.join(S.R, "dist/themes/DQ3SFC_Dq3SfcDS/assets/data.js"), encoding="utf-8").read(); D = json.loads(t[10:t.rindex("}") + 1])
S.base(S.LATE, 500, (14, 17, 18), ((166, 1), (167, 1), (168, 1))); assert S.warp(m); S.wr(0x7E98AF, 0, 0); k = "%d.%d" % tuple(D["num"][str(m)]); M = D["maps"][k]
def pos(): l = int(n.peek(0x7EC6E5)[0]) & 6; return (S.r16(0x7EC725) + S.r16(0x7E9A61 + l), S.r16(0x7EC765) + S.r16(0x7E9A81 + l))
def here(): return S.r16(0x7E99F9) == m
DIR = {"up": (0, -2), "down": (0, 2), "left": (-2, 0), "right": (2, 0)}; st = {pos(): n.save_state()}; todo = [pos()]; I = []; ok = ng = 0
want = {(round(2 * (c[0] + M["x"])), round(2 * (c[1] + M["y"]))): c for c in M["tr"] if c[3] != "n"}; done = set()
def flag(i): return int(n.peek(0x7E353A + (i >> 3))[0]) >> (i & 7) & 1
for p in todo:
    if len(done) >= lim or len(st) > 4000: break
    for d, v in DIR.items():
        q = (p[0] + v[0], p[1] + v[1]); c = want.get(q)
        if c and q not in done:
            n.load_state(st[p]); n.hold(d); n.run(8); n.pad = 0; n.run(12); b = flag(c[2]); im = []
            for _ in range(5): S.go("l:5:45"); im.append(Image.fromarray(n.frame.copy()))
            a = flag(c[2]); name = D["items"][c[4]] if c[3] == "i" else "%s %s" % (c[3], c[4]); print(q, "旗", c[2], b, "→", a, name, "種類", c[5])
            if a and not b: ok += 1; done.add(q); I += im[1:4]
            else: ng += 1; I += im[1:4] if ng < 3 else []
        if q in st: continue
        n.load_state(st[p]); n.hold(d); n.run(18); n.pad = 0; n.run(6); r = pos()
        if here() and r != p and r not in st: st[r] = n.save_state(); todo.append(r)
print("歩いた所", len(st), "表どおり", ok, "立たない（向きちがい・カギなど）", ng)
if I:
    w, h = I[0].size; o = Image.new("RGB", (w * 3, h * (len(I) // 3)))
    for i, x in enumerate(I): o.paste(x, (i % 3 * w, i // 3 * h))
    o.save(os.path.join(S.C, "chest_%d.png" % m))
