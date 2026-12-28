"""下画面の主な画面を撮る → .cache/<id>/shots/  （先に python3 games/<id>/capture.py と python3 tools/build.py <id>）
値は実際のゲームの RAM から読む．  python3 games/chipdale1/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def main():
    play = vals(nes_at("play")); hold = vals(nes_at("hold")); mp = vals(nes_at("mapA")); za = vals(nes_at("zoneA"))
    SOME = {"deaths": [1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0], "reached": 1, "open": {}, "seen": {}}
    take("01_start", "tab=0", play)
    take("02_hold_crate", "tab=0", hold)
    take("03_one_heart", "tab=0", vals(nes_at("play"), [(0x5AC, 0x89), (0x5AE, 0x87), (0x5B0, 0x81), (0x5B2, 0x88)]) | {"hy2": 248, "hy3": 248})
    take("04_zones_start", "tab=1", play)
    take("05_zones_map", "tab=1", mp, SOME)
    take("06_zones_A", "tab=1", za, SOME)
    take("07_record", "tab=2", za, SOME)
    # やられた回数：ゾーン 0 を右へ歩いて 3 回当たってやられるまでの実際の値を流す
    nes = nes_at("play"); steps = []
    for i in range(960):
        nes.hold("right") if (i // 10) % 6 else nes.hold("right", "a")
        nes.run(1)
        if i % 6 == 5: steps.append({"v": vals(nes)})
    print("のこり（$5B6）", hex(nes.ram[0x5B6]))
    take("08_after_death", "tab=2", steps)
    take("09_after_death_status", "tab=0", steps)
    sheet_all(3)


if __name__ == "__main__":
    main()
