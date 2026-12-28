"""下画面の撮影（自動操作で実際に遊んだ RAM の値を使う）． python3 games/shinjinrui/shots.py
状態 play は「タイトルでスタートを押して 1-1 が始まった所」（tools/explore.py で作った .cache/shinjinrui/play.st）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); n.run(120); t = vals(n); print("タイトルでの値", t)
n = nes_at("play"); n.run(10); vs = [{"v": vals(n)}]; games = []
def bot(k0, k1):
    for k in range(k0, k1):
        b = (["b"] if k % 2 == 0 else []) + (["a"] if k % 4 == 1 else []) + ["left" if (k // 25) % 2 else "right"] + (["up"] if k % 7 == 0 else [])
        n.hold(*b); n.run(4); vs.append({"v": vals(n)})
        if k in (40, 150, 260): games.append(n.frame.copy()); print("k", k, "スコアの桁", list(n.ram[0x4CE:0x4D4]), "残り", n.ram[0x7D], "面", n.ram[0xBB], n.ram[0xBC])
    n.pad = 0
bot(0, 45); take("01_playing", "tab=0&dt=400", list(vs))
bot(45, 155); take("02_after_death", "tab=0&dt=400", list(vs))
bot(155, 265); take("03_second_life", "tab=0&dt=400", list(vs))
bot(265, 420); take("04_last_life", "tab=0&dt=400", list(vs))
bot(420, 700); print("最後：残り", n.ram[0x7D]); n.screenshot(os.path.join(OUT, "game_over.png"), 1)
take("05_gameover", "tab=0&dt=400", list(vs)); take("06_record", "tab=1&dt=400", list(vs))
take("07_title", "tab=0", t)
sheet(games, "shots/game_bot.png", 3); sheet_all(3)
