"""ポケットモンスター 金・銀・クリスタルの素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/data.js  … ポケモン・わざ・相性・地図・野生・つり・頭突きの木・きのみ・道具の表（取り出しは gen2.py）
  assets/mons.png … ポケモンの絵 251 体（56×56 を 60 ドットおきに 16 列．カラーの本物の色．外側は透明）
  assets/font.png … ゲームの字
3 本で同じ物を使う（銀・クリスタルのフォルダの物は，ここへのつなぎ）"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import gamelib, gen2
from gen1 import outside, world


def build(g, theme, rom):
    r = gen2.Rom(rom, g["crc"]); out = os.path.join(theme, "assets"); b64 = lambda b: base64.b64encode(bytes(b)).decode(); mons = r.mons(); r.dims = {m["dex"]: m["dim"] for m in mons}; maps = r.maps(); lands = r.lands(1 + max(m["land"] for m in maps.values())); at = world(maps, (24, 4)); G, W = r.wild(); HB, SETS = r.headbutt(); gy = r.GYMS; ids = sorted(maps); ix = {m: i for i, m in enumerate(ids)}
    c5 = lambda v: [(v & 31) * 255 // 31, (v >> 5 & 31) * 255 // 31, (v >> 10 & 31) * 255 // 31]; sheet = np.zeros((60 * 16, 60 * 16, 4), np.uint8)
    for m in mons:
        a = r.pic(m["dex"]); h, w = a.shape; o = r.at("pal") + m["dex"] * 8; pal = np.array([[255] * 3, c5(r.w(o)), c5(r.w(o + 2)), [0] * 3], np.uint8); y, x = divmod(m["dex"] - 1, 16); y = y * 60 + 58 - h; x = x * 60 + 2 + (56 - w) // 2; q = sheet[y:y + h, x:x + w]; q[..., :3] = pal[a]; q[..., 3] = ~outside(a) * 255
    Image.fromarray(sheet).save(os.path.join(out, "mons.png"), optimize=True)
    gl = r.glyphs(); gamelib.font_png([gl[i] for i in range(128)], os.path.join(out, "font.png"))
    D = {"ver": r.A["ver"], "gen": 2, "slots": [30, 30, 20, 10, 5, 4, 1], "wslots": [60, 30, 10], "ids": [i * 256 + k for i, k in ids], "towns": [lands[maps[m]["land"]] for m in ids], "fish": r.fish(), "trees": SETS, "day": list(r.b[r.at("day"):r.at("day") + 64])}
    D["mons"] = [[m["dex"], m["name"], m["base"], m["type"], m["catch"], m["exp"], m["growth"], m["evo"], m["learn"], m["tm"]] for m in mons]; D["moves"] = r.moves(); D["chart"] = r.chart(); D["items"] = r.strings(r.at("iname"), 255); D["tm"] = r.tms()
    D["tiles"] = [[b64(t["gfx"]), b64(t["blk"]), b64(t["pal"])] for t in r.tilesets(1 + max(m["t"] for m in maps.values()))]
    D["maps"] = []; o = r.at("fruit"); fruit = r.b[o:o + 30]
    for i in ids:
        m = maps[i]; e = {"t": m["t"], "w": m["w"], "h": m["h"], "b": b64(m["blk"]), "bd": m["border"], "env": m["env"], "f": m["fish"], "o": [[x, y, ix.get(d, -1)] for x, y, d in m["warps"]]}
        if i in at: e["at"] = at[i]
        s = "G" if i in gy else r.A["sign"].get(m["t"])
        if s: e["z"] = s
        it = [[q["x"], q["y"], q["a"][0], q["flag"]] for q in m["objs"] if q["type"] == 1 and q["flag"] != 0xFFFF]; tr = [[q["x"], q["y"], q["a"][2], 0, 1 + (q["a"][0] | q["a"][1] << 8), 0] for q in m["objs"] if q["type"] == 2]; hd = [[x, y, n, f] for x, y, n, f in m["hid"]]
        fr = [[q["x"], q["y"], fruit[q["a"][1] - 1], q["a"][1] - 1] for q in m["objs"] if q["type"] == 0 and q["a"][0] == 0x9A and 1 <= q["a"][1] <= 30]
        for k, v in (("i", it), ("n", tr), ("s", hd), ("k", fr)):
            if v: e[k] = v
        if i in G: e["g"] = G[i]
        if i in W: e["wa"] = W[i]
        if i in HB and SETS[HB[i]]: e["hb"] = HB[i]
        if any(c in (0x29, 0x21) for c in np.unique(coll(r, m, D))): e["wt"] = 1      # 水べがある
        D["maps"].append(e)
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.PK = " + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")


def coll(r, m, D):
    if not hasattr(r, "_c"): r._c = [t["coll"] for t in r.tilesets(len(D["tiles"]))]
    c = r._c[m["t"]]; return [v for b in set(m["blk"]) for v in c[b * 4:b * 4 + 4]]
