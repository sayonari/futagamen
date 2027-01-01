"""ドラゴンクエストIV の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png  … PRG 内のフォント（1 文字 8 バイト．数字・仮名・記号 128 字）
  assets/tiles.png … 世界地図に出てくる 16x16 の絵 37 種（ゲーム自身に描かせた画面をつないだ絵（capture_world.py）から，重なりを除いたもの）
  assets/atlas.png，atlas_l.png … 冒険の書に描いた世界地図（600 と 1000 画素．撮った地図の地形の並びから dq4_mapart.py が描き起こす）
  assets/art.png，art.js … 敵 195 種（capture_mons.py がゲームに描かせて写す．.cache/dq4/mons.png），仲間の姿，城・町などの印
  assets/data.js   … 世界地図の大きさと各マスの絵の番号，敵の強さ，装備の強さ，入口の一覧，名前の表（道具・呪文・敵・場所・仲間），呪文の並び．dq4text.py が ROM の表から読む
  assets/atlas_o1.png，atlas_o3.png … 別の世界（ゴットサイドの島・地底）を同じように描いた物
世界地図の元絵は .cache/dq4/world_full.png（別の世界は other1.png・other3.png．capture_other.py が 30 秒ほどで撮る）．無ければ capture_world.py を呼んで撮る（数分かかる）．"""
import base64, json, os, sys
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


# 正面の姿：8×8 の絵 4 枚の場所（負は左右を裏返す）と色の組．勇者，クリフト，ミネア，マーニャ，ブライ，トルネコ，ライアン，アリーナ，ホイミン（8）．
# 先頭の人を1人ずつ入れ替えて世界地図を下へ歩かせ，画面のスプライトと照合した
FACE = (((0x373E4, 0x373F4, 0x37404, 0x37414), 0), ((0x37584, 0x37594, 0x375A4, 0x375B4), 0), ((0x376E4, 0x376F4, 0x37704, 0x37714), 3), ((0x37854, 0x37864, 0x37874, 0x37884), 3), ((0x37984, 0x37994, 0x379A4, 0x379B4), 1),
        ((0x37AF4, -0x37AF4, 0x37B04, 0x37B14), 2), ((0x37C14, 0x37C24, 0x37C34, 0x37C44), 2), ((0x37DC4, -0x37DC4, 0x37DD4, 0x37DE4), 1), ((0x3AA75, 0x3AA85, 0x3AA95, 0x3AAA5), 2))
FACEPAL = ((48, 18, 25), (48, 23, 38), (48, 36, 19), (48, 38, 4))
RGB = {48: (255, 254, 255), 18: (66, 64, 255), 25: (56, 135, 0), 23: (153, 78, 0), 38: (254, 129, 112), 36: (243, 106, 255), 19: (117, 39, 254), 4: (92, 0, 126)}
MONS, POWER = 0x60044, 0x41E17      # 敵の表（22 バイトずつ：＋2 経験値，＋5 MP，＋6 HP，＋7 こうげき，＋8 しゅび，＋9 ゴールド，＋17〜20 の下位 2 ビット＝HP・こうげき・しゅび・ゴールドの上位）と，装備の強さ（道具の番号順）


def tiles_of(full):
    """世界地図の絵 → (マスごとの絵の番号，絵の一覧，マスごとの地形)．番号は多い順"""
    n = full.shape[0] // 16; t = full.reshape(n, 16, n, 16, 3).transpose(0, 2, 1, 3, 4).reshape(n * n, -1); u, inv = np.unique(t, axis=0, return_inverse=True); inv = inv.ravel()
    c = np.bincount(inv); o = np.argsort(-c, kind="stable"); rank = np.empty_like(o); rank[o] = np.arange(len(o)); ids = rank[inv].reshape(n, n); tl = u[o].reshape(-1, 16, 16, 3); kind = np.full(len(tl), 3)
    for i, q in enumerate(tl):      # 色の割合で地形を見分ける：0 海，1 森，2 岩山，3 草（町や城も），4 丘，5 砂漠，6 茂み，8 毒の沼
        a = q.reshape(-1, 3).astype(int); has = lambda *k: float((np.abs(a - k).sum(1) <= 30).mean())
        if has(66, 64, 255) > .1: kind[i] = 0
        elif has(228, 229, 148) > .6: kind[i] = 5
        elif has(0, 0, 0) > .6 and has(102, 102, 102) < .05: kind[i] = 8
        elif c[o[i]] < 60: continue
        elif has(102, 102, 102) > .2: kind[i] = 2
        elif has(153, 78, 0) > .2: kind[i] = 4
        elif has(12, 147, 0) > .25: kind[i] = 1 if has(0, 0, 0) > .3 else 6
    return ids, tl, kind[ids]


