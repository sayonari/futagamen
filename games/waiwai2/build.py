"""ワイワイワールド2 の素材：フォント（数字・かな．CHR-ROM から），ワールドの題名（PRG の題名の画面から），顔の絵．
先に python3 games/waiwai2/capture_states.py と games/waiwai2/capture_assets.py で .cache/waiwai2/faces.png を作っておく．"""
import json, os, shutil, unicodedata
import numpy as np
import gamelib

DIGITS = 8032         # 0〜9
KANA = 8064           # あ〜（16 枚×8 段：ひらがな 4 段，カタカナ 4 段）

# 題名の画面（ワールド 12 個ぶん．$07D7 の順）の並びが始まる PRG 内の位置．形式：ビット7 が立った字＝続く n 個をそのまま，立っていない字＝次の 1 個を n 回
TITLES = (0x1D8F4, 0x1DA77, 0x1DC07, 0x1DDA4, 0x1DF4B, 0x1E0FB, 0x1E29A, 0x1E456, 0x1E618, 0x1E7D6, 0x1E990, 0x1EB5D)
HIRA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんゃゅょっー"
CH = {0x80 + i: c for i, c in enumerate(HIRA)}
CH.update({0xC0 + i: c for i, c in enumerate("アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン")})
CH.update({0xB4: "？", 0xB5: "！", 0xF1: "ッ", 0xF2: "\u309a", 0xF3: "\u3099", 0xB3: "…", 0x7A: "G", 0x76: "O"})


def title(prg, p):
    """題名の画面を展開し，番号の行より下の字をつなげて返す（濁点は 1 段上のマスにある）"""
    a = []
    while len(a) < 32 * 12:
        n = prg[p]; a += prg[p + 1:p + 1 + (n & 0x7F)] if n & 0x80 else [prg[p + 1]] * n; p += 1 + (n & 0x7F) if n & 0x80 else 2
    out = []
    for r in range(4, 12):
        s = "".join(CH.get(a[r * 32 + c], " ") + (CH[a[(r - 1) * 32 + c]] if a[r * 32 + c] >= 0x80 and a[(r - 1) * 32 + c] in (0xF2, 0xF3) else "") for c in range(5, 31) if a[r * 32 + c] not in (0xF2, 0xF3))
        if s.strip(): out.append(" ".join(s.split()))
    return unicodedata.normalize("NFC", " ".join(out)).replace("……", "…").replace("……", "…").replace("！！", "!!").replace("！？", "!?").replace(" ？", "？").replace(" !?", "!?")


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom)
    ids = [DIGITS + i for i in range(10)] + [None] * 6 + [KANA + i for i in range(128)]
    glyphs = [np.zeros((8, 8), np.uint8) if t is None else (tiles[t] != 3).astype(np.uint8) for t in ids]      # 3 番の色が地，それ以外が字
    assert 8 < glyphs[1].sum() < 40 and 8 < glyphs[16].sum() < 48, "フォントが想定の場所にない"
    gamelib.font_png(glyphs, os.path.join(theme, "assets", "font.png"))
    names = [title(gamelib.prg(rom), p) for p in TITLES]
    assert all(8 < len(n) < 32 for n in names), "題名が想定の場所にない"
    open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8").write("window.WAIWAI2=" + json.dumps({"titles": names}, ensure_ascii=False) + ";")
    src = os.path.join(g["cache"], "faces.png")
    if not os.path.exists(src): raise SystemExit("先に games/waiwai2/capture_states.py と capture_assets.py を実行してください")
    shutil.copy(src, os.path.join(theme, "assets", "faces.png"))
