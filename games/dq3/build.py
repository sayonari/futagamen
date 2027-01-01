"""ドラゴンクエストIII の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png         … PRG 内の文字の絵（1 ビット／画素．$175B5 から 8 バイトずつ）144 枚
  assets/world_tiles.png  … 世界地図に出てくる 16x16 の絵（ゲームに描かせて撮ったもの．重複なし）
  assets/atlas.png，atlas_l.png … 冒険の書に描いた世界地図（600 と 1000 画素．撮った地図の地形の並びから dq3_mapart.py が描き起こす）
  assets/atlas_u.png，atlas_ul.png … 同じく下の世界
  assets/art.png，art.js … 敵 139 体（capture_mons.py がゲームに描かせて写す），職業ごとの姿 16，町・城・塔などの印
  assets/data.js          … 名前（道具・呪文・敵・職業），呪文の並び順の表，世界地図の各マスの絵の番号，場所の一覧，敵の強さ
世界地図は .cache/dq3/world_full.png・world_tiles.png・world_ids.npy（capture_tiles.py が撮る．数分），
下の世界は under_ids.npy・under_tiles.png・places_under.json（capture_under.py と explore_places.py under．約45秒），
場所の一覧は .cache/dq3/places.json（explore_places.py が調べる．数分），敵の絵は .cache/dq3/mons.png（capture_mons.py．20 秒）．無ければここから呼ぶ．"""
import base64, json, os, subprocess, sys
import numpy as np
from PIL import Image
import gamelib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dq3text as tx

FONT, NAMES, SPELL_ORDER, CLASSES, PLACE_NAMES = 0x175B5, 0x28000, 0x22BA, 0x3B078, 0x28477

# 絵の番号（capture_tiles.py が多い順に付けたもの）→ 地形．決まった並びではないので，絵の画素の CRC32 で見分ける
MONS, RURA = 0x32F8, 0x1B616
# 職業（＋8＝女）の正面の姿：16x16 の絵の場所（PRG．8x8 が 4 枚）と色の組．仲間を職業ごとに入れ替えて世界地図に出し，画面のスプライトと照合した
FACE = {0: (0x20080, 0), 1: (0x20E30, 2), 2: (0x213A0, 0), 3: (0x20600, 2), 4: (0x20260, 1), 5: (0x20FE0, 0), 6: (0x216D0, 3), 7: (0x20950, 1),
        8: (0x20080, 0), 9: (0x20D00, 3), 10: (0x21540, 2), 11: (0x207A0, 2), 12: (0x20440, 1), 13: (0x21200, 0), 14: (0x217A0, 3), 15: (0x20B50, 1)}
FACEPAL = (15, 54, 48, 17, 15, 54, 21, 3, 15, 54, 48, 27, 15, 54, 26, 6)


# 下の世界の，町でない場所の呼び名（一般に知られた名前．場所は絵から，塔・ほこら・城は入って形を見た）
UN = 160
UNDER_SPOT = {(100, 9): "ルビスのとう", (24, 13): "ガライのいえ", (47, 21): "まおうのつめあと", (123, 53): "ぬまちのどうくつ", (67, 57): "ゾーマのしろ", (48, 66): "いわやまのどうくつ", (125, 118): "せいなるほこら", (99, 122): "せいれいのほこら"}


