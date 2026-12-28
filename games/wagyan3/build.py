"""ワギャンランド3 の素材：仮名フォント，しりとりの絵，絵ごとの読みの表．どれも手元の ROM から作る（git には入れない）．
絵の色は PPU のパレットなので ROM からは決めにくい．先に games/wagyan3/ で python3 capture_pal.py を実行して
.cache/wagyan3/pal.json（画面から拾った色）を作っておく．"""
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
    # フォント：CHR のタイル $1F80〜（文字コード $00〜$7F がそのまま並ぶ）
    gamelib.font_png([tiles[0x1F80 + i] for i in range(128)], os.path.join(a, "font.png"))
    lut = np.zeros((4, 4, 3), np.uint8)
    for pi in range(4):
        for c in range(4): lut[pi, c] = pal.get(str(pi), {}).get(str(c), [0, 0, 0])
    sheet = np.zeros(((wd.NPIC + 15) // 16 * 24, 16 * 24, 3), np.uint8)
    for i in range(wd.NPIC):
        pat, pp = wd.pattern(tiles, prg, i)
        sheet[(i // 16) * 24:(i // 16) * 24 + 24, (i % 16) * 24:(i % 16) * 24 + 24] = lut[pp, pat]
    Image.fromarray(sheet).save(os.path.join(a, "panels.png"), optimize=True)
    W = wd.words(prg); letters = {}
    for c in list(range(0x00, 0x2E)) + list(range(0x80, 0xAE)) + list(range(0xF6, 0xFB)): letters[c] = wd.char(c)
    data = {"words": [[[w["t"], w["h"], w["l"]] for w in ws] for ws in W], "letters": letters}
    with open(os.path.join(a, "data.js"), "w") as f:
        f.write("window.WAGYAN_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";")
