"""下画面の撮影（自動操作で実際に進んでやられるまでの RAM の値を使う）． python3 games/biodan/shots.py
状態 play は「タイトルを待ってスタートを 2 回，A を 1 回押し，導入の絵が終わって立った所」（.cache/biodan/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); n.run(10); n.poke(0x720, 1); random.seed(1); vs = [{"v": vals(n)}]
for i in range(200):
    n.hold("right", *random.choice([[], ["a"], ["b"]])); n.run(6); vs.append({"v": vals(n)}); n.run(6); vs.append({"v": vals(n)})
    if i == 20: take("01_status_low_life", "tab=0", list(vs))
n.pad = 0
take("02_status_after", "tab=0", vs); take("03_map", "tab=1", vs); take("04_record", "tab=2", vs)
n.screenshot(os.path.join(OUT, "game_after.png"), 1)
print("最後：体力 %d 残り %d スコア %d MV %d 画面 %d 中 %d" % (n.ram[0x720], n.ram[0x727], (int(n.ram[0x723]) * 256 + n.ram[0x722]) * 10, int(n.ram[0x725]) * 256 + n.ram[0x724], n.ram[0x05], n.ram[0x25]))
take("05_title", "tab=0", {})
sheet_all(3)