# 別の世界の場所：（世界の番号，マップ番号，x，y）は ROM の入口の表の 59 番目から．種類は撮った絵の形から．呼び名はゴットサイドだけ ROM の表，ほかは一般に知られた名前
OTHER = {26: (1, "まち", "ゴットサイド"), 44: (1, "とう", "てんくうへのとう"), 60: (1, "どうくつ", "やみのどうくつ"), 71: (1, "ほこら", ""), 69: (3, "しろ", "デスキャッスル"), 38: (3, "ほこら", ""), 42: (3, "ほこら", ""),
         39: (3, "ほこら", "けっかいのほこら"), 40: (3, "ほこら", "けっかいのほこら"), 41: (3, "ほこら", "けっかいのほこら"), 51: (3, "ほこら", "けっかいのほこら")}


def other_kind(q, n):
    """地底の絵 → 地形（色が地上とちがうので別に見分ける）．7＝溶岩"""
    a = q.reshape(-1, 3).astype(int); has = lambda *k: float((np.abs(a - k).sum(1) <= 30).mean())
    if has(181, 49, 32) + has(254, 129, 112) + has(108, 6, 0) > .3: return 7
    if n > 50 and has(102, 102, 102) > .1: return 2
    if n > 50 and has(0, 0, 0) > .7: return 8
    if has(153, 78, 0) > .02 or has(0, 82, 0) > .25: return 1
    if n > 4 and has(0, 64, 77) > .25: return 0
    return 3


def others(C, tl, places, A):
    """別の世界（1 と 3）の地図：絵の番号の並びと，冒険の書に描いた絵．絵は地上の絵の一覧 tl の後ろに足す"""
    at = {t.tobytes(): i for i, t in enumerate(tl)}; tl = list(tl); out = {}
    for w, rows in ((1, 64), (3, 54)):                              # 地底は 54 段目から下がデータの外
        f = np.asarray(Image.open(os.path.join(C, "other%d.png" % w)).convert("RGB"))[:rows * 16]; t = f.reshape(rows, 16, 64, 16, 3).transpose(0, 2, 1, 3, 4).reshape(-1, 16, 16, 3); keys = [q.tobytes() for q in t]; num = {}
        for k in keys: num[k] = num.get(k, 0) + 1
        red = max(num, key=num.get); ids = np.full(64 * 64, 255, np.uint8); G = np.zeros(64 * 64, int)
        for i, q in enumerate(t):
            k = keys[i]
            if w == 3 and other_kind(q, 0) == 7 and not (q.sum(-1) == 0).any(): q, k = np.frombuffer(red, np.uint8).reshape(16, 16, 3), red      # 溶岩の動きの途中のコマは，ふつうの溶岩にそろえる
            if k not in at: at[k] = len(tl); tl.append(q)
            ids[i] = at[k]; G[i] = other_kind(q, num[k]) if w == 3 else -1
        if w == 1:
            G = tiles_of(f)[2].ravel()                                 # 色は地上と同じなので，地上と同じ見分け方
        atlas(G.reshape(64, 64), A, (("atlas_o%d" % w, 600, .9, 2),), {7: dict(wash=(214, 74, 40), glyph="wave", edge=.2, a=.9)} if w == 3 else {})
        out[w] = {"n": 64, "ids": base64.b64encode(ids.tobytes()).decode(), "pl": [{"m": m, "x": x, "y": y, "k": OTHER[m][1], "s": OTHER[m][2]} for m, x, y in places if m in OTHER and OTHER[m][0] == w]}
    assert len(tl) < 250; return out, tl


def atlas(G, A, sizes=(("atlas", 600, .7, 2), ("atlas_l", 1000, 1.05, 1)), more={}):
    import dq4_mapart as art
    kinds = {3: dict(wash=(150, 206, 72), a=.72, soft=.5), 5: dict(wash=(244, 206, 132), glyph="dune", edge=.3, a=.88), 4: dict(wash=(186, 178, 86), glyph="hill", edge=.2, a=.74), 2: dict(wash=(146, 132, 122), glyph="peak", edge=.3, a=.8),
             0: dict(wash=(56, 108, 200), coast=1, glyph="wave", a=.9), 1: dict(wash=(46, 136, 48), glyph="tree", edge=.25, a=.8), 6: dict(wash=(96, 172, 56), glyph="tree", edge=.1, a=.7), 8: dict(wash=(60, 70, 60), glyph="bog", edge=.3, a=.8)}
    for n, w, z, q in sizes: art.draw(G, w, w, {**kinds, **more}, seed=9, glyph=z, Q=q)[0].save(os.path.join(A, n + ".png"), optimize=True)


