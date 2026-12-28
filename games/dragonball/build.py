"""ドラゴンボール 大魔王復活の素材：レベルごとの最大体力の表（14 個）を手元の ROM から読み，assets/data.js に書く．
表の位置は PRG の $1D288（レベル 1・2・3・5・10 の値は画面の表示で確認済み．NOTES.md）．"""
import json, os

MAXHP = 0x1D288   # ヘッダ 16 バイトを除いた位置


def build(g, theme, rom):
    prg = bytes(rom)[16:] if bytes(rom)[:4] == b"NES\x1a" else bytes(rom)
    t = list(prg[MAXHP:MAXHP + 14])
    assert t[0] == 24 and t[2] == 32 and t[4] == 40 and t[9] == 80, "最大体力の表が見つかりません（ROM の版が違う？）"
    with open(os.path.join(theme, "assets", "data.js"), "w") as f:
        f.write("window.DB_MAXHP = " + json.dumps(t) + ";\n")
