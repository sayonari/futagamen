"""面の絵と，出てくる敵の台本をゲーム自身から作る（ROM 由来の絵なので git には入れない）． python3 games/parodius/capture_stages.py
面の番号（$81）を書いて始め，当たっても やられない印（$5B＝1）を立て，スクロールの端数（$62＝$FF）を毎コマ書いて 1 コマ 1 ドットで進める．
背景＝同じ場所の絵を 6 コマおきに重ねて，いちばん多かった色（人物は動くので消える）．敵＝物の表（$6500＋番号 種類，$6260 横，$62C0 縦）に現れた時の場所と種類．
出力 .cache/parodius/stages/s0〜8.png（高さ 204 の横長．縦にも動く面は，そこを通るときに見える高さで切る），men.png，data.json"""
import json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT, default_rom
OUT = os.path.join(ROOT, ".cache", "parodius", "stages"); H = 204; W = 5400
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = [tuple(int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)) for i in range(64)]
SKIP = {0, 1, 2, 3, 4, 7}          # 品・爆発・弾・出す係


CHR = open(default_rom("parodius"), "rb").read()[16 + 0x20000:]
BANK = lambda q: list(q[0x87:0x8B]) + list(q[0x83:0x87])          # 絵の 1KB ずつの切り替え（$83〜$86 背景，$87〜$8A 人物）の控え


def men(n):
    """人物の表（8×16）を，くっついた物ごとの絵にする → [(x, y, 絵)]"""
    c = np.frombuffer(b"".join(CHR[int(v) * 1024:int(v) * 1024 + 1024] for v in BANK(n.ram)), np.uint8).reshape(512, 2, 8, 1); b = np.unpackbits(c, axis=3); T = (b[:, 0] + b[:, 1] * 2).astype(np.uint8); P = [int(v) & 63 for v in n.vpeek(0x3F10, 16)]; q = n.ram[0x200:0x300].reshape(64, 4)
    L = [(int(s[3]), int(s[0]) + 1, int(s[1]), int(s[2])) for s in q if s[0] < 0xC4 and s[3] < 0xF9]; G = []
    for s in L:
        m = [g for g in G if any(abs(s[0] - t[0]) <= 8 and abs(s[1] - t[1]) <= 16 for t in g)]; g = [s]
        for k in m: g += k; G.remove(k)
        G.append(g)
    out = []
    for g in G:
        x0, y0 = min(s[0] for s in g), min(s[1] for s in g); w, h = max(s[0] for s in g) + 8 - x0, max(s[1] for s in g) + 16 - y0
        if w > 64 or h > 64: continue
        im = np.zeros((h, w, 4), np.uint8)
        for x, y, t, a in sorted(g, key=lambda s: -L.index(s)):
            m = np.vstack([T[(t & 1) * 256 + (t & 254)], T[(t & 1) * 256 + (t & 254) + 1]]); m = m[:, ::-1] if a & 64 else m; m = m[::-1] if a & 128 else m
            for v in (1, 2, 3): im[y - y0:y - y0 + 16, x - x0:x - x0 + 8][m == v] = RGB[P[(a & 3) * 4 + v]] + (255,)
        out.append((x0, y0, im))
    return out


def boss(n, s):
    """止まったあと（ボス）の写真：絵の多いコマを1枚選ぶ"""
    best = None
    for k in range(1500):
        n.poke(0x5B, 1); n.poke(0x80, 3); n.run(1)
        if k % 25 == 0: F = n.frame[:H].copy(); v = int((F[:, 90:].sum(2) > 60).sum()) if s else int((np.abs(F[:150, 90:].astype(int) - F[100, 100]).sum(2) > 60).sum()); best = (v, F) if best is None or v > best[0] else best
    return best[1]


