"""スーパーマリオの素材：フォント（数字・英字），下画面で使うキャラクターとブロックの絵，全コースの全体図と中身の表．
先に python3 games/smb/capture_levels.py で .cache/smb/levels/ にコースの絵を作っておく．
キャラクターとブロックは，カートリッジの絵（CHR）を下の表の番号で並べて作る（表は「どの絵をどう並べるか」だけ）．"""
import importlib.util, json, os
import numpy as np
from PIL import Image
import gamelib

HERE = os.path.dirname(os.path.abspath(__file__))
PAL = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
       'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
       'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
       'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()
PAL = [tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) for s in PAL]
# 色（色番号 1〜3）
MARIO, FIRE = (0x16, 0x27, 0x18), (0x37, 0x27, 0x16)
GREEN, RED, DARK, GOLD = (0x1A, 0x30, 0x27), (0x16, 0x30, 0x27), (0x0F, 0x36, 0x17), (0x27, 0x17, 0x0F)
BRICK, PIPE, COOL = (0x36, 0x17, 0x0F), (0x29, 0x1A, 0x0F), (0x3C, 0x1C, 0x0F)
_ = None
# 名前: (横の枚数, [絵の番号…（左上から横に）], 色 か 段ごとの色の列)．番号に +512 で左右反転．256〜 は背景用の絵
F = 512
ART = {
    "mush": (2, [0x76, 0x77, 0x78, 0x79], RED), "oneup": (2, [0x76, 0x77, 0x78, 0x79], GREEN),
    "flower": (2, [0xD6, 0xD6 + F, 0xD9, 0xD9 + F], [(0x30, 0x27, 0x16), GREEN]), "star": (2, [0x8D, 0x8D + F, 0xE4, 0xE4 + F], (0x0F, 0x17, 0x27)),
    "small": (2, [0x3A, 0x37, 0x4F, 0x4F + F], MARIO), "small1": (2, [0x32, 0x33, 0x34, 0x35], MARIO), "small2": (2, [0x36, 0x37, 0x38, 0x39], MARIO), "smallj": (2, [0x32, 0x41, 0x42, 0x43], MARIO),
    "big": (2, [0x00, 0x01, 0x4C, 0x4D, 0x4A, 0x4A + F, 0x4B, 0x4B + F], MARIO), "big1": (2, list(range(0, 8)), MARIO), "big2": (2, list(range(8, 16)), MARIO), "bigj": (2, list(range(0x20, 0x28)), MARIO),
    "goomba": (2, [0x70, 0x71, 0x72, 0x73], DARK), "koopa": (2, [_, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9], GREEN), "rkoopa": (2, [_, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9], RED),
    "para": (2, [0x69, 0xA5, 0x6A, 0xA7, 0xA8, 0xA9], GREEN), "rpara": (2, [0x69, 0xA5, 0x6A, 0xA7, 0xA8, 0xA9], RED),
    "buzzy": (2, [0xAA, 0xAB, 0xAC, 0xAD], DARK), "spiny": (2, [0x96, 0x97, 0x98, 0x99], RED), "hammer": (2, [0x7D, 0x7C, 0xD1, 0x8C, 0xD3, 0xD2], GREEN),
    "piranha": (2, [0xE5, 0xE5 + F, 0xE6, 0xE6 + F, 0xEB, 0xEB + F], GREEN), "podoboo": (2, [0xD0, 0xD0 + F, 0xD7, 0xD7 + F], RED), "blooper": (2, [0xDC, 0xDC + F, 0xDD, 0xDD + F, 0xDE, 0xDE + F], DARK),
    "lakitu": (2, [0xB9, 0xB8, 0xBB, 0xBA, 0xBC, 0xBC + F], GREEN), "cheep": (2, [0xB2, 0xB3, 0xB4, 0xB5], GREEN), "rcheep": (2, [0xB2, 0xB3, 0xB4, 0xB5], RED), "bullet": (2, [0xE8, 0xE7, 0xEA, 0xE9], DARK),
    "bowser": (4, [0xC4, 0xC3, 0xBF, 0xBE, 0xC6, 0xC5, 0xC1, 0xC0, 0xC8, 0xC7, 0xC2, _], GREEN), "toad": (2, [0xCD, 0xCD + F, 0xCE, 0xCE + F, 0xCF, 0xCF + F], RED), "peach": (2, [0x7A, 0x7B, 0xDA, 0xDB, 0xD8, 0xD8 + F], RED), "spring": (2, [0xF2, 0xF2 + F, 0xF3, 0xF3 + F, 0xF2 + 1024, 0xF2 + F + 1024], RED),
    "q": (2, [0x153, 0x154, 0x155, 0x156], GOLD), "used": (2, [0x157, 0x158, 0x159, 0x15A], GOLD), "coin": (2, [0x1A5, 0x1A6, 0x1A7, 0x1A8], GOLD),
    "brick1": (2, [0x145, 0x145, 0x147, 0x147], BRICK), "brick2": (2, [0x145, 0x145, 0x147, 0x147], COOL), "ground1": (2, [0x1B4, 0x1B5, 0x1B6, 0x1B7], BRICK), "ground2": (2, [0x1B4, 0x1B5, 0x1B6, 0x1B7], COOL),
}
for _n in ("small", "small1", "small2", "smallj", "big", "big1", "big2", "bigj"): ART[_n + "F"] = (ART[_n][0], ART[_n][1], FIRE)


