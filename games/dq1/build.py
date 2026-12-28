"""ドラゴンクエストの素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png        … CHR-ROM の先頭 112 タイル（数字・仮名・記号）
  assets/world.png       … 世界地図 120x120 マス（PRG の地形データ＋ゲームに描かせて撮った 16x16 の絵 13 種）
  assets/maps/<番号>.png … 町・城・洞窟のマップ（PRG のマップデータ＋同じく撮った絵 16 種）
  assets/data.js         … 経験値表，敵の表，名前（呪文・武器・防具・道具），出入口の表，マップの大きさ
16x16 の絵は .cache/dq1/tiles.png と tiles_town.png．無ければ games/dq1/capture_tiles.py を呼んで撮る（数分かかる）．"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# フォントの並び（タイル番号 = 行*16 + 列）．theme/app.js の FONT_ROWS と同じ
ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ",
        "らりるれろわをんっゃゅょ\0\0\0メ", "ラロドルレコンタシホイマカムー。", "、\0\0゛゜＊▶▼：\0\0\0\0\0\0 ", "？！「HMPGEミスキト‥"]
CH = {r * 16 + i: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
INV = {c: i for i, c in CH.items()}
DAKU = {"か": "が", "き": "ぎ", "く": "ぐ", "け": "げ", "こ": "ご", "さ": "ざ", "し": "じ", "す": "ず", "せ": "ぜ", "そ": "ぞ",
        "た": "だ", "ち": "ぢ", "つ": "づ", "て": "で", "と": "ど", "は": "ば", "ひ": "び", "ふ": "ぶ", "へ": "べ", "ほ": "ぼ",
        "カ": "ガ", "キ": "ギ", "コ": "ゴ", "シ": "ジ", "ス": "ズ", "タ": "ダ", "ト": "ド", "ホ": "ボ"}
HANDAKU = {"は": "ぱ", "ひ": "ぴ", "ふ": "ぷ", "へ": "ぺ", "ほ": "ぽ", "ホ": "ポ"}


def enc(s):
    return bytes(INV[c] for c in s)


def dec(bs):
    """ゲーム内の文字列（$F8＝直前の字に濁点，$F9＝半濁点，$FA＝終わり）をふつうの文字列にする"""
    out = []
    for b in bs:
        if b == 0xFA: break
        if b == 0xF8 and out: out[-1] = DAKU.get(out[-1], out[-1])
        elif b == 0xF9 and out: out[-1] = HANDAKU.get(out[-1], out[-1])
        else: out.append(CH.get(b, "?"))
    return "".join(out).strip()

# 地名が出てくる所（ヘッダを除いた ROM の位置，バイト数）．会話などの文の中にあり，地名だけの表は無い
WORDS = {"lada": (0x861, 6), "garai": (0x878, 4), "domu": (0x887, 5), "rimu": (0x88D, 7), "maira": (0xA977, 3), "meru": (0xAB4D, 4), "ryu": (0xA02D, 5), "roto": (0x922, 2)}

def place(bs):
    """地名を読む．り・へ はひらがなとカタカナで同じ字形なので，カタカナの名前なら直す"""
    s = dec(bs)
    return s.translate(str.maketrans("りへべぺ", "リヘベペ")) if any("ァ" <= c <= "ヶ" for c in s) else s


def map_names(data):
    """マップ番号 → 呼び名．地名は ROM から，城・町・洞窟などのふつうの言葉と階は自分で付けた"""
    w = {k: place(data[o:o + n]) for k, (o, n) in WORDS.items()}
    m = {1: "せかいちず", 2: w["ryu"] + "のしろ", 3: w["domu"], 4: w["lada"] + "のしろ", 5: w["lada"] + "のしろ おうのま", 6: w["ryu"] + "のしろ さいかそう",
         7: w["maira"], 8: w["lada"] + "のまち", 9: w["garai"] + "のまち", 10: w["meru"], 11: w["rimu"], 12: w["lada"] + "のしろ ちか", 13: "あめのほこら", 14: "せいなるほこら", 21: "ぬまちのどうくつ"}
    for first, n, name in ((15, 6, w["ryu"] + "のしろ"), (22, 2, "いわやまのどうくつ"), (24, 4, w["garai"] + "のはか"), (28, 2, w["roto"] + "のどうくつ")):
        for k in range(n): m[first + k] = "%s ちか%dかい" % (name, k + 1)
    return m


def build(g, theme, rom):
    import capture_tiles as ct
    A = os.path.join(theme, "assets"); os.makedirs(os.path.join(A, "maps"), exist_ok=True)
    data = rom[16:]                       # PRG 32KB ＋ CHR 32KB（敵の表などは CHR 側に置かれている）
    tiles = gamelib.chr_tiles(rom)
    gamelib.font_png([tiles[i] for i in range(0x70)], os.path.join(A, "font.png"))

    # ---- 地図 ----
    C = g["cache"]
    if not os.path.exists(os.path.join(C, "tiles.png")): ct.capture()
    if not os.path.exists(os.path.join(C, "tiles_town.png")): ct.capture_town()
    tw = np.array(Image.open(os.path.join(C, "tiles.png")).convert("RGB"))
    tt = np.array(Image.open(os.path.join(C, "tiles_town.png")).convert("RGB"))
    T = ct.terrain(rom)
    Image.fromarray(ct.compose(T, tw)).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(A, "world.png"), optimize=True)
    # 洞窟（マップ 15 以降）は 1 マス 3 ビット：0 かべ，1 のぼり階段，2 ゆか，3 くだり階段，4 宝箱，5 扉，6 ゆか（姫のいる所），7 まっ暗
    black = np.zeros((16, 16, 3), np.uint8)
    cave = np.concatenate([tt[:, k * 16:k * 16 + 16] for k in (4, 5, 6, 7, 3, 11, 6)] + [black], 1)
    maps = {}
    for m in range(2, 30):
        a = ct.submap(rom, m)
        img = ct.compose(a & 7, cave) if m >= 15 else ct.compose(a, tt)
        Image.fromarray(img).convert("P", palette=Image.ADAPTIVE, colors=32).save(os.path.join(A, "maps", "%d.png" % m), optimize=True)
        maps[m] = [a.shape[1], a.shape[0]]

    # ---- 表 ----
    o = data.find(bytes([7, 0, 23, 0, 47, 0, 110, 0])); assert o >= 0
    exp = [0] + [data[o + 2 * i] | data[o + 2 * i + 1] << 8 for i in range(29)]      # exp[n-1]＝レベル n になるのに要る経験値
    o = data.find(enc("スライム") + b"\xfa") - 8; assert o >= 0
    mons = []
    for i in range(40):
        r = data[o + i * 16:o + i * 16 + 16]
        mons.append({"n": dec(r[8:]), "atk": r[0], "def": r[1], "hp": r[2], "exp": r[6], "g": r[7]})
    o = data.find(enc("ホイミ") + b"\xfa"); assert o >= 0
    names = [dec(p) for p in data[o:o + 0x200].split(b"\xfa")]
    k = names.index("やくそう")
    o = data.find(bytes([4, 2, 2, 3, 2, 6, 8, 2, 10, 5])); assert o >= 0
    # 出入口の表：（マップ，x，y）が 51 組，つづいて行き先が 51 組
    o = data.find(bytes([1, 2, 2, 1, 81, 1])); assert o >= 0
    places = []
    for i in range(51):
        s, d = data[o + i * 3:o + i * 3 + 3], data[o + (51 + i) * 3:o + (51 + i) * 3 + 3]
        if s[0] == 1: places.append({"x": s[1], "y": s[2], "m": d[0]})
    o2 = data.find(bytes([4, 2, 2, 3, 2, 6, 8, 2, 10, 5]))
    js = {"exp": exp, "mons": mons, "spells": names[0:10], "mp": list(data[o2:o2 + 10]),
          "weapons": [""] + names[11:18], "armors": [""] + names[18:25], "shields": [""] + names[25:28],
          "items": [""] + names[k + 2:k + 16], "herb": names[k], "key": names[k + 1],
          "places": places, "mapn": map_names(data), "maps": maps, "world": [int(T.shape[1]), int(T.shape[0])]}
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as f:
        f.write("window.DQ1=" + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";")
