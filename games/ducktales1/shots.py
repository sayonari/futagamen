"""下画面の撮影（実際のゲームの RAM の値を使う）．python3 games/ducktales1/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

nes = nes_at("t0")
take("01_start", "tab=0", vals(nes))
nes.hold("right"); nes.run(120); nes.pad = 0
take("02_hit_money", "tab=0", vals(nes))            # 1回当たって $2000 を取ったところ
# やられるまでの値の列（6コマごと）→ きろく が 1 増えるはず
nes = nes_at("t0"); nes.hold("right"); vs = []
for i in range(200):
    nes.run(6); vs.append({"v": vals(nes)})
nes.pad = 0
r = take("03_record_after_death", "tab=3", vs)
take("04_state_after_death", "tab=0", vs)
# トランシルバニアを右へ進む列 → 地図
nes = nes_at("s1"); vs = []
for k in range(21):
    nes.pad = 0; nes.hold("right", "a"); nes.run(4); nes.pad = 0; nes.hold("right", "down", "b")
    for j in range(5): nes.run(10); vs.append({"v": vals(nes)})
nes.pad = 0
take("05_map", "tab=1", vs)
take("06_hint", "tab=2", vs + [{"tap": [160, 60]}])
take("07_hint_basic", "tab=2", [{"v": vals(nes_at("t0"))}, {"tap": [160, 60]}, {"tap": [160, 110]}])
# 宝のビットと合計を書き込んだ場面（ビットの意味は面選択のカーソル位置で確かめた）
nes = nes_at("s4")
v = vals(nes, [(0xA0, 0x2B)]); take("08_treasures", "tab=0", v)
v = dict(v); v["tre"] = 0x7F
for i, d in enumerate([1, 0, 2, 3, 4, 0, 0, 0]): v["t%d" % i] = d
take("09_best_ending", "tab=0", v)
take("10_title", "tab=0", vals(nes_at("title")))
take("11_select", "tab=0", vals(nes_at("select")))
sheet_all()
