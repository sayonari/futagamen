"""下画面の撮影（実際のゲームの RAM の値を使う）．python3 games/ducktales2/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

take("01_start", "tab=0", vals(nes_at("b1")))
take("02_money", "tab=0", vals(nes_at("p2")))                 # $10,000 を取り，1回当たったところ
# 体力を 1 にして敵に当たり，やられるまでの値の列（8コマごと）→ きろく が 1 増えるはず
nes = nes_at("b1"); v0 = vals(nes, [(0xCF, 0x10)]); nes.hold("right"); vs = [{"v": v0}]
for i in range(60):
    nes.run(8); vs.append({"v": vals(nes)})
nes.pad = 0
take("03_record_after_death", "tab=3", vs)
take("04_state_after_death", "tab=0", vs)
# ナイアガラを右へ進む列 → 地図
nes = nes_at("b1"); vs = []
for k in range(18):
    nes.pad = 0; nes.hold("right", "a"); nes.run(6); nes.pad = 0; nes.hold("right", "b")
    for j in range(4): nes.run(11); vs.append({"v": vals(nes)})
nes.pad = 0
take("05_map", "tab=1", vs)
take("06_hint", "tab=2", [{"v": vals(nes_at("b1"))}, {"tap": [160, 60]}, {"tap": [160, 100]}])
# 宝と地図のかけらのビットを書き込んだ場面
v = vals(nes_at("s2"), [(0xC9, 0x13), (0xCB, 0x53), (0xD0, 0x50), (0xCF, 0x40)]); take("07_flags", "tab=0", v)
take("08_map_screen", "tab=0", vals(nes_at("map")))
sheet_all()