def pictures(g, prg, full, ids, G, places, A):
    """敵・仲間・場所の印を 1 枚にまとめる"""
    m = json.load(open(os.path.join(g["cache"], "mons.json"))); im = np.array(Image.open(os.path.join(g["cache"], "mons.png")).convert("RGBA")); W = im.shape[1]; pos = {"m" + k: v for k, v in m["pos"].items()}; pics = {}
    for c, (o, a) in enumerate(FACE):
        T = [gamelib.chr_tiles(None, prg[abs(q):abs(q) + 16])[0][:, ::-1 if q < 0 else 1] for q in o]; q = np.block([[T[0], T[1]], [T[2], T[3]]]); p = np.zeros((16, 16, 4), np.uint8)
        for v in (1, 2, 3): p[q == v] = RGB[FACEPAL[a][v - 1]] + (255,)
        pics["p%d" % c] = p
    num = np.bincount(ids.ravel()); grass = {(92, 228, 48), (12, 147, 0)}; en = {"しろ": "castle", "まち": "town", "とう": "tower", "どうくつ": "cave", "ほこら": "hokora"}
    for q in places:                                   # その場所のまわりの，めずらしい絵のマスをひとまとまりとして切り抜く
        n = en.get(q["k"])
        if not n or n in pics or not G[q["y"], q["x"]]: continue      # 水の上から入る洞窟は飛ばす
        cells = {(q["x"], q["y"])}; todo = [(q["x"], q["y"])]
        while todo:
            x, y = todo.pop()
            for x2, y2 in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (x2, y2) not in cells and 0 <= x2 < 256 and 0 <= y2 < 256 and num[ids[y2, x2]] < 13 and G[y2, x2] and max(abs(x2 - q["x"]), abs(y2 - q["y"])) < 2: cells.add((x2, y2)); todo.append((x2, y2))
        x0, x1 = min(c[0] for c in cells), max(c[0] for c in cells); y0, y1 = min(c[1] for c in cells), max(c[1] for c in cells); p = full[y0 * 16:y1 * 16 + 16, x0 * 16:x1 * 16 + 16]
        pics[n] = np.dstack([p, np.array([[0 if tuple(int(v) for v in c) in grass else 255 for c in row] for row in p], np.uint8)])
    x, y = 0, im.shape[0] + 1; add = np.zeros((50, W, 4), np.uint8)
    for n, p in pics.items():
        h, w = p.shape[:2]; add[:h, x:x + w] = p; pos[n] = [x, y, w, h]; x += w + 1
    Image.fromarray(np.concatenate([im, np.zeros((1, W, 4), np.uint8), add])).save(os.path.join(A, "art.png"), optimize=True)
    with open(os.path.join(A, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def build(g, theme, rom):
    A = os.path.join(theme, "assets"); os.makedirs(A, exist_ok=True)
    gamelib.font_png(list(font_tiles(rom)), os.path.join(A, "font.png"))
    C = g["cache"]; full = os.path.join(C, "world_full.png")
    if not os.path.exists(full):
        import capture_world; capture_world.capture()
    if not os.path.exists(os.path.join(C, "mons.png")): import capture_mons; capture_mons.capture()
    Image.MAX_IMAGE_PIXELS = None; full = np.asarray(Image.open(full).convert("RGB")); n = full.shape[0] // 16; ids, tl, G = tiles_of(full); atlas(G, A)
    if not os.path.exists(os.path.join(C, "other3.png")): import capture_other; capture_other.capture()
    import dq4text; N = dq4text.load(gamelib.prg(rom)); oth, tl = others(C, tl, N["places"][OVERWORLD_PLACES:], A)
    sheet = np.zeros(((len(tl) + 15) // 16 * 16, 256, 3), np.uint8)
    for i, t in enumerate(tl): sheet[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16] = t
    Image.fromarray(sheet).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "tiles.png"), optimize=True)
    # 名前の表と世界地図の入口（どちらも ROM の中の表をそのまま読む）
    names = {m: N["towns"][i] for m, i in TOWN_OF_MAP.items()}; names.update(EXTRA_NAMES)
    places = [{"m": m, "x": x, "y": y, "k": kind(m)} for m, x, y in N["places"][:OVERWORLD_PLACES]]
    prg = gamelib.prg(rom); pictures(g, prg, full, ids, G, places, A)
    def mon(i): r = prg[MONS + i * 22:MONS + i * 22 + 22]; return {"hp": r[6] | (r[17] & 3) << 8, "atk": r[7] | (r[18] & 3) << 8, "def": r[8] | (r[19] & 3) << 8, "exp": r[2] | r[3] << 8, "g": r[9] | (r[20] & 3) << 8}
    assert mon(92)["def"] == 1023 and mon(168)["exp"] == 30010, (mon(92), mon(168))      # メタルスライム，メタルキング
    D = {"world": [n, n], "other": oth, "places": places, "mapn": names, "ids": base64.b64encode(ids.astype(np.uint8).tobytes()).decode(), "ms": [mon(i) for i in range(211)], "power": list(prg[POWER:POWER + 80])}
    D.update({k: N[k] for k in ("spells", "classes", "items", "mons", "battle", "field", "who", "guest")})
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as f:
        f.write("window.DQ4=" + json.dumps(D, separators=(",", ":"), ensure_ascii=False) + ";")
