"""下画面の撮影（でたらめな自動操作で実際に遊んだ RAM の値を使う）． python3 games/ninjakun2/shots.py
状態 play は「タイトルでスタート → カードを A で 1 枚えらぶ → SCENE 1-A が始まった所」（.cache/ninjakun2/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); n.run(10); random.seed(1); vs = [{"v": vals(n)}]
for i in range(600):
    n.hold("right", *random.choice([["a"], [], ["b"]])); n.run(10); vs.append({"v": vals(n)})
    if i == 80: take("01_playing", "tab=0", list(vs))
    if n.ram[0xB0] != 3: break
for i in range(40): n.run(8); vs.append({"v": vals(n)})
take("02_after_death", "tab=0", vs); take("03_record", "tab=1", vs)
n.screenshot(os.path.join(OUT, "game_after_death.png"), 1)
print("やられたあと：", vs[-1]["v"])
take("04_title", "tab=0", {})
sheet_all(4)
