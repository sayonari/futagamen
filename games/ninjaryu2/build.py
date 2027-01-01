"""忍者龍剣伝II の素材を，手元の ROM の表から作る（撮影はしない）．中身は njrom.py，人物と物の部品の並びは sprites.json（数字だけ．絵は入っていない）"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
for m in ("njrom",): sys.modules.pop(m, None)
from njrom import assets


def art_writes(prg):
    """忍術 0〜4 について，ゲームが忍術を取ったときに書きかえる番地と値（バンク4 $98EB〜$9921 と同じ結果になる並び）．
    物体の枠 8・9・10（術の弾）と枠 3（画面上部の忍術の絵）の動きの番号・残りコマ数・絵の番号・台本の位置，
    術の型（$04E0〜$04E2），$C0，最後に $7D（忍術の番号）"""
    B = lambda a: prg[a]                                   # バンク4（$8000〜）は PRG の同じ位置
    def script(anim):                                      # 動きの台本（バンク1 を $A000 に置いたときの表 $AB70／$AC00）
        p = prg[0x2000 + 0xAB70 - 0xA000 + anim] | prg[0x2000 + 0xAC00 - 0xA000 + anim] << 8
        o = 0x2000 + p - 0xA000
        return prg[o], prg[o + 1]                          # 残りコマ数，絵の番号
    out = []
    for a in range(5):
        w = []
        for slot, anim in [(8, B(0x9929 + a)), (9, B(0x9929 + a)), (10, B(0x9929 + a)), (3, 0x10 | a)]:
            dur, frame = script(anim)
            w += [[0x478 + slot, 0x7F], [0x490 + slot, 2], [0x4A8 + slot, frame], [0x460 + slot, anim], [0x478 + slot, dur]]
        w += [[0x4E0 + y, B(0x9924 + a)] for y in range(3)]
        w += [[0xC0, B(0x992E + a)], [0x7D, a]]
        out.append(w)
    return out


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); os.makedirs(a, exist_ok=True)
    assets(g["id"], gamelib.prg(rom), np.stack(gamelib.chr_tiles(rom)), json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sprites.json"))), a)
    p = os.path.join(a, "art.js")
    with open(p, "a", encoding="utf-8") as f: f.write("window.NINJA_DATA=" + json.dumps({"artWrites": art_writes(gamelib.prg(rom))}, separators=(",", ":")) + ";\n")
