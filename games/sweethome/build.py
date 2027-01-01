"""スウィートホームの素材を，手元の ROM の表から作る（撮影はしない）．
  tile.png … マスの絵（同じ絵は1枚にまとめ，横 64 枚）  map.png … 館の全体図（1マス 4 点）  art.png・art.js … 人・道具・仕掛け・敵・大写しの絵（kit.js の K.spr）と，
  window.SH＝部屋（マスの並び・出入り口・置いてある物）・道具・敵・文の表．並べ方（layout.json）だけは自分で決めた物"""
import json, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import gamelib
sys.modules.pop("romdata", None)
import romdata

# 置いてある物の絵：種類 → [動きの番号, 大きい番号の組か, 絵を切り出す部屋]
OBJ = {"man": (0x5A, 0, 0x2A), "butler": (0x65, 0, 0x2D), "ghost": (0x2C, 0, 0x01), "lady": (0x60, 0, 0x29), "maid": (0x30, 0, 0x2D), "note": (0x34, 0, 0x00), "bones": (0x36, 0, 0x03), "blood": (0x35, 0, 0x03), "shade": (0x37, 0, 0x00), "cat": (0x3C, 0, 0x34), "mouse": (0x40, 0, 0x34), "trap": (0x38, 0, 0x00),
       "rope": (0x46, 0, 0x00), "ropev": (0x4D, 0, 0x09), "wisp": (0x44, 0, 0x0D), "glass": (0x47, 0, 0x01), "doll": (0x48, 0, 0x00), "bigwisp": (0x49, 0, 0x0D), "boulder": (0x4B, 0, 0x0A), "bat": (0x4C, 0, 0x21), "armor": (0xD3, 0, 0x3D), "paper": (0x59, 0, 0x02), "statueg": (0x4E, 0, 0x38), "statueb": (0x4F, 0, 0x11), "statue53": (0x50, 0, 0x02), "knight": (0x50, 0, 0x42),
       "chaser": (0xCE, 0, 0x19), "logs": (0xD1, 0, 0x10), "diary": (0xD2, 0, 0x43), "cart": (0xDF, 0, 0x12), "boat": (0xD7, 0, 0x10), "yama": (0xDB, 0, 0x02), "gate": (0x70, 0, 0x15), "fire": (0x72, 0, 0x31), "ladder": (0x74, 0, 0x02), "water": (0x00, 1, 0x23), "statue": (0x1C, 1, 0x04), "statue2": (0x1E, 1, 0x0B), "flame": (0x1D, 1, 0x11)}
TYPE = {0x00: "man", 0x01: "butler", 0x02: "ghost", 0x03: "lady", 0x04: "maid", 0x05: "man", 0x06: "butler", 0x07: "note", 0x08: "bones", 0x09: "blood", 0x0A: "shade", 0x0B: "man", 0x0C: "cat", 0x0D: "mouse", 0x0E: "trap", 0x15: "rope", 0x16: "wisp", 0x17: "glass", 0x18: "doll", 0x19: "bigwisp", 0x1A: "boulder", 0x1B: "bat", 0x1C: "ropev", 0x1D: "paper",
        0x1E: "statueg", 0x1F: "statueb", 0x20: "knight", 0x21: "knight", 0x22: "chaser", 0x24: "logs", 0x25: "diary", 0x2C: "cart", 0x2D: "boat", 0x2E: "yama", 0x38: "lady", 0x39: "gate", 0x3A: "gate", 0x3F: "fire", 0x51: "statueb", 0x53: "statue53", 0x54: "ladder", 0x60: "water", 0x61: "statue", 0x62: "statue2", 0x63: "flame"}
