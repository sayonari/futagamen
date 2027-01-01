"""6 つの面の絵と，出てくる敵の台本をゲーム自身から作る（ROM 由来の絵なので git には入れない）． python3 games/salamander/capture_stages.py
面の番号（$30）と面クリアの印（$4F）を書いて始め，復活のあとの やられない時間（$74）を書き足しながら，何もしないで終わりまで流す．
背景＝同じ場所の絵を 6 コマおきに重ねて，いちばん多かった色（人物は動くので消える）．敵＝物の表（$0312＋番号 絵（0＝見えない），$04F4＋番号 かたさ，$035C 横，$0337 縦）に現れた時の場所と，画面の中に入ったときの絵（種類の番地は見つけていないので，絵で見分ける）
横の面は横長，縦の面（2・4・6）は縦長（上が先）．出力 .cache/salamander/stages/s0〜5.png，men.png，b0〜5.png（ボス），data.json"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
OUT = os.path.join(ROOT, ".cache", "salamander", "stages"); H = 200; W = 11500
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = [tuple(int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)) for i in range(64)]
SLOT = range(3, 19)
def inv(n): n.poke(0x74, 0x60); n.poke(0x34, 3)


def men(n):
    """人物の表を，くっついた物ごとの絵にする → [(x, y, 絵)]"""
    big = 16; c = np.frombuffer(bytes(n.vpeek(0, 0x2000)), np.uint8).reshape(512, 2, 8, 1); b = np.unpackbits(c, axis=3); T = (b[:, 0] + b[:, 1] * 2).astype(np.uint8); P = [int(v) & 63 for v in n.vpeek(0x3F10, 16)]; q = n.ram[0x200:0x300].reshape(64, 4)
    L = [(int(s[3]), int(s[0]) + 1, int(s[1]), int(s[2])) for s in q if s[0] < 0xC4 and s[3] < 0xF9]; G = []
    for s in L:
        m = [g for g in G if any(abs(s[0] - t[0]) <= 8 and abs(s[1] - t[1]) <= big for t in g)]; g = [s]
        for k in m: g += k; G.remove(k)
        G.append(g)
    out = []
    for g in G:
        x0, y0 = min(s[0] for s in g), min(s[1] for s in g); w, h = max(s[0] for s in g) + 8 - x0, max(s[1] for s in g) + big - y0
        if w > 64 or h > 64: continue
        im = np.zeros((h, w, 4), np.uint8)
        for x, y, t, a in sorted(g, key=lambda s: -L.index(s)):
            m = np.vstack([T[(t & 1) * 256 + (t & 254)], T[(t & 1) * 256 + (t & 254) + 1]]); m = m[:, ::-1] if a & 64 else m; m = m[::-1] if a & 128 else m
            for v in (1, 2, 3): im[y - y0:y - y0 + 16, x - x0:x - x0 + 8][m == v] = RGB[P[(a & 3) * 4 + v]] + (255,)
        out.append((x0, y0, im))
    return out


def enter(n, st, s):
    n.load_state(st); n.run(1)
    if s:
        a = min(s, 4); n.poke(0x30, a - 1); n.poke(0x4F, 1)
        for _ in range(3000):
            inv(n); n.run(1)
            if n.ram[0x30] == a: break
        n.poke(0x30, s)                     # 6 面は，5 面へ進むときに番号を書きかえて始める
        for _ in range(3000):
            inv(n); n.run(1)
            if n.ram[0x2C] == 3 and n.ram[0x45] < 20: break
    assert n.ram[0x30] == s and n.ram[0x2C] == 3, s


def equip(n):
    for a, v in ((0x70, 4), (0x76, 2), (0x66, 3), (0x7A, 3), (0x80, 1), (0x81, 1), (0x82, 1), (0x83, 2), (0x84, 1), (0x85, 0), (0x72, 5)): n.poke(a, v)


def aim(q, f, s):
    """いちばん近い高さ（縦の面は横）の敵に合わせて撃つ"""
    px, py = int(q[0x35C]), int(q[0x337]); up = s & 1
    T = [(int(q[0x35C + i]), int(q[0x337 + i])) for i in SLOT if q[0x312 + i] and 8 < q[0x35C + i] < 245 and 8 < q[0x337 + i] < 195]; T = [t for t in T if (t[1] < py - 10 if up else t[0] > px + 10)]
    k = ["b"] if f & 2 else []
    if T and up: d = min((t[0] - px for t in T), key=abs); k += ["right"] if d > 4 else ["left"] if d < -4 else []
    elif T: d = min((t[1] - py for t in T), key=abs); k += ["down"] if d > 4 else ["up"] if d < -4 else []
    elif s == 0: k += ["down"] if py < 95 else ["up"] if py > 105 else []
    if up and py < 160: k.append("down")
    if not up and px > 60: k.append("left")
    return k


def stage(n, st, s, icons):
    enter(n, st, s); up = s & 1; A = np.zeros((W, 256, 3) if up else (240, W, 3), np.uint8); C = np.zeros(A.shape[:2], np.int16); births = []; prev = np.zeros(37, int); top = -1; stop = f = t0 = 0; cur = {}; was = {}; best = None; gate = []; shoot = False
    while f < 26000:
        inv(n)
        if shoot: n.hold(*aim(n.ram, f, s))
        n.run(1); f += 1; q = n.ram; x = int(q[0x45]) * (240 if up else 256) + int(q[0x44]); v = x - top
        if v > 600: v = 0                      # 場面の切りかわりで一瞬だけ大きい値になる
        if v > 0: top = x; stop = 0
        else: stop += 1
        if q[0x30] != s or stop > (2700 if s == 0 else 4200): break
        if stop > 130 and not shoot: shoot = True; gate.append(top); equip(n)       # 先へ進まなくなったら（大物を倒すまで止まる所），装備を書いて撃つ
        if shoot and stop == 0 and top > gate[-1] + 300 and s != 5: shoot = False; n.pad = 0
        t = q[0x312:0x312 + 37].astype(int); G = None
        for i in SLOT:
            ox, oy = int(q[0x35C + i]), int(q[0x337 + i])
            if t[i] in (8, 9, 10): t[i] = 0      # カプセル
            if t[i] and (not prev[i] or i not in was or abs(was[i][0] - ox) + abs(was[i][1] - oy) > 24) and stop < 3: cur[i] = [top, ox, oy, None, int(q[0x4F4 + i])]; births.append(cur[i])
            was[i] = (ox, oy)
            if t[i] and cur.get(i) and cur[i][3] is None and 8 < ox < 246 and 6 < oy < 194: cur[i][3] = "%d_%d" % (s, t[i])
            if t[i] and f % 5 == 0 and not shoot and 16 < ox < 236 and 14 < oy < 186:
                if G is None: G = men(n)
                for x0, y0, im in G:
                    d = abs(x0 + im.shape[1] / 2 - ox) + abs(y0 + im.shape[0] / 2 - oy)
                    if d < 13 and (im[..., 3] > 0).sum() > 60: e = icons.setdefault("%d_%d" % (s, t[i]), {}).setdefault(im.tobytes() + bytes(im.shape[:2]), [0, im]); e[0] += 1; break
        prev = t
        if shoot and stop > 60 and f % 25 == 0 and top > gate[-1] - 9 and (s == 5 or stop > 130):
            F = n.frame[:H].copy(); ok = q[0x324] == 1 and q[0x506] > 0
            for x0, y0, im in men(n):            # 自機・弾・オプション（小さい絵）を消して，ボスだけにする
                if im.shape[0] * im.shape[1] <= 24 * 32: a = F[max(0, y0):y0 + im.shape[0], x0:x0 + im.shape[1]]; a[im[:a.shape[0], :a.shape[1], 3] > 0] = 0
            v2 = int((F.sum(2) > 60).sum()); lim = 99999 if s == 5 else 12000; ok = ok and (s == 5 or (F[:10].sum(2) > 60).sum() < 40)
            if ok and v2 < lim and (best is None or v2 > best[0] or top > best[2] + 200): best = (v2, F, top, [int(q[0x36E]), int(q[0x349])])
        if stop < 3 and v >= 0 and (f % 6 == 0 or v > 1 or top > 24 * 240 and s == 5 and f % 2 == 0):
            F = n.frame[:H]; x = top
            if up: y = W - H - x; a, c = A[y:y + H], C[y:y + H]
            else: a, c = A[:H, x:x + 256], C[:H, x:x + 256]
            same = (a == F).all(2); new = (c == 0) & ~same; a[new] = F[new]; c[new] = 1; c[same] += 1; c[~same & ~new] -= 1
    im = A[W - H - top:] if up else A[:H, :top + 256]; Image.fromarray(im).quantize(48, method=Image.Quantize.MEDIANCUT).save(os.path.join(OUT, "s%d.png" % s), optimize=True); n.pad = 0
    if best: Image.fromarray(best[1]).quantize(48, method=Image.Quantize.MEDIANCUT).save(os.path.join(OUT, "b%d.png" % s), optimize=True)
    pick(icons, s); return top, births, f, gate, best[3]


def pick(icons, s):
    """同じ絵の番号で何度も撮った中から，よく出て，ほかの物と重なっていない（小さい）絵を選ぶ"""
    for k in [k for k in icons if k.startswith("%d_" % s)]: top = max(e[0] for e in icons[k].values()); icons[k] = min((e for e in icons[k].values() if e[0] >= top * .25), key=lambda e: e[1].shape[0] * e[1].shape[1])[1]


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); n = Nes(game="salamander"); n.run(200); n.press("start", 5, 10); n.run(400); st = n.save_state(); data = {"len": [], "wave": []}; icons = {}; tot = 0
    for s in range(6):
        end, b, f, gate, core = stage(n, st, s, icons); W2 = []; tot += f; data.setdefault("gate", []).append(gate); data.setdefault("core", []).append(core)
        for x, ox, oy, t, hp in b:          # 続けて出る同じ絵の敵は，1つの隊にまとめる
            if t not in icons: continue
            e = next((e for e in W2[::-1][:6] if e[5] == hp and abs(icons[e[3]].shape[0] - icons[t].shape[0]) < 9 and abs((e[1] if s & 1 else e[2]) - (ox if s & 1 else oy)) < 18 and x - e[6] < 48), None)
            if e: e[4] += 1; e[6] = x
            else: W2.append([x, ox, oy, t, 1, hp, x])
        data["len"].append(end); data["wave"].append([e[:6] for e in W2]); print("面", s + 1, "長さ", end, "コマ", f, "止まる所", gate, "敵の隊", len(W2), "かたさ", sorted({e[5] for e in W2}), flush=True)
    used = {e[3] for w in data["wave"] for e in w}; icons = {k: im for k, im in icons.items() if k in used}
    for s in (0, 1):                        # 自機（横・縦）とカプセル
        enter(n, st, s); n.hold("right" if s == 0 else "b"); n.run(8); n.pad = 0; L = {}
        for _ in range(60):
            inv(n); n.run(1)
            for x0, y0, im in men(n):
                if abs(x0 + im.shape[1] / 2 - int(n.ram[0x35C])) < 10 and abs(y0 + im.shape[0] / 2 - int(n.ram[0x337])) < 10 and im.shape[1] * im.shape[0] > 200: e = L.setdefault(im.tobytes() + bytes(im.shape[:2]), [0, im]); e[0] += 1
        icons["p%d" % s] = max(L.values(), key=lambda e: e[0])[1]
    enter(n, st, 0); equip(n); f = 0; L = {}
    while f < 1500 and len(L) < 1:
        inv(n); n.hold(*aim(n.ram, f, 0)); n.run(1); f += 1
        for i in SLOT:
            if n.ram[0x312 + i] == 8 and 90 < n.ram[0x35C + i] < 236:
                for x0, y0, im in men(n):
                    if abs(x0 + im.shape[1] / 2 - int(n.ram[0x35C + i])) < 8 and abs(y0 + im.shape[0] / 2 - int(n.ram[0x337 + i])) < 8 and max(im.shape[:2]) < 20: L[0] = im
    icons["cap"] = L[0]; n.pad = 0
    x = y = row = 0; P = {}; S = np.zeros((1400, 512, 4), np.uint8)
    for k in sorted(icons, key=lambda k: -icons[k].shape[0]):
        h, w = icons[k].shape[:2]
        if x + w > 512: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = icons[k]; P[k] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(OUT, "men.png"), optimize=True); data["men"] = P; json.dump(data, open(os.path.join(OUT, "data.json"), "w")); print("コマ", tot + 6 * 400)
