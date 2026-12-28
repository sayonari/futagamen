"""ケルナグールの素材づくり．すべて ROM のデータから直接作る（エミュレータも，前もっての撮影も要らない）．
  assets/font.png   … 仮名・数字・英字
  assets/map.png    … 全体マップ 2048×2048（ゲームの画面と全画素一致．verify_map.py で確認．下画面では使わない）
  assets/ezu.png    … 同じ地図を，和紙と浮世絵の色に塗りかえた道中絵図（色の表だけを差しかえる）／ ezu_s.png … 全体図 640×640
  assets/art.png，art.js … 人物 30 人（p0〜），対戦の絵 94 枚（f0〜）とその服の形（c0〜．色は下画面で塗る），歩く主人公（walk0〜3），看板の「天下一武士」の字（logo）
  assets/data.js    … 場所・持ち物・相手・技・せりふの表（window.KERU）"""
import json, os, sys
import numpy as np
from PIL import Image, ImageEnhance
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import keru_rom as R

# 絵図の色：地形の色の組（道と家・草木・水・岩）ごとに 4 色ずつ
EZU = ("4a2c1c a85a34 b0ba70 ecca88  35482f 5c7d45 b0ba70 eccd8c  1f3d5e 2f6288 5089a8 f8efd8  4b433a 8f8573 b0ba70 dfd6bd").split()


def ezu(p, tiles, attr, O):
    """道中絵図の色番号の絵（2048×2048）と色の表．地図の線はゲームのまま"""
    idx = tiles[R.world_tiles(p)[2]].transpose(0, 2, 1, 3).reshape(2048, 2048)
    code = np.kron(attr, np.ones((16, 16), np.uint8)) * 4 + idx
    pal = [int(c[i:i + 2], 16) for c in EZU for i in (0, 2, 4)]
    code = code.astype(np.uint8)
    for (x, y), k in O.items():                    # 村・町・家は，瓦の色を赤く濃くして目立たせる（16 番から）
        if attr[y, x] == 0 and k >= 2: c = code[y * 16:y * 16 + 16, x * 16:x * 16 + 16]; c[c == 1] = 16; c[c == 3] = 17; c[c == 0] = 18
    return code, pal + [0xB8, 0x34, 0x1E, 0xFB, 0xE6, 0xB4, 0x2A, 0x18, 0x10]


def pack(cells, width=1024):
    """名前つきの絵を詰めて 1 枚にする．{名前: [x, y, 幅, 高さ, 元の枠の中での位置 x, y]}"""
    x = y = row = 0; pos = {}; put = []
    for name, a in cells.items():
        on = np.argwhere(a[..., 3] > 0)
        if not len(on): continue
        (y0, x0), (y1, x1) = on.min(0), on.max(0) + 1; b = a[y0:y1, x0:x1]; h, w = b.shape[:2]
        if x + w > width: x, y, row = 0, y + row + 1, 0
        pos[name] = [int(v) for v in (x, y, w, h, x0, y0)]; put.append((x, y, b)); x += w + 1; row = max(row, h)
    im = np.zeros((y + row, width, 4), np.uint8)
    for x, y, b in put: im[y:y + b.shape[0], x:x + b.shape[1]] = b
    return Image.fromarray(im), pos


def art(p, tiles):
    cells = {"p%d" % i: R.person(p, tiles, i) for i in range(30)}; MARK = 0x16
    for n in range(94):                            # 服の色だけを別の絵に分ける（17 色×94 枚を持たずにすむ）
        a = R.pose(p, tiles, n, MARK); m = (a[..., :3] == np.array(R.NESRGB[MARK])).all(-1) & (a[..., 3] > 0); c = np.zeros_like(a); c[m] = 255
        cells["f%d" % n] = a; cells["c%d" % n] = c
    sp = [[0x0F, 0x10, 0x36], [0x00, 0x37, 0x27]]; cols = [[R.NESRGB[c] for c in s] for s in sp]
    # 野外を歩く主人公（CHR $200〜．左上・右上・左下・右下．下の段は 2 色ぶんを重ねる）．順に 上・右・下・左
    for i, (up, lo) in enumerate(((((0, 0), (0, 1)), ((16, 17), (18, 19))), (((4, 0), (6, 0)), ((20, 21), (22, 23))), (((12, 0), (14, 0)), ((24, 25), (26, 27))), (((6, 1), (4, 1)), ((22, 23), (20, 21))))):
        a = np.zeros((16, 16, 4), np.uint8); f = lambda t, r: tiles[0x200 + t][:, ::-1] if r else tiles[0x200 + t]
        for k in (0, 1):
            R._blit(a, f(lo[k][1], i == 3), k * 8, 8, cols[1]); R._blit(a, f(lo[k][0], i == 3), k * 8, 8, cols[0]); R._blit(a, f(*up[k]), k * 8, 0, cols[0])
        cells["walk%d" % i] = a
    # わがやの看板の字（CHR $260〜．縦 2 枚ずつ 10 列）．黒い所だけを取り出す
    b = np.zeros((16, 80, 4), np.uint8)
    for i in range(20): t = tiles[0x260 + i]; b[i % 2 * 8:i % 2 * 8 + 8, i // 2 * 8:i // 2 * 8 + 8][t == 0] = 255
    cells["logo"] = b
    return pack(cells)


def build(g, theme, rom):
    out = os.path.join(theme, "assets"); p = R.prg(rom); tiles = gamelib.chr_tiles(rom)
    # 0〜7 行目：仮名と数字（CHR 先頭の 128 タイル），8〜9 行目：英字 A〜Z（CHR の $22A〜$243）
    gamelib.font_png([tiles[i] for i in list(range(128)) + [0x22A + i for i in range(26)]], os.path.join(out, "font.png"))
    T, O, code, pal = R.world_image(p, tiles)
    im = Image.fromarray(code, "P"); im.putpalette([v for c in pal for v in c] + [0] * (768 - 48)); im.save(os.path.join(out, "map.png"), optimize=True)
    code, pal = ezu(p, tiles, R.world_tiles(p)[3], O); im = Image.fromarray(code, "P"); im.putpalette(pal + [0] * (768 - len(pal))); im.save(os.path.join(out, "ezu.png"), optimize=True)
    s = ImageEnhance.Contrast(im.convert("RGB").resize((640, 640), Image.BOX)).enhance(1.25); s.quantize(96).save(os.path.join(out, "ezu_s.png"), optimize=True)
    a, pos = art(p, tiles); a.save(os.path.join(out, "art.png"), optimize=True)
    with open(os.path.join(out, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";\n")
    d = R.tables(p)
    d["terr"] = "".join("%x" % v for v in T.ravel())
    d["obj"] = {"%d,%d" % k: v for k, v in O.items()}
    d["msg"] = R.messages(p)
    with open(os.path.join(out, "data.js"), "w", encoding="utf-8") as f: f.write("window.KERU=" + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + ";\n")