# 戦いの絵に重なる，人物の側の絵：種類 → (動き, 大きい番号の組か)
FOE = {0x26: (0x52, 0), 0x27: (0x53, 0), 0x28: (0x54, 0), 0x29: (0x55, 0), 0x2A: (0x56, 0), 0x3B: (0x6D, 0), 0x3C: (0x6E, 0), 0x3D: (0x6F, 0), 0x40: (0xE6, 0), 0x41: (0xE7, 0), 0x42: (0xE8, 0), 0x45: (0xF3, 0), 0x46: (0xE9, 0), 0x47: (0xEB, 0), 0x48: (0xED, 0), 0x4E: (0xF4, 0), 0x50: (0xFA, 0), 0x57: (0x15, 1)}
CLOSE = {0x06: {0: 0x77, 1: 0x76, 2: 0x75}, 0x07: {0x14: 0xC0}, 0x0A: {}, 0x0E: {}, 0x0F: {}, 0x12: {0x0B: 0xB8}, 0x17: {}, 0x18: {5: 0x78}, 0x19: {}, 0x1A: {0x12: 0xC1, 0x13: 0xC2}, 0x1B: {}, 0x2F: {}, 0x2B: {}}
LOOK = {0x00, 0x01, 0x02, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0E, 0x18, 0x1D, 0x25, 0x2E, 0x3F}      # 読める・話せる物


def atlas(spr, path, width=512, colors=0):
    x = y = row = 0; pos = {}
    for n, q in sorted(spr.items(), key=lambda k: (-k[1].shape[0], k[0])):
        h, w = q.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    s = np.zeros((y + row + 1, width, 4), np.uint8)
    for n, q in spr.items(): x, y, w, h = pos[n]; s[y:y + h, x:x + w] = q if q.shape[2] == 4 else np.dstack([q, np.full(q.shape[:2], 255, np.uint8)])
    Image.fromarray(s).save(path, optimize=True); return pos


