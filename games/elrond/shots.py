"""下画面の撮影（でたらめな自動操作で実際に歩いた RAM の値を使う）． python3 games/elrond/shots.py
状態 play は「タイトルでスタートを 3 回押して森に立った所」（.cache/elrond/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
def walk(n, vs, steps, seed):
    random.seed(seed)
    for i in range(steps):
        d = random.choice(["right", "right", "right", "left"]); j = random.random() < 0.6
        n.hold(*([d, "a"] if j else [d])); n.run(random.randint(10, 30)); n.pad = 0; n.run(1); vs.append({"v": vals(n)})
        if n.ram[0x78] == 0: break
n = nes_at("play"); vs = []
walk(n, vs, 120, 1)
take("01_status_walk", "tab=0", vs); take("02_map_walk", "tab=1", vs)
n.screenshot(os.path.join(OUT, "game_walk.png"), 1)
R = [int(x) for x in n.ram]
print("歩いたあと：体力 %d，宝石 %d%02d，X=%d Y=%d" % (R[0x78], R[0x74], R[0x75], R[0xBB] * 256 + R[0xBA], R[0xBD] * 256 + R[0xBC]))
# 体力を 1 に書き換えて，敵に当たってやられるまで歩く → コンティニュー
n.poke(0x78, 1); walk(n, vs, 400, 2); print("体力", n.ram[0x78])
if n.ram[0x78]: n.poke(0x78, 0); n.run(2); vs.append({"v": vals(n)})
for i in range(50): n.run(6); vs.append({"v": vals(n)})
take("03_status_dead", "tab=0", vs)
n.press("start", 5, 300); 
for a in (0x63F, 0x640, 0x644, 0x646): n.poke(a, 1)
n.poke(0x75, 37); n.poke(0x79, 7)
walk(n, vs, 60, 3)
take("04_status_items", "tab=0", vs); take("05_record", "tab=2", vs); take("06_map_after", "tab=1", vs)
n.screenshot(os.path.join(OUT, "game_items.png"), 1)
take("07_title", "tab=0", {})
sheet_all(4)
