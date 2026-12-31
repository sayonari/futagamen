"""ポケットモンスター（初代 4 本）の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/data.js  … ポケモン・わざ・相性・地図・野生・道具・トレーナーの表（取り出しは gen1.py）
  assets/mons.png … ポケモンの絵 151 体（56×56 を 60 ドットおきに 16 列．色はスーパーゲームボーイの配色．外側は透明）
  assets/font.png … ゲームの字
赤・緑・青・ピカチュウで同じ物を使う（緑・青・ピカチュウのフォルダの物は，ここへのつなぎ）"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from PIL import Image
import gamelib, gen1
from gen1 import outside, world


def build(g, theme, rom):
    r = gen1.Rom(rom, g["crc"]); out = os.path.join(theme, "assets"); b64 = lambda b: base64.b64encode(bytes(b)).decode(); mons = r.mons(); maps = r.maps(); pals = r.pals(); at = world(maps); hid = r.hidden(); wild = r.wild(); rods = r.rods(); towns = r.towns()
    sheet = np.zeros((60 * 10, 60 * 16, 4), np.uint8)
    for m in mons:
        if not m: continue
        a = r.pic(m["pic"]); h, w = a.shape; y, x = divmod(m["dex"] - 1, 16); y = y * 60 + 58 - h; x = x * 60 + 2 + (56 - w) // 2; q = sheet[y:y + h, x:x + w]; q[..., :3] = pals[m["pal"]][a]; q[..., 3] = ~outside(a) * 255
    Image.fromarray(sheet).save(os.path.join(out, "mons.png"), optimize=True)
    gl = r.glyphs(); gamelib.font_png([gl[i] for i in range(128)], os.path.join(out, "font.png"))
    D = {"ver": r.A["ver"], "gen": 1}
    D["mons"] = [m and [m["dex"], m["name"], m["base"], m["type"], m["catch"], m["exp"], m["growth"], m["evo"], m["learn"], list(m["tm"])] for m in mons]
    D["moves"] = r.moves(); D["chart"] = r.chart(); D["slots"] = r.slots(); D["tm"] = list(r.b[r.at("tm"):r.at("tm") + 55]); D["items"] = r.strings(r.at("iname"), 83); D["towns"] = towns; D["cls"] = r.strings(r.at("tclass"), 47)
    D["pals"] = [["#%02x%02x%02x" % tuple(int(v) for v in c) for c in p] for p in pals]
    D["tiles"] = [[b64(t["gfx"]), b64(t["blk"]), t["grass"]] for t in r.tilesets()]
    D["maps"] = []
    for i, m in enumerate(maps):
        if not m: D["maps"].append(None); continue
        e = {"t": m["t"], "w": m["w"], "h": m["h"], "b": b64(m["blk"]), "o": m["warps"], "bd": m["border"]}
        if i in at: e["at"] = at[i]
        it = [[o["x"], o["y"], o["item"], o["flag"]] for o in m["objs"] if "item" in o]; tr = [[o["x"], o["y"], o["cls"] - 201, r.party(o["cls"], o["no"])] + (list(o["won"]) if "won" in o else [0, 0]) for o in m["objs"] if "cls" in o and 201 <= o["cls"] <= 247]
        ob = [[o["x"], o["y"], o["cls"], o["no"], o["flag"]] for o in m["objs"] if "cls" in o and not 201 <= o["cls"] <= 247]      # そこで待っているポケモン（カビゴン，ふういんの島のフリーザーなど）
        hd = [[x, y, n, k] for k, (mm, x, y, n) in enumerate(hid) if mm == i and n]
        for k, v in (("i", it), ("n", tr), ("p", ob), ("s", hd)):
            if v: e[k] = v
        if any(wild[i]): e["g"] = wild[i]
        if i in rods: e["r"] = rods[i]
        D["maps"].append(e)
    open(os.path.join(out, "data.js"), "w", encoding="utf-8").write("window.PK = " + json.dumps(D, ensure_ascii=False, separators=(",", ":"), default=int) + ";\n")
