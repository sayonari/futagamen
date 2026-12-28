"""下画面の主な画面を撮って .cache/teyandee/shots/ に置く（先に capture_states.py と tools/build.py teyandee）．
値は実際のゲームの RAM から読む．  python3 games/teyandee/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

NAV = {3: "right:4 w:15 up:4 w:15", 4: "right:4 w:15", 5: "right:4 w:15 right:4 w:15 up:4 w:15", 6: "right:4 w:15 right:4 w:15"}


def switch(nes, c):
    """ゲーム本来の操作でおたすけ隊に交代する"""
    seq(nes, "start:5 w:40 " + NAV[c] + " a:5 w:80")


def main():
    SOME = {"deaths": [3, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], "reached": 1, "open": {}, "seen": {}, "use": [5400, 0, 0, 900, 1500, 300, 0], "down": [3, 0, 0, 0, 1, 0, 0], "sw": 6, "fix": 0}
    nes = nes_at("b1"); take("00_title", "tab=0", vals(nes))
    nes = nes_at("play"); play = vals(nes); take("01_play", "tab=0", play); take("02_members", "tab=1", play)
    # 実際に敵に当たって減った体力（右へ歩き続ける）
    nes = nes_at("play"); nes.hold("right"); nes.run(1500); nes.pad = 0; take("03_pinch", "tab=0", vals(nes))
    # おたすけ隊（本来の操作で交代）
    nes = nes_at("rock"); switch(nes, 3); seq(nes, "right+b:40 w:20"); take("04_rikinoshin", "tab=0", vals(nes))
    nes = nes_at("play"); switch(nes, 5); nes.hold("a"); nes.run(60); nes.pad = 0; take("05_mietoru", "tab=0", vals(nes))
    nes = nes_at("cp14"); switch(nes, 6); seq(nes, "right:70 left:60"); take("06_nekkie", "tab=1", vals(nes))
    nes = nes_at("play"); nes.poke(0x3D, 3); nes.run(5); seq(nes, "up+b:6 w:90"); take("07_ninpo3", "tab=0", vals(nes))
    # ポーズ画面を開いてタッチ：書き込みが出る（ゴットン＝おたすけ隊，スカシー＝主役）
    nes = nes_at("play"); seq(nes, "start:5 w:40"); p = vals(nes)
    take("08_pause", "tab=1", p)
    take("09_tap_gotton", "tab=1", [{"v": p}, {"v": p}, {"v": p}, {"tap": [120, 100]}])
    take("10_tap_sukashi", "tab=1", [{"v": p}, {"v": p}, {"v": p}, {"tap": [160, 40]}])
    take("11_tap_noplay", "tab=1", [{"v": play}, {"v": play}, {"tap": [120, 100]}])
    # やられる場面：6 コマごとの値を流して，回数が 1 増えることを確かめる
    nes = nes_at("play"); steps = []
    for i in range(1800):
        nes.hold("right"); nes.run(1)
        if i >= 1400 and i % 6 == 0: steps.append({"v": vals(nes)})
    nes.pad = 0
    r = take("12_death", "tab=2", steps)
    take("13_record", "tab=2", vals(nes_at("r3")), SOME)
    take("14_round3", "tab=0", vals(nes_at("r3")), SOME)
    sheet_all()


if __name__ == "__main__":
    main()
