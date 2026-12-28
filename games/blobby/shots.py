"""下画面の撮影と，タッチで味を選ぶ機能の確認． python3 games/blobby/shots.py
状態 play は probe1.py が作る（タイトルでスタートを押して操作できるようになった所）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at("play"); n.run(10); vs = [{"v": vals(n)}]
def step(k, *btn):
    for i in range(k):
        n.hold(*btn) if btn else None; n.run(8); vs.append({"v": vals(n)})
    n.pad = 0
take("01_start", "tab=0", list(vs))
# あっぷるを 2 つ投げる → 右へ歩く
n.press("a", 6, 20); step(10); n.press("a", 6, 20); step(10); step(60, "right")
take("02_walked", "tab=0", list(vs)); take("03_map", "tab=1", list(vs))
# タッチ：どーなつ（12）を選ぶ → 書き込みを受け取り，そのままエミュレータへ入れて投げる
r = take("04_tap_donut", "tab=0", vs + [{"tap": [80, 172]}])
w = r.get("writes", []); assert w == [[0x99, 12]], w
n.press("left", 3, 60); n.run(120)
for a, v in w: n.poke(a, v)
n.run(20); before = n.ram[0x2D7]; f0 = n.frame.copy(); n.press("a", 3, 30); n.run(220)
print("どーなつの数 %02X → %02X，$99=%d" % (before, n.ram[0x2D7], n.ram[0x99]))
sheet([f0, n.frame.copy()], "shots/game_tap_donut.png", 2)
step(5); take("05_after_donut", "tab=0", list(vs))
# 持っていない味（かき）をタッチ → 断る
take("06_tap_none", "tab=0", vs + [{"tap": [80, 103]}])
# 残機を 5→4 に書き換えて「やられた」の数え方を見る（仮：実際にやられる所までは操作していない）
v2 = dict(vs[-1]["v"]); v2["lives"] = 4
take("07_record_mock_death", "tab=2", vs + [{"v": v2}]); take("08_map_mock_death", "tab=1", vs + [{"v": v2}])
take("09_title", "tab=0", {})
sheet_all(3)
