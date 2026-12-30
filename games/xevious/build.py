"""ゼビウスの素材：隠れキャラ（ソル・スペシャルフラッグ）の出現表を，手元の ROM の「エリアごとの地上物の表」から読んで assets/romdata.js に書く（ROM 由来なので git に入れない）．
表の形（$CA03〜の処理を読んで確かめた．trace_map.py が同じ処理を 6502 エミュレータで動かした結果と一致）：
  エリア n の表の先頭番地 = $A8B3+2n にある．先頭 1 バイトは地形の位置，そのあと [行, 種類, …] が 0 の行まで続く．
  項目の長さは種類で決まる：$28 $2C $32 $34 $4A は 2 バイト，$2E は 3 バイト，ほかは 4 バイト．
  種類 $26＝ソル（3 バイト目×8 が横位置），$28＝スペシャルフラッグ（横位置は出るときの乱数で決まる）"""
import json, os
import numpy as np
from PIL import Image
import gamelib

LEN = {0x28: 2, 0x2C: 2, 0x32: 2, 0x34: 2, 0x4A: 2, 0x2E: 3}


def parse(prg, top=0xA8B3):
    def w(a): return prg[a - 0x8000] | prg[a - 0x7FFF] << 8
    out = []
    for area in range(16):
        p = w(top + area * 2) - 0x8000 + 1
        for _ in range(400):
            row, typ = prg[p], prg[p + 1]
            if row == 0: break
            if typ == 0x26: out.append([area, row, "S", prg[p + 2] * 8])
            if typ == 0x28: out.append([area, row, "F", -1])
            p += LEN.get(typ, 4)
    return out


SHIP = ((66, 64, 255), (200, 48, 40), (255, 255, 255))                          # 色番号 1〜3


def art(rom, a):
    """自機の絵 art.png（位置の表 art.js）と，背景の絵 256 枚 chr.png（色番号のまま．レーダーの地形を描く材料）"""
    t = gamelib.chr_tiles(rom); q = np.zeros((16, 16, 4), np.uint8)
    for k, n in enumerate((0x28, 0x29, 0x2A, 0x2B)):
        for v in (1, 2, 3): q[k // 2 * 8:k // 2 * 8 + 8, k % 2 * 8:k % 2 * 8 + 8][t[n] == v] = SHIP[v - 1] + (255,)
    Image.fromarray(q).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps({"ship": [0, 0, 16, 16]}, separators=(",", ":")) + ";")
    gamelib.font_png([(x == 1) | (x == 2) | (x == 3) for x in t[:0x28].astype(int)], os.path.join(a, "font.png"))
    Image.fromarray(t[256:512].reshape(16, 16, 8, 8).transpose(0, 2, 1, 3).reshape(128, 128) * 85).save(os.path.join(a, "chr.png"), optimize=True)


def build(g, theme, rom):
    art(rom, os.path.join(theme, "assets"))
    hidden = parse(gamelib.prg(rom), 0xA8D5 if g.get("tag") == "us" else 0xA8B3)      # 米国版は表の場所が違う（中身は同じ）
    with open(os.path.join(theme, "assets", "romdata.js"), "w") as f:
        f.write("window.XV_ROM={hidden:%s};" % str(hidden).replace("'", '"').replace(" ", ""))
