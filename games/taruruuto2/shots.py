"""下画面の確認用の撮影（実際のゲームの RAM の値を使う）．python3 games/taruruuto2/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

for n in ["b1", "b4", "b5", "csel", "play", "play_taru", "bonus", "after"]:
    r = nes_at(n).ram; print(n, "mode %02X" % r[0x6E], "chap", r[0x100], "stage", r[0x108], "lives", r[0x102], "who", r[0xB2])
take("01_title", "tab=0", vals(nes_at("b1")))
take("02_map", "tab=0", vals(nes_at("b4")))
take("03_play", "tab=0", vals(nes_at("play")))
take("04_play_taru", "tab=0", vals(nes_at("play_taru")))
take("05_bonus", "tab=0", vals(nes_at("bonus")))
# やられる場面：1-1 で右へ歩いて敵に当たる（たこやき 10→5，残り 3→2）
nes = nes_at("play"); seqv = []
for i in range(480):
    nes.hold("right"); nes.run(1)
    if i % 6 == 0: seqv.append({"v": vals(nes)})
nes.pad = 0
print("残り", seqv[0]["v"]["lives"], "→", seqv[-1]["v"]["lives"], "たこやき", seqv[0]["v"]["tk0"], "→", seqv[-1]["v"]["tk0"])
take("06_death_state", "tab=0", seqv); take("07_death_record", "tab=1", seqv)
# ボーナスで残りが 3→4 に増えて面クリア → マップ．やられた回数は増えないこと
nes = nes_at("c1"); seqv = []
seq(nes, "left:30 left:30 left+a:25 w:20 left:20")
for i in range(1100):
    nes.hold(["right", "left", "right", "a"][(i // 40) % 4]) if i > 60 and nes.ram[0x6E] == 0x0B else nes.hold("left", "a") if i < 30 else nes.hold()
    nes.run(1)
    if i % 6 == 0: seqv.append({"v": vals(nes)})
nes.pad = 0
print("残り", seqv[0]["v"]["lives"], "→", seqv[-1]["v"]["lives"], "ステージ", seqv[0]["v"]["stage"], "→", seqv[-1]["v"]["stage"])
take("08_clear_state", "tab=0", seqv); take("09_clear_record", "tab=1", seqv)
take("10_chapter3", "tab=0", vals(nes_at("play"), [(0x100, 2)]))
take("11_record_many", "tab=1", vals(nes_at("after")), store={"lost": 48, "lostMax": 19, "peak": 57, "by": [9, 3, 1], "lastLost": 5, "deaths": [9, 3, 1] + [0] * 61, "reached": 2, "open": {}, "seen": {}})
sheet_all()
