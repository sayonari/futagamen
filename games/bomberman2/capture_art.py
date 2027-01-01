"""下画面で使う絵をゲームの画面から切り出す（ほとんどの絵は圧縮されていて ROM から直接は取れないため．ほかのアイテムの絵は圧縮されていないので build.py が ROM から作る）． python3 games/bomberman2/capture_art.py
エリアと面の番号を書いて面を始め，敵（16種），ボンバーマン，爆弾と火力のアイテム，6つのエリアの床・壁の絵を，人物の表（$0700）と絵のメモリから写す
出力 .cache/bomberman2/art/<名前>.png（ROM 由来の絵なので git には入れない）"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from nesrun import Nes, ROOT
GID = "bomberman2"; OUT = os.path.join(ROOT, ".cache", GID, "art"); Z = 0x0E if gamelib.game(GID).get("tag") == "us" else 0
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = [tuple(int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)) for i in range(64)]
TOTAL = [0]
class Nes(Nes):
    def run(self, k=1): TOTAL[0] += k; super().run(k)


TYPE = {0: (0, 0), 1: (1, 0), 2: (0, 2), 3: (1, 2), 4: (2, 0), 5: (2, 3), 6: (4, 6), 7: (0, 1), 8: (0, 3), 9: (1, 2), 10: (1, 0), 11: (2, 0), 12: (3, 0), 13: (3, 0), 14: (4, 0), 15: (4, 0)}       # 敵の種類 → 出る面


def enter(n, st, a, s, lim=300):
    n.load_state(st); n.poke(0x3D + Z, a); n.poke(0x3E + Z, s)
    for _ in range(lim):
        n.run(10)
        if n.ram[0x31] == 1 and n.ram[0x8E + Z] == 1: break
    assert n.ram[0x3D + Z] == a and n.ram[0x3E + Z] == s and n.ram[0x31] == 1
    n.run(20)          # 明るくなるまで


def chr_(n): c = np.frombuffer(bytes(n.vpeek(0, 0x2000)), np.uint8).reshape(512, 2, 8, 1); b = np.unpackbits(c, axis=3); return (b[:, 0] + b[:, 1] * 2).astype(np.uint8)


def spr(n, x, y):
    """(x, y) を中心に 16×16 の人物"""
    T = chr_(n); P = [int(v) & 63 for v in n.vpeek(0x3F10, 16)]; q = n.ram[0x700:0x800].reshape(64, 4); im = np.zeros((24, 24, 4), np.uint8)
    for s in q[::-1]:
        sx, sy = int(s[3]) - x + 12, int(s[0]) + 1 - y + 12
        if 0 <= sx <= 16 and 0 <= sy <= 16:
            m = T[int(s[1])]; m = m[:, ::-1] if s[2] & 64 else m; m = m[::-1] if s[2] & 128 else m
            for v in (1, 2, 3): im[sy:sy + 8, sx:sx + 8][m == v] = RGB[P[(s[2] & 3) * 4 + v]] + (255,)
    ys, xs = np.nonzero(im[..., 3])
    return None if len(ys) < 50 else im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def cell(n, r, c):
    nt = n.vpeek(0x2000, 0x400); x, y = 2 * c + 2, 2 * r + 6; a = int(nt[960 + (y >> 2) * 8 + (x >> 2)]) >> ((y & 2) * 2 + (x & 2)) & 3; return tile(n, [int(nt[(y + k // 2) * 32 + x + k % 2]) for k in range(4)], a, True)


def tile(n, t, a=0, full=False):
    T = chr_(n); P = [int(v) & 63 for v in n.vpeek(0x3F00 + a * 4, 4)]; P[0] = int(n.vpeek(0x3F00, 1)[0]) & 63; m = np.vstack([np.hstack([T[256 + t[0]], T[256 + t[1]]]), np.hstack([T[256 + t[2]], T[256 + t[3]]])]); im = np.zeros((16, 16, 4), np.uint8)
    for v in range(4): im[m == v] = RGB[P[v]] + (255 if v or full else 0,)
    return im


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); n = Nes(game=GID); n.run(200); S = lambda k, im: Image.fromarray(im).save(os.path.join(OUT, k + ".png"))
    keep = []                                   # 面の番号を書いて好きな面を始められる状態を探す（絵も読み込み直される所．あとの物から試す）
    while n.ram[0x31] != 1:
        n.hold("start"); n.run(5); n.pad = 0
        for _ in range(12): n.run(10); keep.append(n.save_state())
        assert len(keep) < 200
    for st in keep[::-1]:
        try: enter(n, st, 0, 0, 90); a = bytes(n.vpeek(0, 0x1000)); enter(n, st, 2, 0, 90)
        except AssertionError: continue
        if n.ram[0x55D if Z else 0x55B] == 1 and n.peek(0x625A, 10).max() == 11 and a != bytes(n.vpeek(0, 0x1000)): break
    else: raise AssertionError("面を選べる状態が見つかりません")
    edges = lambda q: int((np.abs(np.diff(q.astype(int), axis=1)).sum(2) > 60).sum()) + q.shape[0] * q.shape[1] // 8          # 顔が見えている（細かい）絵を選ぶ
    for t, p in TYPE.items():
        enter(n, st, *p); w = n.peek(0x6250, 20); i = [k for k in range(10) if w[k] == 1 and w[10 + k] == t][0]; best = None
        for k in range(10):                    # 重ならないように，1ぴきだけ残す
            if k != i: n.wpoke(0x6250 + k, 0)
        for f in range(1500):
            n.run(1); n.poke(0x8E + Z, 1); x = int(n.peek(0x6264 + i)[0]) + 256 * int(n.peek(0x626E + i)[0]); y = int(n.peek(0x6278 + i)[0])
            if f % 8 or f < 16 or not 20 < x < 236 or abs(x - 24) + abs(y - 24) < 40: continue
            im = spr(n, x + 8, y + 32)
            if im is not None and im.shape[0] <= 16 and im.shape[1] <= 16 and (best is None or edges(im) > edges(best)): best = im
            if best is not None and f > 360: break
        assert best is not None, t; S("e%d" % t, best)
    enter(n, st, 0, 0); im = None
    while im is None: n.run(1); im = spr(n, 32, 24 + 29)
    S("bomber", im); S("bomb", tile(n, (0x60, 0x61, 0x70, 0x71))); S("fire", tile(n, (0x62, 0x63, 0x72, 0x73)))
    for a in range(6):
        enter(n, st, a, 0); b = n.peek(0x6314, 352).reshape(11, 32)[:, :13]
        for k, v in (("floor", 0), ("soft", 0x20), ("hard", 0x40)): r, c = [q for q in np.argwhere(b == v) if tuple(q) != (0, 0) and not any(abs(int(n.peek(0x6264 + i)[0]) - q[1] * 16 - 8) < 16 for i in range(10))][0]; S("%s%d" % (k, a), cell(n, r, c))
    print("始める状態", keep.index(st), "コマ", TOTAL[0])