def stage(n, st, s, icons):
    n.load_state(st); n.run(1); n.hold("a"); n.run(5); n.pad = 0
    for k in range(900):
        if n.ram[0x44] < 2: n.poke(0x81, s)
        n.poke(0x5B, 1); n.run(1)
        if k > 200 and n.ram[0x44] == 2 and n.ram[0x60] < 0x80: break
    A = np.zeros((900, W, 3), np.uint8); C = np.zeros((900, W), np.int16); cam = {}; births = []; prev = np.zeros(48, int); last = -1; stop = f = 0; cand = {}
    while f < 9200 and stop < 200:
        n.poke(0x5B, 1); n.poke(0x80, 3); n.poke(0x62, 0xFF); n.run(1); f += 1; q = n.ram; x = int(q[0x60]) * 256 + int(q[0x61]); y = int(q[0x63]) * 240 + int(q[0x64]); stop = stop + 1 if x == last else 0; last = x
        if x > W - 300 or y > 900 - H or int(q[0x81]) != s: break
        cam.setdefault(x // 8, y); o = n.peek(0x6200, 0x600)
        t = (o[0x300:0x330] & 0x7F).astype(int)
        for i in range(0x1C, 0x30):
            if t[i] != prev[i] and t[i] not in SKIP and not (t[i] == 17 and s == 8): births.append([x, int(o[0x60 + i]), int(o[0xC0 + i]), int(t[i])])
        prev = t
        if f % 6 == 0:
            F = n.frame[:H]; a, c = A[y:y + H, x:x + 256], C[y:y + H, x:x + 256]; same = (a == F).all(2); new = (c == 0) & ~same; a[new] = F[new]; c[new] = 1; c[same] += 1; c[~same & ~new] -= 1
        if f % 11 == 0:
            G = None
            for i in range(0x1C, 0x30):
                k = int(t[i]); ox, oy = int(o[0x60 + i]), int(o[0xC0 + i])
                if k in SKIP or not 24 < ox < 228 or not 16 < oy < 190: continue
                if G is None: G = men(n)
                for x0, y0, im in G:
                    d = abs(x0 + im.shape[1] / 2 - ox) + abs(y0 + im.shape[0] / 2 - oy)
                    if d < 14 and (im[..., 3] > 0).sum() > 30:
                        b = im.tobytes() + bytes(im.shape[:2]); e = cand.setdefault(k, {}).setdefault(b, [0, d, im]); e[0] += 1
    end = last; w = min(W, end + 256) & ~7; flat = np.zeros((H, w, 3), np.uint8); keys = sorted(cam)
    for cx in range(0, w, 8):
        k = min(max(cx // 8 - 16, keys[0]), keys[-1])
        while k not in cam: k -= 1
        flat[:, cx:cx + 8] = A[cam[k]:cam[k] + H, cx:cx + 8]
    Image.fromarray(flat).quantize(64, method=Image.Quantize.MEDIANCUT).save(os.path.join(OUT, "s%d.png" % s), optimize=True)
    for k, d in cand.items(): top = max(e[0] for e in d.values()); icons["%d_%d" % (s, k)] = min((e for e in d.values() if e[0] >= top * .3), key=lambda e: (min(e[2].shape[:2]) < 12, e[2].shape[0] * e[2].shape[1], e[1]))[2]
    Image.fromarray(boss(n, s)).quantize(48, method=Image.Quantize.MEDIANCUT).save(os.path.join(OUT, "b%d.png" % s), optimize=True)
    return end, births, f


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); n = Nes(game="parodius"); n.run(200); n.press("start", 5, 200); n.press("a", 5, 200); n.press("right", 5, 30); n.press("a", 5, 100); st = n.save_state(); data = {"len": [], "wave": []}; icons = {}
    for s in range(9):
        end, b, f = stage(n, st, s, icons); W2 = []
        for x, ox, oy, t in b:          # 続けて出る同じ敵は，1つの隊にまとめる
            e = next((e for e in W2[::-1][:8] if e[3] == t and abs(e[2] - oy) < 14 and x - e[5] < 40 and (e[1] < 30) == (ox < 30)), None)
            if e: e[4] += 1; e[5] = x
            else: W2.append([x, ox, oy, t, 1, x])
        data["len"].append(end); data["wave"].append([e[:5] for e in W2 if "%d_%d" % (s, e[3]) in icons]); print("面", s, "長さ", end, "コマ", f, "敵の隊", len(data["wave"][-1]), "種類", sorted({e[3] for e in W2}), "絵の無い種類", sorted({e[3] for e in W2 if "%d_%d" % (s, e[3]) not in icons}), flush=True)
    names = sorted(icons); x = y = row = 0; P = {}; S = np.zeros((1400, 512, 4), np.uint8)
    for k in sorted(names, key=lambda k: -icons[k].shape[0]):
        h, w = icons[k].shape[:2]
        if x + w > 512: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = icons[k]; P[k] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(OUT, "men.png"), optimize=True); data["men"] = P; json.dump(data, open(os.path.join(OUT, "data.json"), "w")); print("全部のコマ", n.frames)
