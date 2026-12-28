"""ドラゴンクエストIV の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png  … PRG 内のフォント（1 文字 8 バイト．数字・仮名・記号 128 字）
  assets/world.png … 世界地図 256x256 マス．ゲーム自身に描かせた画面をつないだ絵（capture_world.py）を 1 マス 8 画素に縮めたもの
  assets/data.js   … 世界地図の大きさ，入口の一覧，名前の表（道具・呪文・敵・場所・仲間），呪文の並び．dq4text.py が ROM の表から読む
世界地図の元絵は .cache/dq4/world_full.png．無ければ capture_world.py を呼んで撮る（数分かかる）．"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

FONT_SIG = bytes([0x3C, 0x42, 0x42, 0x42, 0x42, 0x42, 0x42, 0x3C])      # 「0」の形（位置を確かめるため）
FONT_N, DAKU, HANDAKU = 0x90, 0x6A, 0x69


# マップ番号 → ROM の「場所の名前」の表の何番目か（呼び名の表は ルーラ の行き先の並びで，マップ番号とは並びが少し違う）
TOWN_OF_MAP = {0: 1, 1: 3, 2: 4, 3: 5, 4: 6, 5: 7, 6: 8, 7: 9, 8: 10, 9: 11, 10: 12, 11: 13, 12: 14, 13: 15, 14: 16, 15: 17, 16: 18, 17: 19, 18: 20,
               20: 21, 21: 22, 22: 23, 23: 24, 26: 25, 27: 27, 50: 26}
EXTRA_NAMES = {19: "サラン", 24: "きつねがはら", 25: "うみべのむら"}        # 表に無い町
OVERWORLD_PLACES = 58      # 入口の表の 59 番目からは，地底など別の地図の座標（世界地図の絵では海の上になる）
CASTLE = set(range(0, 9)); TOWN = {10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 50}
TOWER = {46, 48, 49}; CAVE = {53, 65, 57, 61, 63, 66, 56, 54, 59, 55}; HOKORA = {34, 30, 32, 33, 31, 29, 35, 37, 68, 43}


def kind(m):
    """世界地図の絵の形から分けた，場所の種類（73 か所の絵を並べて目で分けた）"""
    return "しろ" if m in CASTLE else "まち" if m in TOWN else "とう" if m in TOWER else "どうくつ" if m in CAVE else "ほこら" if m in HOKORA else ""


def font_tiles(rom):
    prg = gamelib.prg(rom); o = 0x63848
    assert prg[o:o + 8] == FONT_SIG, "フォントの位置が想定と違う"
    a = np.unpackbits(np.frombuffer(prg[o:o + FONT_N * 8], np.uint8).reshape(FONT_N, 8, 1), axis=2).copy()
    for i in (DAKU, HANDAKU):          # 濁点・半濁点は文字の 1 段上のマスに置くので，マスの下端へ寄せる
        rows = np.nonzero(a[i].any(1))[0]
        if len(rows): a[i] = np.roll(a[i], 7 - rows.max(), axis=0)
    return a


def build(g, theme, rom):
    A = os.path.join(theme, "assets"); os.makedirs(A, exist_ok=True)
    gamelib.font_png(list(font_tiles(rom)), os.path.join(A, "font.png"))
    C = g["cache"]; full = os.path.join(C, "world_full.png")
    if not os.path.exists(full):
        import capture_world; capture_world.capture()
    im = Image.open(full).convert("RGB")
    n = im.width // 16
    im.resize((n * 8, n * 8), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=48).save(os.path.join(A, "world.png"), optimize=True)
    # 名前の表と世界地図の入口（どちらも ROM の中の表をそのまま読む）
    import dq4text
    N = dq4text.load(gamelib.prg(rom)); names = {m: N["towns"][i] for m, i in TOWN_OF_MAP.items()}; names.update(EXTRA_NAMES)
    places = [{"m": m, "x": x, "y": y, "k": kind(m)} for m, x, y in N["places"][:OVERWORLD_PLACES]]
    D = {"world": [n, n], "places": places, "mapn": names}
    D.update({k: N[k] for k in ("spells", "classes", "items", "mons", "battle", "field", "who", "guest")})
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as f:
        f.write("window.DQ4=" + json.dumps(D, separators=(",", ":"), ensure_ascii=False) + ";")
