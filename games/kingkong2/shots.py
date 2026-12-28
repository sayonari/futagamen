"""下画面の撮影． python3 games/kingkong2/shots.py   状態 play は「タイトルでスタートを 2 回押してワールド 1 に立った所」（.cache/kingkong2/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); vs = []; random.seed(2)
for i in range(60):
    n.hold(random.choice(["left", "right", "up", "down"]), *random.choice([[], ["b"], ["a"]])); n.run(random.randint(5, 20)); n.pad = 0; n.run(1); vs.append({"v": vals(n)})
take("01_status_walk", "tab=1", vs); take("02_worlds_start", "tab=0", vs)
n.screenshot(os.path.join(OUT, "game_walk.png"), 1)
n.poke(0x62, 0); n.poke(0x63, 0)                 # 体力 0 → 敵に当たってやられる → 同じワールドで復帰
for i in range(80): n.run(6); vs.append({"v": vals(n)})
take("03_status_after_death", "tab=1", vs); take("04_record", "tab=2", vs)
print("復帰後：残り人数 $35＝%d，体力 %d%02X" % (n.ram[0x35], n.ram[0x63], n.ram[0x62]))
# ワールドの移動は実際の扉まで進めていないので，ここだけ仮の値（本物の値の world だけを変えたもの）
m = list(vs)
for w in (1, 1, 4, 4, 1, 1, 0, 0, 2, 2):
    v = dict(vs[-1]["v"]); v["world"] = w; m.append({"v": v})
take("05_worlds_links_mock", "tab=0", m); take("06_status_links_mock", "tab=1", m)
take("07_title", "tab=0", {})
sheet_all(4)
