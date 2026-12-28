"""ドラゴンクエストIII の素材．どれも手元の ROM から作る（dist/ にだけ置く）．
  assets/font.png         … PRG 内の文字の絵（1 ビット／画素．$175B5 から 8 バイトずつ）144 枚
  assets/world_tiles.png  … 世界地図に出てくる 16x16 の絵（ゲームに描かせて撮ったもの．重複なし）
  assets/world_small.png  … 世界地図 256x256 マスを 1 マス 4 画素に縮めた全体図
  assets/data.js          … 名前（道具・呪文・敵・職業），呪文の並び順の表，世界地図の各マスの絵の番号，場所の一覧
世界地図は .cache/dq3/world_full.png・world_tiles.png・world_ids.npy（capture_tiles.py が撮る．数分），
場所の一覧は .cache/dq3/places.json（explore_places.py が調べる．数分）．無ければここから呼ぶ．"""
import base64, json, os, subprocess, sys
import numpy as np
from PIL import Image
import gamelib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dq3text as tx

FONT, NAMES, SPELL_ORDER, CLASSES, PLACE_NAMES = 0x175B5, 0x28000, 0x22BA, 0x3B078, 0x28477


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
    Image.MAX_IMAGE_PIXELS = None
    Image.open(need[1]).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "world_tiles.png"), optimize=True)
    Image.open(need[0]).convert("RGB").resize((1024, 1024), Image.BOX).convert("P", palette=Image.ADAPTIVE, colors=64).save(os.path.join(A, "world_small.png"), optimize=True)
    ids = np.load(need[2]); assert ids.shape == (256, 256) and ids.max() < 256
    places = [{k: p[k] for k in ("x", "y", "w", "h", "kind", "map")} for p in json.load(open(os.path.join(C, "places.json")))]
    js = {"items": items, "spells": spells, "mons": mons, "classes": classes, "home": home, "order": order, "places": places,
          "equipPower": list(prg[0x27990:0x27990 + 76]), "ntiles": int(ids.max()) + 1, "ids": base64.b64encode(ids.astype(np.uint8).tobytes()).decode()}
    with open(os.path.join(A, "data.js"), "w", encoding="utf-8") as fo:
        fo.write("window.DQ3=" + json.dumps(js, ensure_ascii=False, separators=(",", ":")) + ";")
