"""下画面の撮影（何も押さずに走らせ，食べ物と水に当たってゲームオーバーになるまでの RAM の値を使う）． python3 games/amazondiet/shots.py
状態 play は「タイトルでスタートを押して STAGE 01 が始まった所」（tools/explore.py で作った .cache/amazondiet/play.st）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); n.run(300); t = vals(n); print("タイトルでの値", t)
n = nes_at("play"); n.run(5); vs = [{"v": vals(n)}]; games = []
def go(k, shot=None):
    for i in range(k): n.run(6); vs.append({"v": vals(n)})
    if shot: games.append(n.frame.copy()); print(shot, vals(n)); take(shot, "tab=0&dt=100", list(vs))
go(25, "01_start"); go(20, "02_after_food"); go(30, "03_after_water"); go(90, "04_stage2"); go(60, "05_low"); go(80, "06_gameover")
take("07_record", "tab=1&dt=100", list(vs)); take("08_title", "tab=0", t)
sheet(games, "shots/game_run.png", 3); sheet_all(3)
