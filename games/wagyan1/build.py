"""ワギャンランドの素材：仮名フォント，しりとりの絵 65 枚，絵ごとの読みの表．どれも手元の ROM から作る（git には入れない）．
絵の色は PPU のパレットなので ROM からは決めにくい．先に games/wagyan1/ で python3 capture_pal.py を実行して
.cache/wagyan1/pal.json（画面から拾った色）を作っておく．"""
import importlib.util, json, os
import numpy as np
from PIL import Image
import gamelib


def _mod(g, name):
    spec = importlib.util.spec_from_file_location(name + "_" + g["id"], os.path.join(g["dir"], name + ".py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


def build(g, theme, rom):
    wd = _mod(g, "wgdata")
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom); a = os.path.join(theme, "assets")
    p = os.path.join(g["cache"], "pal.json")
    assert os.path.exists(p), "素材がありません．games/%s/ で python3 capture_pal.py を実行してください" % g["id"]
    pal = json.load(open(p))
    # フォント：ミニゲーム用 CHR の $40〜$BF（ひらがな・記号・カタカナ）
    gamelib.font_png([tiles[wd.FONT_BASE + i] for i in range(128)], os.path.join(a, "font.png"))
    W = wd.words(prg, wd.NPIC); G = wd.gfx(prg, wd.NPIC)
    sheet = np.zeros(((len(G) + 15) // 16 * 24, 16 * 24, 3), np.uint8)
    for i, gf in enumerate(G):
        if gf[0] * 64 + 64 > len(tiles): continue
        pat = wd.pattern(tiles, gf); cols = pal.get(str(gf[2]), pal[sorted(pal)[0]])
        lut = np.array([cols.get(str(v), [0, 0, 0]) for v in range(4)], np.uint8)
        sheet[(i // 16) * 24:(i // 16) * 24 + 24, (i % 16) * 24:(i % 16) * 24 + 24] = lut[pat]
    Image.fromarray(sheet).save(os.path.join(a, "panels.png"), optimize=True)
    letters = {}
    for c in list(range(0x05, 0x1E)) + list(range(0x80, 0xAE)): letters[c] = wd.char(c)
    data = {"words": [[[w["t"], w["h"], w["l"]] for w in ws] for ws in W], "letters": letters}
    with open(os.path.join(a, "data.js"), "w") as f:
        f.write("window.WAGYAN_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";")
