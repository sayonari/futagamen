"""ロックマン（1作目）の素材を手元の ROM から dist/ の theme/assets/ に作る．
先に python3 games/rockman1/capture.py を実行して .cache/rockman1/assets/（ロックマンの絵・ボスの顔）を作っておく．
  font.png    数字 0〜9（1段目）と英大文字・記号（2〜3段目）．絵は CHR-RAM に送られる前の PRG 内のタイルから取る
  romdata.js  武器ごとの色（$3E1/$3E2 に入れる値），武器の絵（スプライト用タイル $E0〜$EF の16枚），画面用の色，ボスへのダメージ表
  rock.png / faces.png  capture.py が作った絵
番地（PRG 内の位置）は NOTES.md の「ROM 内の表」を参照．値が想定と違えば止まる．"""
import json, os, shutil
import numpy as np
from PIL import Image
import gamelib

FONT_DIGITS = 0x9700       # 0〜9（16バイト×10）．ステージ中はスプライト用タイル $F0〜$F9（得点の数字）
FONT_ALPHA = 0x3810        # A〜Z，r，. , ' !（16バイト×31）．ステージ選択画面の背景用タイル $101〜$11F
PAL_TABLE = 0x1D485        # 武器の色：2バイト×8（$3E1/$3E2 に入る）．読み出しは $B3B7（バンク6）
PAGE_TABLE = 0x1B397       # 武器の絵がある場所（バンク2 の上位バイト）×8．G（6番）はこの表ではなく下の2つを使う
G_PAGE = 0x1B2D9           # G（スーパーアーム）の絵：ステージごとの上位バイト×11
G_BANK = 0x1B2E4           # 同：バンク×11
DMG_TABLE = 0x1FE22        # ボスへのダメージ：8バイト（武器 P C I B F E G M）×ボス番号 $AC．読み出しは $C902
N_WEAPON = 8; N_BOSS = 11; N_STAGE = 11


US = {"PAGE_TABLE": 0x1B39F, "G_PAGE": 0x1B2E1, "G_BANK": 0x1B2EC, "DMG_TABLE": 0x1FDEE}      # 米国版では，中身は同じで場所だけ違う表


def _mask_png(prg, offs, path, cols=16):
    """字の形を白，ほかを透明にして cols 列に並べる．数字（スプライト用）は第1プレーンだけが立っている所が字の形（両方立っている所は影），
    英字（背景用）は地が塗ってあって字が抜いてある作りなので第2プレーンの 0 の所が字の形"""
    rows = (len(offs) + cols - 1) // cols
    a = np.zeros((rows * 8, cols * 8, 4), np.uint8)
    for n, o in enumerate(offs):
        if o is None: continue
        t = np.frombuffer(prg[o:o + 16], np.uint8)
        p0 = np.unpackbits(t[:8, None], axis=1).astype(bool); p1 = np.unpackbits(t[8:, None], axis=1).astype(bool)
        bits = (p0 & ~p1) if n < 16 else ~p1
        r, c = divmod(n, cols)
        a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][bits] = 255
    Image.fromarray(a).save(path, optimize=True)


def build(g, theme, rom):
    if g.get("tag") == "us": globals().update(US)
    prg = gamelib.prg(rom); assets = os.path.join(theme, "assets"); cache = os.path.join(g["cache"], "assets")
    # フォント：1段目 0〜9，2段目 A〜P，3段目 Q〜Z と記号（Z の次の1枚は字ではないので空ける）
    assert prg[FONT_DIGITS:FONT_DIGITS + 3] == bytes([0x7E, 0xFF, 0xE7]) and prg[FONT_ALPHA + 8:FONT_ALPHA + 11] == bytes([0xFF, 0x83, 0x39]), "フォントのタイルが想定の場所にない"
    offs = [FONT_DIGITS + 16 * i for i in range(10)] + [None] * 6 + [FONT_ALPHA + 16 * i for i in range(26)] + [None] + [FONT_ALPHA + 16 * i for i in range(27, 31)]
    _mask_png(prg, offs, os.path.join(assets, "font.png"))
    # 武器の色と絵
    assert prg[PAL_TABLE:PAL_TABLE + 2] == bytes([0x2C, 0x11]) and prg[PAL_TABLE + 14:PAL_TABLE + 16] == bytes([0x2C, 0x11]), "武器の色の表が想定の場所にない"
    pal = [[prg[PAL_TABLE + 2 * w], prg[PAL_TABLE + 2 * w + 1]] for w in range(N_WEAPON)]
    pages = list(prg[PAGE_TABLE:PAGE_TABLE + N_WEAPON])
    assert pages[:6] == [0x91, 0x91, 0x91, 0x92, 0x90, 0x94], "武器の絵の表が想定の場所にない"
    keys, tiles = [], []

    def set_of(bank, page):
        k = (bank, page)
        if k not in keys:
            assert 0x80 <= page < 0xC0 and bank < 7, "絵の場所が想定の範囲にない"
            keys.append(k); o = bank * 0x4000 + (page << 8) - 0x8000; tiles.append(list(prg[o:o + 256]))
        return keys.index(k)
    sets = [-1 if w == 6 else set_of(2, pages[w]) for w in range(N_WEAPON)]
    gsets = [set_of(prg[G_BANK + s], prg[G_PAGE + s]) for s in range(N_STAGE)]
    dmg = [list(prg[DMG_TABLE + 8 * b:DMG_TABLE + 8 * b + 8]) for b in range(N_BOSS)]
    assert dmg[0][0] == 3 and dmg[0][6] == 14 and max(max(r) for r in dmg) <= 28, "ダメージ表が想定の場所にない"
    data = {"pal": pal, "sets": sets, "gsets": gsets, "tiles": tiles, "dmg": dmg}
    # 画面用の色：武器ごとのロックマンの絵から，色が変わる2か所の画素を拾う
    for f in ("rock.png", "faces.png"):
        assert os.path.exists(os.path.join(cache, f)), "先に python3 games/rockman1/capture.py を実行してください（%s が無い）" % f
    rock = np.array(Image.open(os.path.join(cache, "rock.png")).convert("RGBA"))
    a0, a1 = rock[:, 0:24, :3].astype(int), rock[:, 24:48, :3].astype(int)
    ys, xs = np.where((a0 != a1).any(-1))
    groups = {}
    for y, x in zip(ys, xs): groups.setdefault(tuple(a0[y, x]), []).append((y, x))
    pts = [v[0] for v in sorted(groups.values(), key=len, reverse=True)[:2]]
    assert len(pts) == 2, "ロックマンの絵から色を拾えない"
    data["rgb"] = [["#%02x%02x%02x" % tuple(rock[y, w * 24 + x, :3]) for y, x in pts] for w in range(N_WEAPON)]
    with open(os.path.join(assets, "romdata.js"), "w") as f:
        f.write("window.RM_ROM=" + json.dumps(data, separators=(",", ":")) + ";")
    shutil.copy(os.path.join(cache, "rock.png"), assets); shutil.copy(os.path.join(cache, "faces.png"), assets)
