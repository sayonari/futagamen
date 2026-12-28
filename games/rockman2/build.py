"""ロックマン2 の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman2/capture.py を実行して .cache/rockman2/assets/（ロックマンの絵・ボスの顔・パスワードの決まり）を作っておく．
  font.png    数字 0〜9（1段目）と英大文字・記号（2〜3段目）．絵は CHR-RAM に送られる前の PRG 内のタイルから取る
  romdata.js  武器ごとの色（$368/$369 に入れる値），武器の絵（スプライト用タイル $90〜$9F の16枚），画面用の色，パスワードの決まり
  rock.png / faces.png  capture.py が作った絵
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib

FONT_DIGITS = 0x25F00      # 0〜9（16バイト×10）
FONT_ALPHA = 0x20810       # A〜Z と記号（16バイト×31）
PAL_TABLE = 0x3D2FF        # 武器の色：4バイト×12（$366〜$369 に入る．うち後ろ2つが変わる色）
SET_TABLE = 0x35664        # 武器の絵がある場所（上位バイト）×12．武器 0〜8 はバンク 5，アイテム 9〜11 はバンク 0
N_WEAPON = 12


def _mask_png(prg, offs, path, cols=16):
    """各タイルの第1プレーン（先頭8バイト）を白，ほかを透明にして cols 列に並べる"""
    rows = (len(offs) + cols - 1) // cols
    a = np.zeros((rows * 8, cols * 8, 4), np.uint8)
    for n, o in enumerate(offs):
        if o is None: continue
        bits = np.unpackbits(np.frombuffer(prg[o:o + 8], np.uint8)[:, None], axis=1).astype(bool)
        r, c = divmod(n, cols)
        a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][bits] = 255
    Image.fromarray(a).save(path, optimize=True)


def build(g, theme, rom):
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    # フォント：1段目 0〜9，2段目 A〜P，3段目 Q〜Z と記号5つ
    offs = [FONT_DIGITS + 16 * i for i in range(10)] + [None] * 6 + [FONT_ALPHA + 16 * i for i in range(31)]
    _mask_png(prg, offs, os.path.join(assets, "font.png"))
    # 武器の色と絵
    assert prg[PAL_TABLE:PAL_TABLE + 4] == bytes([0x0F, 0x0F, 0x2C, 0x11]), "武器の色の表が想定の場所にない"
    pal = [[prg[PAL_TABLE + 4 * w + 2], prg[PAL_TABLE + 4 * w + 3]] for w in range(N_WEAPON)]
    pages = list(prg[SET_TABLE:SET_TABLE + N_WEAPON])
    assert pages[:3] == [0x98, 0x9A, 0x99], "武器の絵の表が想定の場所にない"
    keys, sets, tiles = [], [], []
    for w in range(N_WEAPON):
        k = (5 if w < 9 else 0, pages[w])
        if k not in keys:
            keys.append(k); o = k[0] * 0x4000 + (k[1] << 8) - 0x8000; tiles.append(list(prg[o:o + 256]))
        sets.append(keys.index(k))
    data = {"pal": pal, "sets": sets, "tiles": tiles}
    # 画面用の色：武器ごとのロックマンの絵から，色が変わる2か所の画素を拾う
    for f in ("rock.png", "faces.png", "password.json"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/rockman2/capture.py を実行してください（%s が無い）" % f
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0, a1 = rock[:, 0:24, :3].astype(int), rock[:, 24:48, :3].astype(int)
    ys, xs = np.where((a0 != a1).any(-1))
    groups = {}
    for y, x in zip(ys, xs): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    data["rgb"] = [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(N_WEAPON)]
    data["pw"] = json.load(open(os.path.join(cache, "password.json")))
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    shutil.copy(os.path.join(cache, "rock.png"), assets); shutil.copy(os.path.join(cache, "faces.png"), assets)
