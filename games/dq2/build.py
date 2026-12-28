"""ドラゴンクエストII の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png          … PRG $2D8B からの 1 ビットの字形 144 枚（数字・仮名・記号）
  assets/world/<行>_<列>.png … 世界地図 256x256 マスを 16 画素/マスで描き，1024x1024 画素ずつ 16 枚に分けたもの（ちかく表示用）
  assets/maps/<番号>.png   … 町・城・ほこら・洞窟・塔のマップ
  assets/data.js           … 経験値表，敵の表，名前（道具・敵・呪文），呪文の並び，出入口の表，マップの大きさ
  assets/atlas.png，atlas_l.png … 冒険の書に描いた世界地図（600 と 1000 画素．地形データから dq2_mapart.py が描き起こす）
  assets/art.png，art.js    … 敵 82 体（capture_mons.py がゲームに描かせて写す．.cache/dq2/mons.png），3 人の姿，町・城・塔などの印，船
地図の形式は maps.py．地図の絵は ROM のデータから直接組み立てる．"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

FONT = 0x2D8B          # PRG 内：字形（8 バイトずつ）
NAMES = 0x18739        # PRG 内：名前の表（$FA 区切り）．道具 62，空き 2，敵 83，空き 4，呪文 23 の順
MONS = 0x13791         # PRG 内：敵の表（15 バイトずつ 82 体）
EXP = 0x13C5F          # PRG 内：次のレベルまでの経験値（2 バイトずつ．主人公 49，サマルトリア 44，ムーンブルク 34）
SPELL_B, SPELL_F = 0x1F855, 0x1FB85     # PRG 内：呪文の並び（戦闘用／移動中用．サマルトリア 8 個，ムーンブルク 8 個．先頭がビット 7）

# フォントの並び（タイル番号 = 行*16 + 列）．theme/app.js の FONT_ROWS と同じ
ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ",
        "らりるれろわをんっゃゅょアイオカ", "キクコサシスタテトナウヌハヒフホ", "マミムメモラルレロン☀★☾♨♥ ",
        "EGHLMPVX。、\0\0゛゜？！", "「＊▶▼：‥\0\0\0\0\0\0\0\0\0ー", "じだぶド■ABCDFッ\0ど"]
CH = {r * 16 + i: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
DAKU = dict(zip("かきくけこさしすせそたちつてとはひふへほカキクコサシスタテトハヒフホウ", "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゴザジズダデドバビブボヴ"))
HANDAKU = dict(zip("はひふへほハヒフホ", "ぱぴぷぺぽパピプポ"))


def dec(bs):
    """ゲーム内の文字列（$EE＝直前の字に濁点，$EF＝半濁点）をふつうの文字列にする．リ・ヘはひらがなの字形を使っているのでそのまま"""
    out = []
    for b in bs:
        if b == 0xEE and out: out[-1] = DAKU.get(out[-1], out[-1])
        elif b == 0xEF and out: out[-1] = HANDAKU.get(out[-1], out[-1])
        else: out.append(CH.get(b, "?"))
    return "".join(out).strip()


def place(bs):
    """地名を読む．り・へ はひらがなとカタカナで同じ字形なので，カタカナの名前なら直す"""
    s = dec(bs)
    return s.translate(str.maketrans("りへべぺ", "リヘベペ")) if any("ァ" <= c <= "ヶ" for c in s) else s


# 地名が出てくる所（PRG 内の位置，バイト数）．会話などの文の中にあり，地名だけの表は無い
WORDS = {"rore": (0x18C58, 5), "sama": (0x18C5E, 6), "bruk": (0x18C65, 7), "hago": (0x18C6D, 5), "peta": (0x15C0C, 6), "rupu": (0x15E37, 6), "deru": (0x166A7, 8), "peru": (0x164E4, 6),
         "bera": (0x16693, 6), "zaha": (0x1600E, 4), "tepa": (0x162CD, 3), "riri": (0x15954, 4), "rond": (0x18DFB, 7), "lada": (0x15E48, 6), "rora": (0x15D91, 3)}


def map_names(prg):
    """マップ番号 → 呼び名．地名は ROM から，城・塔・洞窟などのふつうの言葉と階は自分で付けた"""
    w = {k: place(prg[o:o + n]) for k, (o, n) in WORDS.items()}
    shin, ryu = w["hago"] + "のしんでん", "りゅうおうのしろ"
    m = {0: shin, 1: "せかいちず", 2: w["rore"] + "のしろ 2かい", 3: w["rore"] + "のしろ", 4: w["rore"] + "のしろ ちか", 5: w["riri"], 6: w["sama"], 7: w["peta"], 8: w["peta"] + " ちか",
         9: w["bruk"], 10: w["bruk"] + " ちか", 11: w["rupu"], 12: w["lada"], 13: w["lada"] + " 2かい", 14: w["lada"] + " 2かい", 15: w["deru"], 16: w["zaha"], 17: w["tepa"], 18: w["tepa"] + " すいもん",
         19: w["peru"], 20: w["peru"] + " ちか", 21: w["bera"], 22: shin, 23: shin + " さいじょうかい", 24: ryu + " さいかそう", 43: w["rora"] + "のもん",
         44: "みずうみのどうくつ ちか1かい", 45: "みずうみのどうくつ ちか2かい", 64: "ゆうしゃのいずみ", 67: "ぬまちのどうくつ"}
    for a, b, name in ((25, 42, "ほこら"), (46, 51, "かいていのどうくつ"), (52, 54, ryu), (55, 63, w["rond"] + "へのどうくつ")):
        for i in range(a, b + 1): m[i] = name
    for a, n, name, first in ((68, 5, shin, 2), (73, 7, "つきのとう", 1), (80, 8, "だいとうだい", 1), (88, 8, "かぜのとう", 1), (96, 6, "ドラゴンのつの みなみ", 1), (102, 7, "ドラゴンのつの きた", 1)):
        for k in range(n): m[a + k] = "%s %dかい" % (name, k + first)
    return m


def save_png(img, path, colors=32):
    Image.fromarray(img).convert("P", palette=Image.ADAPTIVE, colors=colors).save(path, optimize=True)


FACE = ((0x1DDB, 0x1DFB, 0x1DCB, 0x1DEB), (0x1FDB, 0x1FFB, 0x1FCB, 0x1FEB), (0x219B, 0x21BB, 0x218B, 0x21AB))      # 3 人の正面の姿：8×8 の絵 4 枚の場所（世界地図を下へ歩かせて，画面のスプライトと照合した）
FACEPAL = ((0x36, 0x30, 0x11), (0x36, 0x19, 0x16), (0x36, 0x30, 0x13))


def atlas(T, A):
    import dq2_mapart as art
    kinds = {1: dict(wash=(150, 206, 72), a=.72, soft=.5), 2: dict(wash=(244, 206, 132), glyph="dune", edge=.3, a=.88), 7: dict(wash=(186, 178, 86), glyph="hill", edge=.2, a=.74), 5: dict(wash=(146, 132, 122), glyph="peak", edge=.3, a=.8),
             4: dict(wash=(30, 98, 196), coast=1, glyph="wave", a=.92), 3: dict(wash=(46, 136, 48), glyph="tree", edge=.25, a=.8), 6: dict(wash=(96, 172, 56), glyph="tree", edge=.1, a=.7), 8: dict(wash=(60, 70, 60), glyph="bog", edge=.3, a=.8), 19: dict(wash=(150, 200, 236), a=.9)}
    G = T.copy()
    for t in (0, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 32, 33, 34, 35): G[T == t] = 1      # 城・町・塔などは下画面が印を置く
    for n, w, z, q in (("atlas", 600, .7, 2), ("atlas_l", 1000, 1.05, 1)): art.draw(G, w, w, kinds, seed=6, glyph=z, Q=q)[0].save(os.path.join(A, n + ".png"), optimize=True)


def pictures(g, prg, rom, A):
    """敵・3 人・場所の印を 1 枚にまとめる"""
    import maps
    m = json.load(open(os.path.join(g["cache"], "mons.json"))); im = np.array(Image.open(os.path.join(g["cache"], "mons.png")).convert("RGBA")); W = im.shape[1]; pos = {"m" + k: v for k, v in m["pos"].items()}; pics = {}
    for c, a in enumerate(FACE):
        T = [gamelib.chr_tiles(None, prg[o:o + 16])[0] for o in a]; q = np.block([[T[0], T[1]], [T[2], T[3]]]); p = np.zeros((16, 16, 4), np.uint8)
        for v in (1, 2, 3): p[q == v] = maps.NESRGB[FACEPAL[c][v - 1]] + (255,)
        pics["p%d" % c] = p
    tl = maps.tiles(rom, 1); grass = {(136, 216, 0), (56, 135, 0)}
    for n, ts in (("castle", ((0, 18), (16, 17))), ("town", ((14, 15),)), ("cave", ((12,),)), ("hokora", ((11,),)), ("tower", ((10,),))):
        p = np.concatenate([np.concatenate([tl[t] for t in r], 1) for r in ts], 0)
        pics[n] = np.dstack([p, np.array([[0 if tuple(int(v) for v in c) in grass else 255 for c in row] for row in p], np.uint8)])
    x, y = 0, im.shape[0] + 1; add = np.zeros((40, W, 4), np.uint8)
    for n, p in pics.items():
        h, w = p.shape[:2]; add[:h, x:x + w] = p; pos[n] = [x, y, w, h]; x += w + 1
    Image.fromarray(np.concatenate([im, np.zeros((1, W, 4), np.uint8), add])).save(os.path.join(A, "art.png"), optimize=True)
    with open(os.path.join(A, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def build(g, theme, rom):
    import maps
    A = os.path.join(theme, "assets")
    for d in ("maps", "world"): os.makedirs(os.path.join(A, d), exist_ok=True)
    prg = gamelib.prg(rom)
    a = np.frombuffer(prg[FONT:FONT + 8 * 0x90], np.uint8).reshape(-1, 8)
    gamelib.font_png(list(np.unpackbits(a[:, :, None], axis=2)), os.path.join(A, "font.png"))

    # ---- 地図 ----
    world = maps.render_map(rom, 1)
    for r in range(4):
        for c in range(4):
            save_png(world[r * 1024:(r + 1) * 1024, c * 1024:(c + 1) * 1024], os.path.join(A, "world", "%d_%d.png" % (r, c)))
    if not os.path.exists(os.path.join(g["cache"], "mons.png")): import capture_mons; capture_mons.capture()
    atlas(maps.world_raw(rom), A); pictures(g, prg, rom, A)
    sizes = {}
    for m in range(2, maps.NMAP):
        img = maps.render_map(rom, m)
        if img is None: continue
        save_png(img, os.path.join(A, "maps", "%d.png" % m))
        sizes[m] = [img.shape[1] // 16, img.shape[0] // 16]
    img = maps.render_map(rom, 0)                    # マップ 0 は「まぼろしのローレシア城」（ハーゴンの神殿の入口）
    if img is not None: save_png(img, os.path.join(A, "maps", "0.png")); sizes[0] = [img.shape[1] // 16, img.shape[0] // 16]

    # ---- 表 ----
    assert dec(prg[NAMES:NAMES + 8]).startswith("ひのきのぼう")
    names = [dec(s) for s in prg[NAMES:NAMES + 0x800].split(b"\xfa")[:176]]
    items = [""] + names[0:62]
    mon_names = names[64:146]
    spells = [""] + names[151:174]
    assert items[1] == "ひのきのぼう" and mon_names[0] == "スライム" and mon_names[81] == "シドー" and spells[1] == "ギラ" and spells[23] == "ザオりク", (items[1], mon_names[0], mon_names[-1], spells)
    mons = [None]
    for i in range(82):
        r = prg[MONS + i * 15:MONS + i * 15 + 15]
        mons.append({"n": mon_names[i], "hp": r[0], "agi": r[4], "atk": r[5], "def": r[6]})
    raw = [prg[EXP + 2 * i] | prg[EXP + 2 * i + 1] << 8 for i in range(127)]
    assert raw[:4] == [12, 20, 40, 68]
    exp = []
    for k, (o, n) in enumerate(((0, 49), (49, 44), (93, 34))):
        d = raw[o:o + n]
        if k == 2:                                   # ムーンブルクの王女の終盤は 65536 を超える．表は下位 16 ビットだけなので，
            d = d[:28] + [v + 65536 for v in d[28:]]   # 29 番目以降に 65536 を足す（合計がちょうど 1,000,000 になる）
        assert sum(d) == 1000000, sum(d)
        exp.append([0] + list(np.cumsum(d).tolist()))    # exp[人][n-1]＝レベル n になるのに要る経験値
    sp = {"sb": list(prg[SPELL_B:SPELL_B + 8]), "pb": list(prg[SPELL_B + 8:SPELL_B + 16]),
          "sf": list(prg[SPELL_F:SPELL_F + 8]), "pf": list(prg[SPELL_F + 8:SPELL_F + 16])}
    assert sp["sb"][0] == 1 and sp["sf"][0] == 9, sp
    places = []
    for s, d, f1, f2 in maps.warps(rom):
        if s[0] != 1 or not f1: continue             # 世界地図側の入口（同じ場所の予備の入口＝印なしの行は除く）
        places.append({"x": s[1], "y": s[2], "m": d[0]})
    js = {"exp": exp, "items": items, "mons": mons, "spells": spells, "sp": sp, "places": places, "mapn": map_names(prg), "maps": sizes, "world": [256, 256]}
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as f:
        f.write("window.DQ2=" + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";")
