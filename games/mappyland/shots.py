"""下画面の撮影（でたらめな自動操作で実際に遊んだ RAM の値を使う）． python3 games/mappyland/shots.py
状態 play は「タイトルでスタートを 1 回押して R-1・1 が始まった所」（.cache/mappyland/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); random.seed(3); vs = [{"v": vals(n)}]
for i in range(60):
    n.hold(random.choice(["left", "right"])); n.run(10); vs.append({"v": vals(n)}); n.run(10); vs.append({"v": vals(n)})
    if i == 15: take("01_start", "tab=0", list(vs))
    if i == 30: take("02_after_1_death", "tab=0", list(vs)); n.screenshot(os.path.join(OUT, "game_after_death.png"), 1)
take("03_after_2_deaths", "tab=0", vs); take("04_record", "tab=1", vs)
print("最後：残り %d，目標 %d，おもちゃ %s，スコア %d" % (n.ram[0x50], n.ram[0x605], list(n.ram[0x5A4:0x5A8]), (int(n.ram[0x19]) * 65536 + int(n.ram[0x18]) * 256 + n.ram[0x17]) * 10))
# 目標物・おもちゃ・面を書き換えた場面（番地の確認で使った値）
n = nes_at("play"); v = vals(n, [(0x605, 4), (0x5A5, 2), (0x5A7, 1)]); n.run(20); n.screenshot(os.path.join(OUT, "game_poke.png"), 1)
take("05_poke_targets_toys", "tab=0", v)
v2 = dict(v); v2.update(story=2, area=5, got=6); take("06_mock_story3_area6_all", "tab=0", [{"v": x["v"]} for x in vs] + [{"v": v2}])
take("07_title", "tab=0", {})
sheet_all(4)
