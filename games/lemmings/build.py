"""レミングスの素材（手元の ROM から dist に作る．git には入れない）：
  assets/levels.js … 面の表（PRG $1964〜）：面ごとに「その面へ入るアクセスコード 6 文字，放出の速さ，不明の 1 バイト，面の名前（0 で終わる）」が 100 面ぶん並ぶ．
                      面 1 をクリアした画面の「ACCESS CODE FOR LEVEL 2 IS TYRNVD」が 2 番目のコードと一致（NOTES.md）"""
import json, os
import gamelib


def levels(prg):
    p = 0x1964; out = []
    while len(out) < 100:
        code = prg[p:p + 6]
        assert all(65 <= c <= 90 for c in code), (len(out), code)
        q = prg.index(b"\0", p + 8)
        out.append({"c": code.decode("ascii"), "r": prg[p + 6], "n": prg[p + 8:q].decode("ascii")}); p = q + 1
    return out


def build(g, theme, rom):
    lv = levels(gamelib.prg(rom))
    open(os.path.join(theme, "assets", "levels.js"), "w").write("window.LEMMINGS_LEVELS = %s;\n" % json.dumps(lv))
