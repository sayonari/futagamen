"""下画面を，実際にゲームを動かした RAM の値で撮る（確認用）．
  python3 games/golf/shots.py   →  .cache/golf/shots/01_….png と一覧 _all.png
流れ：1 番ホールのティー → 1 打 → 球の座標を書き換えてグリーンへ → カップイン → 2 番ホール → 1 打．
18 番ホールを終えてタイトルへ戻る場面は，17 ホールぶん記入済みのカードを store= で与えて確かめる．"""
import sys, os, json, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from capture_holes import put
import gamelib
import subprocess; subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build.py'), GID], check=True, stdout=subprocess.DEVNULL)
g = G(); n = g.n; pts = points(); steps = []
fc = [0]
def feed(frames):                      # コマ数は正確に進め，6 コマ（0.1 秒）ごとに値を流す
    for _ in range(frames):
        n.run(1); fc[0] += 1
        if fc[0] % 6 == 0: steps.append(vals(n, pts))
def act(script):
    for st in script.split():
        name, k = st.split(":"); k = int(k)
        if name == "w": feed(k)
        else: n.hold(*name.split("+")); feed(k); n.pad = 0; feed(2)
def frame(name): n.screenshot(os.path.join(CACHE, "shots", "g_" + name + ".png"), 1)
def holeout():
    for _ in range(8):
        act("a:3 w:1 a:3 w:1 a:3 w:260")
        if n.ram[0x17] != 14: break
g.load("h1"); feed(30)
take("01_tee", "tab=0", steps + [dict(steps[-1], wait=300)]); frame("01")
act("a:3 w:40 a:3 w:19 a:3 w:560"); act("right:3 w:20 down:3 w:20 down:3 w:20")
take("02_shot2", "tab=0", steps + [dict(steps[-1], wait=300)]); frame("02")
n.poke(0x17, 11); n.poke(0x44, 0); put(n, 193, 51); feed(20); act("a:3 w:6 a:3 w:5 a:3 w:700")
take("03_green", "tab=0", steps + [dict(steps[-1], wait=300)]); frame("03")
holeout(); feed(120); act("a:3 w:42 a:3 w:16 a:3 w:480")
for t, nm in ((0, "04_hole2"), (1, "05_card"), (2, "06_rec")): take(nm, "tab=%d" % t, steps + [dict(steps[-1], wait=300)])
frame("04")
# 18 番ホールを終える：17 ホールぶん記入済みのカードから
steps = []; g.load("h1e"); n.poke(0x2B, 17); n.poke(0x0F, 70); n.poke(0x14, 67); feed(12)
card = {"s": [4, 5, 3, 4, 6, 4, 3, 5, 2, 4, 3, 5, 5, 1, 4, 4, 4, None], "base": 70, "hole": 17}
store = "&store=" + urllib.parse.quote(json.dumps({"golf_ds": {"cur": card, "rounds": 2, "best": 80, "holeBest": [4, 4, 3, 4, 5, 4, 4, 5, 3, 4, 3, 4, 5, 3, 4, 4, 4, 5], "cnt": {"par": 30, "bogey": 6}, "hist": [{"t": 80, "o": 39, "i": 41}, {"t": 85, "o": 44, "i": 41}], "shots": 165}}))
take("07_h18_card", "tab=1" + store, steps + [dict(steps[-1], wait=300)])
holeout(); feed(200); frame("08")
for t, nm in ((0, "08_end_course"), (1, "09_end_card"), (2, "10_end_rec")): take(nm, "tab=%d" % t + store, steps + [dict(steps[-1], wait=300)])
take("11_empty", "tab=0", [{"v": {}, "wait": 300}])
contact(4)