def trim(q):
    ys, xs = np.nonzero(q[..., 3]); return q[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(ys) else q[:1, :1]


def icon(R, i):
    T, y, at, _ = R.icon(i); P = romdata.RGB[np.array(R.objpal(0))]; o = np.zeros((16, 16, 4), np.uint8)
    for k, (dx, dy) in enumerate(((0, 0), (-8, 0), (0, -8), (-8, -8))):      # 右下・左下・右上・左上 の順
        d1 = 4 - k; dx, dy = [(v - 256 if v > 127 else v) for v in (R.u(10, 0xB9BD + d1), R.u(10, 0xB9C1 + d1))]; A = at[y + k]; b = T[k]; b = b[:, ::-1] if A & 0x40 else b; b = b[::-1] if A & 0x80 else b
        c = np.zeros((8, 8, 4), np.uint8); c[..., :3] = P[(A & 3) * 4:(A & 3) * 4 + 4][b]; c[..., 3] = (b > 0) * 255; o[8 + dy:16 + dy, 8 + dx:16 + dx] = c
    return o


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); R = romdata.Rom(gamelib.prg(rom)); LY = json.load(open(os.path.join(HERE, "layout.json"), encoding="utf-8")); rooms = {}; tiles = {}; pics = []; F = R.floor(); spr = {}; texts = {}
    def text(t):      # 同じ文に 番号が2つ付いていることがある（番地が同じ）．先に出た番号にそろえ，手帳の控えを1つにする
        at = R.w(12, 0x8000 + t * 2); same = next((k for k in texts if R.w(12, 0x8000 + k * 2) == at), None)
        if same is not None: return same
        texts[t] = R.text(t); return t
    def tid(q):
        k = q.tobytes()
        if k not in tiles: tiles[k] = len(pics); pics.append(q)
        return tiles[k]
    WX = max(v[0] + LY["area"][i][1] for i, v in enumerate(LY["pos"])); WY = max(v[1] + LY["area"][i][2] for i, v in enumerate(LY["pos"])); M = np.zeros((WY * 4, WX * 4, 4), np.uint8)
    for k, (ar, px, py, x0, y0, w, h) in LY["room"].items():
        r = int(k); C = R.cells(r)[y0:y0 + h, x0:x0 + w]; T = romdata.tile(R.chr(r)); P = romdata.RGB[np.array(R.pal(r))]; U = {}; D = []; S = []
        def pic(n): t, at = R.meta(n); c = P[(at >> 6) * 4:(at >> 6) * 4 + 4]; return c[np.vstack([np.hstack([T[t], T[(t + 2) & 255]]), np.hstack([T[(t + 1) & 255], T[(t + 3) & 255]])])], at & 63
        small = {}
        for n in C.flatten().tolist():
            if n not in U:
                q, kd = pic(n); U[n] = len(D); e = [tid(q), kd]; small[n] = np.asarray(Image.fromarray(q).resize((4, 4), Image.BOX))
                if R.bit(n) >= 0: q2, k2 = pic(R.alt(n)); e += [R.bit(n), tid(q2), k2]
                D.append(e)
        for n in C.flatten().tolist(): S.append(chr(0x30 + U[n] + (1 if 0x30 + U[n] >= 0x5C else 0)))
        X, Y = LY["pos"][ar]; X += px; Y += py
        for j in range(h):
            for i in range(w): M[(Y + j) * 4:(Y + j) * 4 + 4, (X + i) * 4:(X + i) * 4 + 4] = [*[0, 0, 0], 255]; M[(Y + j) * 4:(Y + j) * 4 + 4, (X + i) * 4:(X + i) * 4 + 4, :3] = small[int(C[j, i])]
        lim = R.u(13, 0xB622 + r + 1) - R.u(13, 0xB622 + r); ob = []
        for i, (t, x, y, v, z) in enumerate(R.objects(r)):
            e = [TYPE.get(t, ""), x, y, t, v if isinstance(v, int) else list(v) if v else 0]
            if t in (0x14, 0x11): e.append([z[0] >> 4, z[1] >> 4])
            elif i < lim and t in LOOK: n, _ = R.look(r, i); e.append(text(n) if n < 0x1BE else 0)
            ob.append(e)
        fr = []; p = R.w(13, 0xBA04 + r * 2)
        while R.u(13, p) != 0xFF: q = R.b(13, p, 4); x, y = romdata._xy(q[0], q[1]); fr.append([q[3], x, y, q[2] >> 4, q[2] & 15]); p += 4
        rooms[r] = {"a": ar, "X": X, "Y": Y, "x": x0, "y": y0, "w": w, "h": h, "d": D, "c": "".join(S), "e": R.exits(r), "o": ob, "f": fr, "z": R.zone(r)}
    n = len(pics); s = np.zeros((-(-n // 64) * 16, 1024, 3), np.uint8)
    for i, q in enumerate(pics): s[i // 64 * 16:i // 64 * 16 + 16, i % 64 * 16:i % 64 * 16 + 16] = q
    Image.fromarray(s).quantize(256, dither=0).save(os.path.join(a, "tile.png"), optimize=True); Image.fromarray(M).quantize(255, method=2, dither=0).save(os.path.join(a, "map.png"), optimize=True)
    for i in range(5, 0x48): spr["i%d" % i] = icon(R, i)
    for p in range(5):
        for d in range(4): spr["p%d%d" % (p, d)] = trim(R.person(p * 4 + d)); spr["q%d%d" % (p, d)] = trim(R.person(p * 4 + d, 1))
        spr["down%d" % p] = trim(R.person(0x90 + p * 4)); spr["fall%d" % p] = trim(R.person(0x7C + p * 4))
    for k, (an, hi, r) in OBJ.items(): spr[k] = trim(R.sprite(r, an, 0, 0x55 if hi else 0))
    for e in range(31):
        if e in (29, 30): o = R.closeup(0x2B if e == 29 else 0x2F)[0][0:112, 48:144]
        else:
            o = R.closeup(e - 24)[0] if e > 23 else R.foe(e)[0]; p = R.w(13, 0xAB01 + e * 2); L = []
            while R.u(13, p) != 0xFF:
                t, x, y = R.b(13, p, 3); p += 3
                if t == 0x56: L.append(([0x10, 0x11, 0x14, 0x12, 0x13][e - 0x18], 1, x, y))
                elif t in FOE: L.append((*FOE[t], x, y))
            o = R.overlay(o.copy(), *((32, 32) if e > 23 else (80, 48)), R.xchr(0x30 + e), R.objpal(0x90 + e if e < 24 else R.u(1, R.w(1, 0x8000) + e - 24)), L)
        spr["e%d" % e] = o
        if e > 23 and e < 29: x = (72, 60, 64, 64, 64)[e - 24]; spr["f%d" % (e - 24)] = o[48:112, x:x + 64]
    for c, ov in CLOSE.items():
        o, _ = R.closeup(c); r = R.u(1, R.w(1, 0x8000) + c); spr["c%d" % c] = R.overlay(o.copy(), 32, 32, R.xchr(c), R.objpal(r), [(ov[t], 0, x, y) for t, x, y in R.closespr(c) if t in ov])
    pos = atlas(spr, os.path.join(a, "art.png"), 1024)
    L = lambda a, n: list(R.b(14, a, n)); foes = []
    for e in range(31): q = R.enemy(e); foes.append([q["name"].replace("　", " "), q["hp"], q["df"], q["exp"], q["at"], q["rnd"], q["ghost"], q["act"]])
    miss = []
    for i in range(7):
        p = R.w(14, 0xBF1B + i * 2); k = R.u(14, p); v = L(p + 1, k); miss.append(round(sum(1 for z in v if z) / k, 3))
    esc = []
    for i in range(4): p = R.w(14, 0xBF4E + i * 2); k = R.u(14, p); v = L(p + 1, k); esc.append(round(sum(1 for z in v if not z) / k, 3))
    tool = {}
    for i in range(1, 0x34):
        t = R.tool(i)
        if t and 0xBF62 <= R.w(13, 0xBEF9 + i * 2) < 0xBFE0: tool[i] = [[z for z in t[0] if z < 128], t[1][0] | t[1][1] << 8 if i == 0xFF else t[1][0], 1 if any(z > 127 for z in t[0]) else 0]
    z = sorted({v for q in rooms.values() if q["z"] for v in q["z"][1] if v}); fres = [text(R.w(13, 0x8897 + i * 2)) for i in range(24)]; trig = [R.w(13, 0xB91A + 5 + i * 2) for i in range(108)]; trig = [text(t) if t < 0x1BE else t for t in trig]; [text(t) for t in (0x151, 0x14B, 0x055, 0x0AC)]
    bl = {r: [[*romdata.RGB[R.pal(r)[i]].tolist(), *romdata.RGB[c].tolist()] for i, c in ((6, 0x26), (7, 0x16)) + (((15, 0x16),) if r == 6 else ())] for r in (2, 6, 7)}
    D = {"blood": bl, "drop": list(R.b(13, 0x9DBD, 6)), "W": WX, "H": WY, "area": LY["area"], "pos": LY["pos"], "room": rooms, "item": [R.item(i).replace("　", " ") for i in range(0x48)], "floor": [[q[0], q[1], q[2], q[3], q[4], q[5]] for q in F], "foe": foes, "miss": miss, "esc": esc, "tool": tool, "zl": {v: R.zlist(v) for v in z}, "fres": fres, "trig": trig,
         "text": {t: [R.w(12, 0x8000 + t * 2), v] for t, v in texts.items()}, "lv": [L(0xBBDE, 20), L(0xBBB6, 20)], "pray": [[b * 256 + c for b, c in zip(L(0xBC1F, 20), L(0xBC0B, 20))], L(0xBC33, 20)], "need": [R.u(13, 0x99FB + i) + 1 for i in range(6)], "def": [L(0xBBF2, 5), L(0xBBF7, 5)], "wp": [L(0xBDC6, 20), L(0xBDDA, 20)],
         "hp": L(0xBC6F, 20), "pm": [b * 256 + c + 1 for b, c in zip(L(0xBC5B, 20), L(0xBC47, 20))], "ex": [b * 256 + c for b, c in zip(L(0xBC97, 20), L(0xBC83, 20))], "mus": [R.u(13, 0xB87A + i) for i in range(0x60)]}
    with open(os.path.join(a, "art.js"), "w", encoding="utf-8") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";window.SH=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
    print("部屋 %d，マスの絵 %d，文 %d" % (len(rooms), n, len(texts)))
