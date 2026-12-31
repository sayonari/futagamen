"""「カエルの為に鐘は鳴る」の素材．どれも手元の ROM から作る（dist/ にだけ置く．取り出しは kaerurom.py）
  assets/a0.png〜a15.png … 場所 16 か所の全体図（部屋 160×128 をつないだ物．色は自分で付けた）
  assets/alt.png … 話が進むと変わる部屋／ assets/data.js … 部屋，宝箱，敵の強さの表／ assets/font.png … ゲームの字"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import kaerurom as K, kaerunames as N
def tl(b): a = np.frombuffer(bytes(b), np.uint8).reshape(-1, 8, 2); return np.unpackbits(a[:, :, 0, None], axis=2) | np.unpackbits(a[:, :, 1, None], axis=2) << 1


def build(g, theme, rom):
    r = K.Rom(rom); out = os.path.join(theme, "assets"); keys = list(N.TONE); pal = [int(v[i:i + 2], 16) for k in keys for v in N.TONE[k].split() for i in (0, 2, 4)] + [16, 24, 20]; VOID = len(keys) * 4
    rest = r.common(); cache = {}
    def cells(st, cs):
        if (st, cs) not in cache:
            q = tl(r.gfx(st, cs, rest)); B = r.blocks(st, cs); n = r.r[0x34FC + st]; o = np.zeros((256, 16, 16), np.uint8)
            for b in range(256): t = B[b]; o[b] = np.block([[q[t[0]], q[t[1]]], [q[t[2]], q[t[3]]]]) + keys.index(N.mat(st, cs, b, b < n)) * 4
            cache[st, cs] = o
        return cache[st, cs]
    def room(st, i, cs):
        L = r.layout(i)[:8]; q = cells(st, cs)[L]; m = np.isin(L, [0, 0x39, 0x3A, 0x3B, 0x41, 0x42, 0x43])
        if st == 1 and np.isin(L, [0x39, 0x3A, 0x3B, 0x41, 0x42, 0x43]).any(): q[m] = q[m] % 4 + keys.index("a") * 4      # 雲のある部屋は空の色に
        return q.transpose(0, 2, 1, 3).reshape(128, 160)
    def save(a, f): im = Image.fromarray(a); im.putpalette(pal); im.save(os.path.join(out, f), optimize=True)
    D = {"area": [], "alt": [], "item": N.ITEM, "sign": N.SIGN, "foe": {}}; alts = []
    for a in range(16):
        A = r.area(a); im = np.full((A["h"] * 128, A["w"] * 160), VOID, np.uint8); ch = []; seen = set()
        for (x, y), v in r.rooms(a).items():
            if not r.ok(v): continue
            for k, (c, i, p) in enumerate(v):
                d = r.parts(a, p); cs = 0 if d["cs"] == 0x7F else d["cs"]; q = room(A["set"], i, cs)
                if not k: im[y * 128:y * 128 + 128, x * 160:x * 160 + 160] = q
                else: D["alt"].append([a, x, y, c, len(alts)]); alts.append(q)
                for o in d["ob"]:
                    if o[1] == 0x21 and o[4] != 0x26 and (o[5] < 0x80 or o[5] == 0xFF) and (o[2], o[3], o[5], x, y) not in seen: seen.add((o[2], o[3], o[5], x, y)); ch.append([x, y, o[2], o[3], o[4], o[5]])
        save(im, "a%d.png" % a); D["area"].append([N.AREA[a], A["w"], A["h"], A["side"], ch])
    m = (len(alts) + 7) // 8; im = np.full((m * 128, 1280), VOID, np.uint8)
    for k, q in enumerate(alts): im[k // 8 * 128:k // 8 * 128 + 128, k % 8 * 160:k % 8 * 160 + 160] = q
    save(im, "alt.png")
    for i in K.FOE: e = r.foe(i); D["foe"][i] = [e["pw"], e["sp"], e["df"], e["fst"], e["hp"]]
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.KR=" + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n"); print("宝箱 %d，変わる部屋 %d" % (sum(len(a[4]) for a in D["area"]), len(alts)))
