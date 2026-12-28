"""スーパーマリオ3 の素材：ひらがな・数字のフォント（CHR-ROM から），持ち物の絵，ワールドマップの絵．
先に python3 games/smb3/capture_items.py と games/smb3/capture_maps.py で .cache/smb3/ に絵を作っておく．"""
import base64, json, os, shutil
from PIL import Image
import gamelib

FONT_BASE = 47 * 128          # CHR-ROM の中で「あいうえお…」が並んでいる行の先頭
KANA = list(range(48, 93)) + [93, 94, 95]      # あ〜ん，゛，゜，を
DIGITS = list(range(112, 122)) + [122, 123, 105, 106, 107, 101]   # 0〜9 / × . ! ? っ

LAYOUT_PAGES = [11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 23]


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    import numpy as np
    glyphs = []
    for c in DIGITS[:10]: glyphs.append((tiles[FONT_BASE + c] == 2).astype(np.uint8))     # 数字は 2 番の色が字
    for c in DIGITS[10:12]: glyphs.append((tiles[FONT_BASE + c] == 1).astype(np.uint8))   # ／ と × は 1 番
    for c in DIGITS[12:] + KANA: glyphs.append((tiles[FONT_BASE + c] == 0).astype(np.uint8))   # かなは 0 番（地が 3 番）
    gamelib.font_png(glyphs, os.path.join(theme, "assets", "font.png"))
    # コースとワールドマップを本体のメモリから描くための材料：絵（CHR 全体）と，1マス＝8×8 の絵 4 枚の組み立て表（PRG の各バンクの先頭 1KB）
    b64 = lambda b: base64.b64encode(bytes(b)).decode()
    prg = gamelib.prg(rom); chr_ = rom[16 + len(prg):]
    with open(os.path.join(theme, "assets", "tiles.js"), "w") as f:
        f.write('window.SMB3_CHR="%s";\nwindow.SMB3_LAY={%s};' % (b64(chr_), ",".join('%d:"%s"' % (p, b64(prg[p * 0x2000:p * 0x2000 + 0x400])) for p in LAYOUT_PAGES)))
    for need in ("items.png", os.path.join("maps", "maps.json")):
        if not os.path.exists(os.path.join(g["cache"], need)):
            raise SystemExit("先に games/smb3/capture_items.py と capture_maps.py を実行してください（%s が無い）" % need)
    shutil.copy(os.path.join(g["cache"], "items.png"), os.path.join(theme, "assets", "items.png"))
    src = os.path.join(g["cache"], "maps"); dst = os.path.join(theme, "assets", "maps"); os.makedirs(dst)
    info = json.load(open(os.path.join(src, "maps.json")))
    for w in info:
        Image.open(os.path.join(src, "w%s.png" % w)).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(dst, "w%s.png" % w), optimize=True)
    with open(os.path.join(theme, "assets", "maps.js"), "w") as f:
        f.write("window.SMB3_MAPS=" + json.dumps(info, separators=(",", ":")) + ";")
