"""下画面の撮影（でたらめな自動操作で実際に遊んだ RAM の値を使う）． python3 games/ninjakun1/shots.py
状態 play は「タイトルでスタートを押してシーン 1 が始まった所」（.cache/ninjakun1/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); n.run(10); random.seed(5); vs = [{"v": vals(n)}]
for i in range(500):
    n.hold(random.choice(["left", "right"]), *random.choice([["b"], ["b"], ["a"], []])); n.run(8); n.pad = 0; n.run(2); vs.append({"v": vals(n)})
    if i == 100: take("01_playing", "tab=0", list(vs))
    if n.ram[0x21] < 2: break
for i in range(40): n.run(8); vs.append({"v": vals(n)})
take("02_after_enemy_death", "tab=0", vs)
print("敵にやられたあと：残り %d，倒した数 %d，スコア %d" % (n.ram[0x21], n.ram[0x25], (int(n.ram[0x61]) * 256 + int(n.ram[0x60])) * 10))
n.screenshot(os.path.join(OUT, "game_after_death.png"), 1)
n.poke(0x2A, 1)                                   # 残り時間を 1 に書き換えて時間切れにする
for i in range(90): n.run(8); vs.append({"v": vals(n)})
take("03_after_timeout", "tab=0", vs); take("04_record", "tab=1", vs)
v = dict(vs[60]["v"]); v.update(mode=0, lives=2, scene=3, time=15, kill=7); take("05_mock_scene4_hurry", "tab=0", v)
take("06_title", "tab=0", {})
sheet_all(3)