def picture(tiles, cols, idx, col):
    rows = len(idx) // cols; im = np.zeros((rows * 8, cols * 8, 4), np.uint8)
    for n, t in enumerate(idx):
        if t is None: continue
        r, c = divmod(n, cols); m = tiles[t & 511]; p = col[min(r, len(col) - 1)] if isinstance(col, list) else col
        if t & 512: m = m[:, ::-1]
        if t & 1024: m = m[::-1]
        for v in (1, 2, 3): im[r * 8:r * 8 + 8, c * 8:c * 8 + 8][m == v] = PAL[p[v - 1]] + (255,)
    return im


def atlas(pics, assets):
    W, x, y, rh, pos = 256, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(assets, "art.png"), optimize=True)
    with open(os.path.join(assets, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";\n")


def scenery(src):
    """1-1 の全体図から，空の色を抜いて山・雲・草・城を切り出す"""
    a = np.array(Image.open(os.path.join(src, "p25.png")).convert("RGB")); sky = a[4, 12].copy(); out = {}
    for n, (x, y, w, h) in {"hill": (8, 141, 72, 35), "cloud": (440, 16, 64, 24), "bush": (184, 160, 64, 16), "castle": (3232, 96, 80, 80)}.items():
        c = a[y:y + h, x:x + w]; q = np.zeros(c.shape[:2] + (4,), np.uint8); q[..., :3] = c; q[..., 3] = (c != sky).any(-1) * 255; out[n] = q
    for n, f, x, y in (("ground0", "p01.png", 64, 192), ("ground3", "p60.png", 0, 192)):        # 水中と城の足もと
        c = np.array(Image.open(os.path.join(src, f)).convert("RGBA"))[y:y + 16, x + 16:x + 32]; out[n] = c
    return out


def build(g, theme, rom):
    s = importlib.util.spec_from_file_location("smb_leveldata", os.path.join(HERE, "leveldata.py")); ld = importlib.util.module_from_spec(s); s.loader.exec_module(ld)
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    gamelib.font_png([tiles[256 + i] for i in range(48)], os.path.join(assets, "font.png"))
    src = os.path.join(g["cache"], "levels"); dst = os.path.join(assets, "levels"); os.makedirs(dst)
    if not os.path.exists(os.path.join(src, "levels.json")): raise SystemExit("先に python3 games/smb/capture_levels.py を実行してください")
    infos = json.load(open(os.path.join(src, "levels.json"))); area = {}
    for i in infos:
        if i["file"] in area: continue
        im = Image.open(os.path.join(src, i["file"])); sky = im.getpixel((12, 40 if i["type"] == 0 else 4))
        im.convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(dst, i["file"]), optimize=True)
        sec, pipe, last = ld.terrain(prg, i["ptr"]); foes, go = ld.foes(prg, i["ptr"])
        area[i["file"]] = {"file": i["file"], "ptr": i["ptr"], "adr": ld.addr(prg, i["ptr"])[1] + 2, "type": i["type"], "width": i["width"], "sky": "#%02x%02x%02x" % sky[:3], "sec": sec, "pipe": pipe, "foes": foes, "go": go}
        if i.get("sub"): area[i["file"]]["sub"] = 1
        if "flag" in i: area[i["file"]]["flag"] = i["flag"]
    data = {"areas": area, "levels": [{"w": i["w"], "a": i["a"], "l": i["level"], "file": i["file"]} for i in infos if "w" in i]}
    with open(os.path.join(assets, "levels.js"), "w") as f: f.write("window.SMB_DATA=" + json.dumps(data, separators=(",", ":")) + ";")
    pics = {n: picture(tiles, *a) for n, a in ART.items()}; pics.update(scenery(src)); atlas(pics, assets)
