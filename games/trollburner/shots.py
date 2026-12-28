"""下画面の撮影（自動操作で実際に遊んだ RAM の値を使う）． python3 games/trollburner/shots.py
状態 play は「タイトルでスタートを押して最初の部屋が始まった所」（tools/explore.py で作った .cache/trollburner/play.st）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); n.run(200); t = vals(n); print("タイトルでの値", t)
n = nes_at("play"); n.run(5); vs = [{"v": vals(n)}]; games = []
def grab(tag):
    for i in range(4):
        if n.frame[16:24, 8:40].max() > 100: break
        n.run(1)
    games.append(n.frame.copy()); print(tag, vals(n))
# 1) 最初の部屋で左右に動きながら撃つ（トロルを 1 体だまらせる所まで）
for k in range(330):
    b = ["left" if (k // 30) % 2 else "right"] + (["b"] if k % 3 == 0 else []) + (["a"] if k % 40 == 5 else [])
    n.hold(*b); n.run(6); vs.append({"v": vals(n)})
    if n.ram[0x634] >= 1 and len(games) == 0: grab("トロル 1 体")
    if k == 200: take("01_playing", "tab=0", list(vs))
n.pad = 0
if not games: grab("（だまらせられず）")
take("02_troll", "tab=0", list(vs))
# 2) 最初からやり直し，左へ歩いてトロルに当たり続ける（MOXY が 0 になってタイトルへ戻る）
n = nes_at("play"); vs.append({"v": t}); vs.append({"v": vals(n)})
for k in range(260):
    n.hold("left"); n.run(2); vs.append({"v": vals(n)})
    if k == 60: grab("当たっている最中"); take("03_hurt", "tab=0", list(vs))
n.pad = 0; grab("やられたあと")
take("04_dead", "tab=0", list(vs)); take("05_record", "tab=1", list(vs)); take("06_title", "tab=0", t)
sheet(games, "shots/game_run.png", 3); sheet_all(3)
