"""さんまの名探偵の素材：フォント（CHR のタイル $400〜$47F．ひらがな・カタカナ・記号）と，話し手の名前の表・地図の升目の表（data.js）．
話し手の名前は PRG $1A702 から 5 バイトずつ（4 文字＋区切り $3A）31 人ぶん．番号は RAM $3E（話し手）と同じ．
  文の先頭の 1 バイト（話し手の符号＝5，10，15，…）を表 $A6DE（バンク13）で引いた番号が $3E で，符号−5 がそのまま名前の表の位置になっている．
  フォントの絵で確かめた文字：$56＝ブ，$62＝じ，$6E＝ッ，$6F＝ャ．
地図の升目の表（バンク15 $F2CF／$F307．横 8×縦 7．1 升 32 画素）：升 → 場所番号（$FF＝何もない）．
  $F2CF はふつうの地図，$F307 は場所番号が 2〜7・$23 のとき（別荘の中）に使われる．
ゲームの絵（assets/art.png）は art.json の覚え書き（ROM のどこをどの色で並べるか）から作る．"""
# 独自：フォントと表
import json, os
import gamelib
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAL = ('666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0700 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000 '
       'adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000 '
       'fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000 '
       'fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000').split()
PAL = [tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) for s in PAL]


_dump = {}


def tile(rom, off, flip=0):
    if off >> 24:                  # ROM に素のまま入っていない絵（圧縮）：capture_art.py が写した絵のメモリ（.cache/<id>/chr番号.bin）から取る
        k = (off >> 24) - 1
        if k not in _dump:
            p = os.path.join(os.path.dirname(os.path.dirname(HERE)), ".cache", os.path.basename(HERE), "chr%d.bin" % k)
            if not os.path.exists(p): raise SystemExit("先に python3 games/%s/capture_art.py を実行してください" % os.path.basename(HERE))
            _dump[k] = open(p, "rb").read()
        rom, off = _dump[k], off & 0xFFFFFF
    b = np.frombuffer(rom[off:off + 16], np.uint8)
    m = np.unpackbits(b[:8, None], axis=1) | (np.unpackbits(b[8:, None], axis=1) << 1)
    if flip & 1: m = m[:, ::-1]
    if flip & 2: m = m[::-1]
    return m


def picture(rom, a):
    im = np.zeros((a["h"], a["w"], 4), np.uint8)
    if a.get("bg") is not None: im[:] = PAL[a["bg"]] + (255,)
    for x, y, off, flip, *c in reversed(a["t"]):
        m = tile(rom, off, flip)
        for v in (1, 2, 3): im[y:y + 8, x:x + 8][m == v] = PAL[c[v - 1]] + (255,)
    if a.get("key") is not None: im[(im[:, :, :3] == PAL[a["key"]]).all(2)] = 0          # 空の色などを抜く
    return im


def atlas(pics, theme):
    """絵を 1 枚にまとめる"""
    W, x, y, rh, pos = 512, 0, 0, 0, {}
    for n in sorted(pics, key=lambda n: (-pics[n].shape[0], n)):
        h, w = pics[n].shape[:2]
        if x + w > W: x, y, rh = 0, y + rh + 1, 0
        pos[n] = [x, y, w, h]; x += w + 1; rh = max(rh, h)
    sheet = np.zeros((y + rh, W, 4), np.uint8)
    for n, (x, y, w, h) in pos.items(): sheet[y:y + h, x:x + w] = pics[n]
    Image.fromarray(sheet).save(os.path.join(theme, "assets", "art.png"), optimize=True)
    open(os.path.join(theme, "assets", "art.js"), "w", encoding="utf-8").write("window.ART=" + json.dumps(pos, ensure_ascii=False, separators=(",", ":")) + ";\n")


def font(rom, f, theme):
    """f: {"off": 先頭の字の ROM の位置の並び, "plane": 字の色（null は 0 以外すべて）}"""
    a = np.zeros((-(-len(f["off"]) // 16) * 8, 128, 4), np.uint8)
    for i, o in enumerate(f["off"]):
        if o < 0: continue
        m = tile(rom, o); m = (m == f["plane"]) if f.get("plane") is not None else m > 0
        r, c = divmod(i, 16); a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][m] = 255
    Image.fromarray(a).save(os.path.join(theme, "assets", "font.png"), optimize=True)


def base(g, theme, rom):
    j = json.load(open(os.path.join(g["dir"], "art.json"), encoding="utf-8"))
    if j.get("font"): font(rom, j["font"], theme)
    if j.get("chr"): Image.fromarray(np.vstack([np.hstack([tile(rom, j["chr"] + (r * 16 + c) * 16) for c in range(16)]) for r in range(16)]) * 85).save(os.path.join(theme, "assets", "chr.png"), optimize=True)      # 背景の絵 256 枚（色番号のまま）
    return {n: picture(rom, a) for n, a in j["art"].items()}


H = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん"


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    font = [tiles[0x400 + i].copy() for i in range(0x80)]
    for dst, src in ((0x7E, 0x34), (0x7F, 0x35)):        # 濁点・半濁点を，1 段上のマスの右下に来るようにずらした絵を足す（下画面の「上に置く」方式用）
        t = font[src] * 0; t[4:8, 4:8] = font[src][0:4, 0:4]; font[dst] = t
    gamelib.font_png(font, os.path.join(theme, "assets", "font.png"))
    T = {0x33: "ょ", 0x31: "ゃ", 0x32: "ゅ", 0x30: "っ", 0x3D: "ー", 0x3F: "", 0x6E: "ッ", 0x6F: "ャ", 0x56: "ブ", 0x62: "じ"}
    for i, c in enumerate(H): T.setdefault(i, c); T.setdefault(i + 0x40, chr(ord(c) + 0x60))
    names = ["".join(T.get(c, "？") for c in prg[0x1A702 + i * 5:0x1A702 + i * 5 + 4]) for i in range(31)]
    open(os.path.join(theme, "assets", "data.js"), "w", encoding="utf-8").write("window.SANMA_DATA=" + json.dumps({"names": names, "gridA": list(prg[0x1F2CF:0x1F2CF + 56]), "gridB": list(prg[0x1F307:0x1F307 + 56])}, ensure_ascii=False) + ";\n")
    atlas(base(g, theme, rom), theme)
