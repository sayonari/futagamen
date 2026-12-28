"""下画面の主な画面を撮る → .cache/chipdale2/shots/  （先に capture.py と tools/build.py chipdale2）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def main():
    nes = nes_at(); nes.run(300); title = vals(nes)
    play = vals(nes_at("play")); cont = vals(nes_at("continue")); sewer = vals(nes_at("sewer"))
    SOME = {"deaths": [2, 5, 0, 0, 0, 0, 0, 0, 0, 0], "reached": 1, "open": {}, "seen": {}}
    take("01_title", "tab=0", title)
    take("02_start", "tab=0", play)
    take("03_one_heart_rr", "tab=0", vals(nes_at("play"), [(0xA7, 1), (0xA3, 37), (0x76, 1)]))
    take("04_areas_start", "tab=1", play)
    take("05_areas_sewer", "tab=1", sewer, SOME)
    take("06_record", "tab=2", sewer, SOME)
    # RR マーク：浮かせて右へ進ませ，実際に取ったときの値
    nes = nes_at("play")
    for i in range(220): nes.poke(0x2FC, 40 if i < 150 else 130); nes.hold("right"); nes.run(1)
    nes.pad = 0; print("RR マーク $A3 =", nes.ram[0xA3]); take("07_rr_collected", "tab=0", vals(nes))
    # やられた回数：ハート 1 から右へ歩いてやられ，コンティニュー画面になるまでの実際の値を流す
    nes = nes_at("play"); nes.poke(0xA7, 1); steps = []
    for i in range(640):
        nes.hold("right") if (i // 10) % 6 else nes.hold("right", "a")
        nes.run(1)
        if i % 6 == 5: steps.append({"v": vals(nes)})
    take("08_after_death_record", "tab=2", steps)
    take("09_after_death_status", "tab=0", steps)
    sheet_all(3)


if __name__ == "__main__":
    main()
