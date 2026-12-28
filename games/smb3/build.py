"""スーパーマリオ3 の素材：ひらがな・数字のフォント（CHR-ROM から），持ち物の絵，ワールドマップの絵．
先に python3 games/smb3/capture_items.py と games/smb3/capture_maps.py で .cache/smb3/ に絵を作っておく．"""
import base64, json, os, shutil
from PIL import Image
import gamelib

FONT_BASE = 47 * 128          # CHR-ROM の中で「あいうえお…」が並んでいる行の先頭
KANA = list(range(48, 93)) + [93, 94, 95]      # あ〜ん，゛，゜，を
DIGITS = list(range(112, 122)) + [122, 123, 105, 106, 107, 101]   # 0〜9 / × . ! ? っ

LAYOUT_PAGES = [11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 23]


def art(g, a):
    """持ち物（地の色を抜く）とマリオの姿を1枚にまとめる → art.png，位置の表 art.js（i1〜i13，m0〜m6）"""
    import numpy as np
    it = np.array(Image.open(os.path.join(g["cache"], "items.png")).convert("RGB")); su = np.array(Image.open(os.path.join(g["cache"], "suits.png"))); pics = {}
    for n in range(1, 14):
        q = it[:, n * 16:n * 16 + 16]; bg = it[0, 0]; m = (np.abs(q.astype(int) - bg).sum(-1) > 12); out = np.zeros((16, 16), bool); st = [(y, x) for y in range(16) for x in range(16) if (y in (0, 15) or x in (0, 15)) and not m[y, x]]
        while st:                                          # ふちからつながった地の色だけを抜く（中の同じ色は残す）
            y, x = st.pop()
            if out[y, x]: continue
            out[y, x] = True; st += [(b, c) for b, c in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)) if 0 <= b < 16 and 0 <= c < 16 and not m[b, c] and not out[b, c]]
        pics["i%d" % n] = np.dstack([q, (~out * 255).astype(np.uint8)])
    for n in range(7): pics["m%d" % n] = su[:, n * 32:n * 32 + 32]
    for n in range(7):                                     # ルイージ：赤を緑に替えたもの
        q = pics["m%d" % n].copy(); red = (np.abs(q[..., :3].astype(int) - (181, 49, 32)).sum(-1) < 30); q[red, :3] = (12, 147, 0); pics["l%d" % n] = q
    sheet = np.zeros((101, 7 * 33, 4), np.uint8); pos = {}; k = 0
    for n, q in pics.items():
        ys, xs = np.nonzero(q[..., 3]); q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w = q.shape[:2]
        y, x = (0, k * 17) if n[0] == "i" else (18 + (k - 13) // 7 * 41, (k - 13) % 7 * 33); k += 1; sheet[y:y + h, x:x + w] = q; pos[n] = [x, y, w, h]
    Image.fromarray(sheet).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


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
    for need in ("items.png", "suits.png", os.path.join("maps", "maps.json")):
        if not os.path.exists(os.path.join(g["cache"], need)):
            raise SystemExit("先に games/smb3/capture_items.py と capture_maps.py を実行してください（%s が無い）" % need)
    shutil.copy(os.path.join(g["cache"], "items.png"), os.path.join(theme, "assets", "items.png"))
    art(g, os.path.join(theme, "assets"))
    src = os.path.join(g["cache"], "maps"); dst = os.path.join(theme, "assets", "maps"); os.makedirs(dst)
    info = json.load(open(os.path.join(src, "maps.json")))
    for w in info:
        Image.open(os.path.join(src, "w%s.png" % w)).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(dst, "w%s.png" % w), optimize=True)
    with open(os.path.join(theme, "assets", "maps.js"), "w") as f:
        f.write("window.SMB3_MAPS=" + json.dumps(info, separators=(",", ":")) + ";")
