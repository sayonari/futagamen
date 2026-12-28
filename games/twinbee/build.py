"""ツインビーの素材：ベルの色の表（PRG $E903 から 32 個．ベルを撃った回数 $07C6 を添字にして，撃たれたベルの種類が決まる）を assets/romdata.js に書く．ROM 由来なので git に入れない．"""
import os
import gamelib


def build(g, theme, rom):
    prg = gamelib.prg(rom)
    with open(os.path.join(theme, "assets", "romdata.js"), "w") as f:
        f.write("window.TB_ROM={bell:%s};" % [b - 0x19 for b in prg[0x6903:0x6923]])
