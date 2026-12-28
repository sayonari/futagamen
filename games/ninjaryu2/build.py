"""忍者龍剣伝II の素材：フォント（CHR-ROM の先頭．色番号 3 が地，1・2 が字の形），忍術の絵（ゲーム画面から切り出したもの），
忍術の持ち替えで書く値の表と再開地点の表（ROM の表から作り，app.js の先頭に window.NINJA_DATA として入れる）．
先に python3 games/ninjaryu2/capture_items.py で .cache/ninjaryu2/items.png を作っておく．"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib

FONT = {**{str(i): i for i in range(10)}, "A": 10, "C": 11, "E": 12, "G": 13, "I": 14, "J": 15, "M": 16, "N": 17, "O": 18, "P": 19, "R": 20, "S": 21, "T": 22, "Y": 23, "-": 24}
ROWS = ["0123456789-", "ACEGIJMNOPRSTY"]


def font(tiles, path):
    a = np.zeros((8 * len(ROWS), 128, 4), np.uint8)
    for r, row in enumerate(ROWS):
        for i, ch in enumerate(row): a[r * 8:r * 8 + 8, i * 8:i * 8 + 8][tiles[FONT[ch]] != 3] = 255
    Image.fromarray(a).save(path, optimize=True)


def art_writes(prg):
    """忍術 0〜4 について，ゲームが忍術を取ったときに書きかえる番地と値（バンク4 $98EB〜$9921 と同じ結果になる並び）．
    物体の枠 8・9・10（術の弾）と枠 3（画面上部の忍術の絵）の動きの番号・残りコマ数・絵の番号・台本の位置，
    術の型（$04E0〜$04E2），$C0，最後に $7D（忍術の番号）"""
    B = lambda a: prg[a]                                   # バンク4（$8000〜）は PRG の同じ位置
    def script(anim):                                      # 動きの台本（バンク1 を $A000 に置いたときの表 $AB70／$AC00）
        p = prg[0x2000 + 0xAB70 - 0xA000 + anim] | prg[0x2000 + 0xAC00 - 0xA000 + anim] << 8
        o = 0x2000 + p - 0xA000
        return prg[o], prg[o + 1]                          # 残りコマ数，絵の番号
    out = []
    for a in range(5):
        w = []
        for slot, anim in [(8, B(0x9929 + a)), (9, B(0x9929 + a)), (10, B(0x9929 + a)), (3, 0x10 | a)]:
            dur, frame = script(anim)
            w += [[0x478 + slot, 0x7F], [0x490 + slot, 2], [0x4A8 + slot, frame], [0x460 + slot, anim], [0x478 + slot, dur]]
        w += [[0x4E0 + y, B(0x9924 + a)] for y in range(3)]
        w += [[0xC0, B(0x992E + a)], [0x7D, a]]
        out.append(w)
    return out


def build(g, theme, rom):
    font(gamelib.chr_tiles(rom), os.path.join(theme, "assets", "font.png"))
    src = os.path.join(g["cache"], "items.png")
    assert os.path.exists(src), "素材がありません．python3 games/%s/capture_items.py を実行してください" % g["id"]
    shutil.copy(src, os.path.join(theme, "assets", "items.png"))
    prg = gamelib.prg(rom)
    data = {"artWrites": art_writes(prg), "restart": [v >> 2 for v in prg[0x8240:0x8270]]}     # $8240：やられたあとの再開エリア（上位6ビット）
    # データは app.js の先頭に入れる（tools/harness.js が ds.js と app.js しか読まないため）
    p = os.path.join(theme, "app.js"); src = open(p, encoding="utf-8").read()
    with open(p, "w", encoding="utf-8") as f:
        f.write("window.NINJA_DATA=" + json.dumps(data, separators=(",", ":")) + ";\n" + src)
