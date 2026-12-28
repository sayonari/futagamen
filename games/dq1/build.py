"""ドラゴンクエストの素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png        … CHR-ROM の先頭 112 タイル（数字・仮名・記号）
  assets/world.png       … 世界地図 120x120 マス（PRG の地形データ＋ゲームに描かせて撮った 16x16 の絵 13 種）
  assets/book.png        … 冒険の書に描いた古地図（同じ地形データをもとに dq_mapart.py が描き起こす）
  assets/art.png，art.js … 敵 40 体（monsters.py が ROM の表から組み立てる），主人公，城・町・洞窟の印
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


def bookmap(T, a):
    """冒険の書の地図 600×600（1 マス 5 画素）"""
    import dq_mapart as art
    kinds = {0: dict(wash=(140, 208, 40), a=.7, soft=.5), 1: dict(wash=(247, 208, 140), glyph="dune", edge=.3, a=.85), 2: dict(wash=(176, 190, 70), glyph="hill", edge=.2, a=.72), 3: dict(wash=(150, 138, 124), glyph="peak", edge=.3, a=.78),
             4: dict(wash=(44, 116, 224), coast=1, glyph="wave", a=.9), 6: dict(wash=(48, 150, 30), glyph="tree", edge=.25, a=.8), 7: dict(wash=(52, 84, 48), glyph="bog", edge=.4, a=.8)}
    G = T.copy()
    for t, k in ((8, 0), (9, 0), (10, 0), (11, 1), (12, 3), (5, 3)): G[T == t] = k      # 城・町・洞窟は下画面が印を置く．橋は道，城壁は岩山
    art.draw(G, 600, 600, kinds, seed=4)[0].save(os.path.join(a, "book.png"), optimize=True)


def pictures(data, tw, a):
    """敵・主人公・場所の印を1枚にまとめる"""
    import monsters
    pics = {"m%d" % i: monsters.picture(data, i) for i in range(39)}; pics["m39"] = pics["m38"]      # 39 番（正体）は背景の絵で描かれていて，この表には無い
    pics["hero"] = monsters.tiles(data, [(0, 0, 0, 0), (8, 0, 0, 1), (0, 8, 1, 0), (8, 8, 3, 0)], (0x35, 0x30, 0x12))
    grass = {tuple(c) for c in tw[:, :16].reshape(-1, 3)} - {(0, 0, 0)}
    for n, t in (("town", 8), ("cave", 9), ("castle", 10)):
        im = tw[:, t * 16:t * 16 + 16]; alpha = np.array([[0 if tuple(p) in grass else 255 for p in row] for row in im], np.uint8)
        if n != "cave":                                     # ふちにつながる黒（地の色）は抜く
            out = [(y, x) for y in range(16) for x in range(16) if y in (0, 15) or x in (0, 15)]
            while out:
                y, x = out.pop()
                if 0 <= y < 16 and 0 <= x < 16 and alpha[y, x] and not im[y, x].any(): alpha[y, x] = 0; out += [(y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)]
        pics[n] = np.dstack([im, alpha])
    W, x, y, rh, pos = 512, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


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
    bookmap(T, A); pictures(data, tw, A)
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
