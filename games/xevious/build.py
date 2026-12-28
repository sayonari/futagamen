"""ゼビウスの素材：隠れキャラ（ソル・スペシャルフラッグ）の出現表を，手元の ROM の「エリアごとの地上物の表」から読んで assets/romdata.js に書く（ROM 由来なので git に入れない）．
表の形（$CA03〜の処理を読んで確かめた．trace_map.py が同じ処理を 6502 エミュレータで動かした結果と一致）：
  エリア n の表の先頭番地 = $A8B3+2n にある．先頭 1 バイトは地形の位置，そのあと [行, 種類, …] が 0 の行まで続く．
  項目の長さは種類で決まる：$28 $2C $32 $34 $4A は 2 バイト，$2E は 3 バイト，ほかは 4 バイト．
  種類 $26＝ソル（3 バイト目×8 が横位置），$28＝スペシャルフラッグ（横位置は出るときの乱数で決まる）"""
import os
import gamelib

LEN = {0x28: 2, 0x2C: 2, 0x32: 2, 0x34: 2, 0x4A: 2, 0x2E: 3}


def parse(prg):
    def w(a): return prg[a - 0x8000] | prg[a - 0x7FFF] << 8
    out = []
    for area in range(16):
        p = w(0xA8B3 + area * 2) - 0x8000 + 1
        for _ in range(400):
            row, typ = prg[p], prg[p + 1]
            if row == 0: break
            if typ == 0x26: out.append([area, row, "S", prg[p + 2] * 8])
            if typ == 0x28: out.append([area, row, "F", -1])
            p += LEN.get(typ, 4)
    return out


def build(g, theme, rom):
    hidden = parse(gamelib.prg(rom))
    with open(os.path.join(theme, "assets", "romdata.js"), "w") as f:
        f.write("window.XV_ROM={hidden:%s};" % str(hidden).replace("'", '"').replace(" ", ""))
