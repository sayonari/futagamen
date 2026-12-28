"""下画面の撮影（自動操作で実際に遊んだ RAM の値を使う）． python3 games/obakeq/shots.py
状態 play は「タイトルでスタートを 1 回押して最初の面が始まった所」（.cache/obakeq/）"""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); n.run(10); random.seed(2); vs = [{"v": vals(n)}]
def go(k):
    for i in range(k):
        n.hold("right", *random.choice([[], ["a"], []])); n.run(6); vs.append({"v": vals(n)})
    n.pad = 0
go(120); take("01_playing", "tab=0&dt=100", list(vs))
print("歩いたあと：おなか %d，残り %d，時間 %d%d:%d%d，ガウ %d" % (n.ram[0x2B], n.ram[0x4F], n.ram[0x5E], n.ram[0x5F], n.ram[0x6A], n.ram[0x6B], n.ram[0x60]))
n.screenshot(os.path.join(OUT, "game_walk.png"), 1)
n.poke(0x2B, 10); go(40); take("02_hungry", "tab=0", list(vs))        # おなかを 10 に書き換え → 空になってやられる
go(160); take("03_after_starve", "tab=0", vs); take("04_record", "tab=1", vs)
print("そのあと：おなか %d，残り %d，面 %d" % (n.ram[0x2B], n.ram[0x4F], n.ram[0x50]))
take("05_title", "tab=0", {})
sheet_all(3)
