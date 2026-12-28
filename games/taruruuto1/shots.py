"""下画面の確認用の撮影（実際のゲームの RAM の値を使う）．python3 games/taruruuto1/shots.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

nes = nes_at("menu"); take("01_title", "tab=0", vals(nes))
nes = nes_at("map"); take("02_map", "tab=0", vals(nes))
nes = nes_at("play"); take("03_play_1-1", "tab=0", vals(nes))
nes = nes_at("d1"); v = vals(nes); take("04_play_1-2_end", "tab=0", [{"v": vals(nes_at("play2"))}, {"v": v}])
nes = nes_at("shopB"); take("05_shop_state", "tab=0", vals(nes)); take("06_shop_plan", "tab=1", vals(nes))
take("07_plan_rich", "tab=1", vals(nes, [(0x485, 75)]))
# やられる場面：1-1 で右へ歩いて敵に当たる．約 0.1 秒ごとの値の列を流す
nes = nes_at("play"); seqv = []
for i in range(420):
    nes.hold("right") if i % 60 < 50 else nes.hold()
    nes.run(1)
    if i % 6 == 0: seqv.append({"v": vals(nes)})
nes.pad = 0
print("残機", seqv[0]["v"]["lives"], "→", seqv[-1]["v"]["lives"])
r = take("08_death_record", "tab=2", seqv)
take("09_death_state", "tab=0", seqv)
# 話数を ▶ で 2 話に合わせてから，1-2 でやられた値の列
take("10_chapter2", "tab=0", [{"v": vals(nes_at("map"))}, {"tap": [137, 50]}, {"v": vals(nes_at("map"))}])
take("11_record_many", "tab=2", vals(nes_at("shopB")), store={"chap": 0, "best": {"0": 3, "1": 5}, "got": 0, "deaths": [3, 12, 1] + [0] * 53, "reached": 2, "open": {}, "seen": {}})
sheet_all()