def terrain(ids, sheet):
    """世界地図の絵の番号 → 地形の種類（0 海，1 森，2 岩山，3 草，4 丘，5 砂漠，6 氷，7 茂み，8 毒の沼）．色の割合で見分ける"""
    kind = np.full(int(ids.max()) + 1, 3); num = np.bincount(ids.ravel().astype(int))
    for i in range(len(kind)):
        t = sheet[i // 16 * 16:i // 16 * 16 + 16, i % 16 * 16:i % 16 * 16 + 16].reshape(-1, 3).astype(int)
        has = lambda *c: float((np.abs(t - c).sum(1) <= 30).mean())
        blue, white, grass, dark, sand, black, gray = has(21, 95, 217), has(255, 254, 255), has(136, 216, 0), has(56, 135, 0), has(247, 216, 165), has(0, 0, 0), has(173, 173, 173) + has(102, 102, 102)
        if blue > .3: kind[i] = 0
        elif sand > .6: kind[i] = 5
        elif num[i] < 60: pass                                     # 町・城・橋など（下画面が印を置く）
        elif white > .4: kind[i] = 6
        elif black > .6: kind[i] = 8
        elif gray > .35: kind[i] = 2
        elif sand > .1: kind[i] = 4
        elif black > .15: kind[i] = 1 if black > .3 else 7
    return kind[ids]


def atlas(G, A, names=("atlas", "atlas_l")):
    import dq3_mapart as art
    kinds = {3: dict(wash=(150, 206, 72), a=.72, soft=.5), 5: dict(wash=(244, 206, 132), glyph="dune", edge=.3, a=.88), 4: dict(wash=(186, 178, 86), glyph="hill", edge=.2, a=.74), 2: dict(wash=(146, 132, 122), glyph="peak", edge=.3, a=.8),
             0: dict(wash=(36, 112, 190), coast=1, glyph="wave", a=.9), 1: dict(wash=(46, 136, 48), glyph="tree", edge=.25, a=.8), 7: dict(wash=(96, 172, 56), glyph="tree", edge=.1, a=.7), 6: dict(wash=(236, 246, 252), edge=.4, a=.95), 8: dict(wash=(60, 70, 60), glyph="bog", edge=.3, a=.8)}
    for n, w, z, q in ((names[0], 600, .7, 2), (names[1], 1000, 1.05, 1)): art.draw(G, w, w, kinds, seed=4, glyph=z, Q=q)[0].save(os.path.join(A, n + ".png"), optimize=True)


def pictures(prg, C, ids, sheet, places, A):
    """敵・職業の姿・場所の印を 1 枚にまとめる"""
    m = json.load(open(os.path.join(C, "mons.json"))); im = np.array(Image.open(os.path.join(C, "mons.png")).convert("RGBA")); W = im.shape[1]; pos = {"m" + k: v for k, v in m["pos"].items()}; pics = {}
    for c, (o, a) in FACE.items():
        T = gamelib.chr_tiles(None, prg[o:o + 64]); q = np.block([[T[0], T[1]], [T[2], T[3]]]) if c != 14 else np.block([[T[0], T[0][:, ::-1]], [T[1], T[2]]]); p = np.zeros((16, 16, 4), np.uint8)
        for v in (1, 2, 3): p[q == v] = tx.RGB[FACEPAL[a * 4 + v]] + (255,)
        pics["c%d" % c] = p
    grass = {(136, 216, 0), (56, 135, 0)}
    for q in places:
        n = q["kind"] + ("2" if q["kind"] == "town" and q["w"] == 2 else "")
        if n in pics: continue
        p = np.zeros((q["h"] * 16, q["w"] * 16, 4), np.uint8)
        for j in range(q["h"]):
            for i in range(q["w"]):
                t = int(ids[q["y"] + j, q["x"] + i]); p[j * 16:j * 16 + 16, i * 16:i * 16 + 16, :3] = sheet[t // 16 * 16:t // 16 * 16 + 16, t % 16 * 16:t % 16 * 16 + 16]
        p[..., 3] = np.array([[0 if tuple(int(v) for v in c[:3]) in grass and n != "pyramid" else 255 for c in row] for row in p], np.uint8); pics[n] = p
    x, y, rh = 0, im.shape[0] + 1, 0; add = np.zeros((80, W, 4), np.uint8)
    for n, p in pics.items():
        h, w = p.shape[:2]; add[:h, x:x + w] = p; pos[n] = [x, y, w, h]; x += w + 1
    Image.fromarray(np.concatenate([im, np.zeros((1, W, 4), np.uint8), add])).save(os.path.join(A, "art.png"), optimize=True)
    with open(os.path.join(A, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(pos, separators=(",", ":")) + ";")


def build(g, theme, rom):
    A = os.path.join(theme, "assets"); os.makedirs(A, exist_ok=True)
    prg = gamelib.prg(rom); C = g["cache"]
    # ---- 文字 ----
    f = np.unpackbits(np.frombuffer(prg[FONT:FONT + 0x90 * 8], np.uint8).reshape(-1, 8, 1), axis=2)
    gamelib.font_png(list(f), os.path.join(A, "font.png"))
    # ---- 名前 ----
    assert tx.fixed(prg[NAMES + 0x10:NAMES + 0x19], 7) == "ひのきのぼう"
    items = [tx.fixed(prg[NAMES + 0x10 + i * 9:NAMES + 0x19 + i * 9], 7) for i in range(125)]
    spells = [tx.fixed(prg[NAMES + 0x52D + i * 7:NAMES + 0x534 + i * 7], 5) for i in range(62)]
    p = NAMES + 0x6DF; mons = []
    for i in range(139):
        e = prg.index(b"\xff", p); mons.append(tx.ffstr(prg[p:e + 1])); p = e + 1
    assert mons[0] == "スライム" and mons[138] == "カンダタこぶん"
    classes = [tx.fixed(prg[CLASSES + i * 8:CLASSES + i * 8 + 8], 6) for i in range(8)]      # 6 文字＋濁点の位置＋文字数
    assert classes[0] == "ゆうしゃ" and classes[6] == "ぶとうか"
    home = "".join({"り": "リ", "へ": "ヘ"}.get(c, c) for c in tx.fixed(prg[PLACE_NAMES:PLACE_NAMES + 9], 7))      # 地名の表の先頭（はじまりの町）．仮名の字形がひらがなと同じ字を直す
    # 呪文の並び順（覚えた呪文のビット → 呪文番号）：勇者（戦闘 24・移動中 8），魔法使い系（24・8），僧侶系（24・8）
    o = prg[SPELL_ORDER:SPELL_ORDER + 96]; assert o[:4] == bytes([0, 0x1A, 0x15, 0x2A])
    order = [list(o[i * 32:i * 32 + 32]) for i in range(3)]
    # ---- 世界地図 ----
    need = [os.path.join(C, n) for n in ("world_full.png", "world_tiles.png", "world_ids.npy")]
    if not all(os.path.exists(n) for n in need): subprocess.check_call([sys.executable, os.path.join(HERE, "capture_tiles.py"), "10"])
    if not os.path.exists(os.path.join(C, "places.json")): subprocess.check_call([sys.executable, os.path.join(HERE, "explore_places.py")])
    if not os.path.exists(os.path.join(C, "under_ids.npy")): subprocess.check_call([sys.executable, os.path.join(HERE, "capture_under.py")])      # 下の世界．絵は上の世界の並びの後ろに足してある
    if not os.path.exists(os.path.join(C, "places_under.json")): subprocess.check_call([sys.executable, os.path.join(HERE, "explore_places.py"), "under"])
    need[1] = os.path.join(C, "under_tiles.png"); Image.MAX_IMAGE_PIXELS = None
    Image.open(need[1]).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "world_tiles.png"), optimize=True)
    ids = np.load(need[2]); assert ids.shape == (256, 256) and ids.max() < 256
    places = [{k: p[k] for k in ("x", "y", "w", "h", "kind", "map")} for p in json.load(open(os.path.join(C, "places.json")))]
    if not os.path.exists(os.path.join(C, "mons.png")): subprocess.check_call([sys.executable, os.path.join(HERE, "capture_mons.py")])
    sheet = np.array(Image.open(need[1]).convert("RGB")); atlas(terrain(ids, sheet), A); pictures(prg, C, ids, sheet, places, A)
    # 町の名前：ルーラの行き先の表（4 バイトずつ．先頭 2 つが X，Y）と，同じ順に並ぶ地名の表を組にする．15 番目からは下の世界
    names = [tx.fixed(prg[PLACE_NAMES + i * 9:PLACE_NAMES + i * 9 + 9], 7, True) for i in range(20)]; assert tuple(prg[RURA:RURA + 2]) == (172, 219)
    for i in range(15):
        x, y = prg[RURA + i * 4], prg[RURA + i * 4 + 1]; near = [p for p in places if abs(p["x"] + p["w"] / 2 - .5 - x) <= 2 and -3 <= p["y"] - y <= 1 and p["kind"] in ("town", "castle")]
        if near: near[0]["n"] = i
        else: places.append({"x": x + 1, "y": y - 2, "w": 1, "h": 1, "kind": "oasis" if i == 6 else "town", "map": None, "n": i})      # 地図に絵の無い町（オアシスの中の城，雲や木にかくれた国）
    # ---- 下の世界（アレフガルド）：横 158 × 縦 134．下画面では 160×160 の正方形として扱い，外側は 255
    uid = np.load(os.path.join(C, "under_ids.npy")); uh, uw = uid.shape; low = [{k: p[k] for k in ("x", "y", "w", "h", "kind", "map")} for p in json.load(open(os.path.join(C, "places_under.json")))]; pad = np.full((UN, UN), 255, np.uint8); pad[:uh, :uw] = uid
    sheet = np.array(Image.open(need[1]).convert("RGB")); g = np.zeros((UN, UN), int); g[:uh, :uw] = terrain(uid, sheet); atlas(g, A, ("atlas_u", "atlas_ul"))
    for i in range(15, 20):
        x, y = prg[RURA + i * 4], prg[RURA + i * 4 + 1]; near = [p for p in low if abs(p["x"] + p["w"] / 2 - .5 - x) <= 2 and -3 <= p["y"] - y <= 1 and p["kind"] == "town"]; assert len(near) == 1, ("下の世界の町", i); near[0]["n"] = i
    for p in low: p.update({"s": UNDER_SPOT[p["x"], p["y"]]} if (p["x"], p["y"]) in UNDER_SPOT else {})
    js = {"names": names, "ms": [tx.monster(prg[MONS + i * 23:MONS + i * 23 + 23]) for i in range(139)], "items": items, "spells": spells, "mons": mons, "classes": classes, "home": home, "order": order, "places": places, "low": low, "un": UN, "uids": base64.b64encode(pad.tobytes()).decode(),
          "equipPower": list(prg[0x27990:0x27990 + 76]), "ntiles": int(uid.max()) + 1, "ids": base64.b64encode(ids.astype(np.uint8).tobytes()).decode()}
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as fo:
        fo.write("window.DQ3=" + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";")
