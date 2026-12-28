"""確認用：主な画面をまとめて撮る → .cache/faxanadu/shots/sheet1.png（実プレイの RAM の流れと，値を書いた状態）．  python3 games/faxanadu/shots.py"""
import json, os, pickle, sys, urllib.parse
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
from PIL import Image
C = ".cache/faxanadu"; S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
g = gamelib.game("faxanadu"); pts = gamelib.points(g); nes = Nes(game="faxanadu")
os.system("python3 tools/build.py faxanadu > /dev/null")
def load(n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
def vals():
    r = nes.ram; return gamelib.decode(pts, lambda a, s: r[a:a + s].tobytes())
out = []
def take(name, q, steps, store=None):
    if store is not None: q += "&store=" + urllib.parse.quote(json.dumps({"faxanadu_ds": store}))
    p = os.path.join(S, name + ".png"); r = shot.shot("faxanadu", p, q, json.dumps(steps, separators=(",", ":"))); out.append(p)
    if r and r["errors"]: print(name, r["errors"])
# 実プレイ：町の外 → エオリス → 左へ 3 画面 → 教会の中（s2 から同じ操作をなぞった状態を順に流す）
steps = []
for st in ("s2", "s6b", "s13", "s14", "s16"):
    load(st)
    for i in range(4): nes.run(6); steps.append({"v": vals()})
take("map_real", "tab=0", steps); take("status_real", "tab=1", steps); take("items_real", "tab=2", steps); take("log_real", "tab=3", steps)
load("s16"); nes.screenshot(os.path.join(S, "game_church.png"), 1)
# 指輪をもらったあと（実プレイ）
load("guru_end"); steps2 = steps + [{"v": vals()}]
take("items_ring", "tab=2", steps2)
# 値を書いた状態：装備と持ち物いっぱい
load("s6b")
pk = {0x431: 60, 0x39A: 40, 0x392: 0x39, 0x393: 0x30, 0x390: 0x34, 0x391: 0x12, 0x437: 4, 0x3BD: 1, 0x3BE: 2, 0x3BF: 0, 0x3C0: 3, 0x3C1: 4,
      0x3C2: 4, 0x3C3: 3, 0x3C4: 2, 0x3C5: 4, 0x3C6: 8}
for i, v in enumerate([1, 2, 3, 0]): pk[0x39D + i] = v
for i, v in enumerate([2, 1, 0]): pk[0x3A1 + i] = v
for i, v in enumerate([0, 2]): pk[0x3A5 + i] = v
for i, v in enumerate([3, 1, 2, 4]): pk[0x3A9 + i] = v
for i, v in enumerate([4, 4, 5, 7, 8, 9, 16, 15]): pk[0x3AD + i] = v
for a, v in pk.items(): nes.poke(a, v)
vr = vals()
take("status_rich", "tab=1", [{"v": vr}]); take("items_rich", "tab=2", [{"v": vr}])
# ほかの区域の図（保存データを差し替え）
st = {"v": 1, "seen": {}, "bld": {"3:0:148": 2, "3:1:149": 0}, "out": {"a": 1, "s": 0x12, "x": 100, "y": 144}}
for s in (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0x10, 0x11, 0x12): st["seen"]["1:%d" % s] = 1
for s in range(0, 0x30): st["seen"]["2:%d" % s] = 1
for s in range(0, 5): st["seen"]["3:%d" % s] = 1
v1 = dict(vr); v1.update({"area": 1, "scr": 0x12, "px": 100, "py": 144})
take("map_area1", "tab=0", [{"v": v1}], st)
v2 = dict(vr); v2.update({"area": 2, "scr": 0x27, "px": 30, "py": 100})
take("map_area2", "tab=0", [{"v": v2}], st)
for a in (3, 5, 6, 7): take("map_view%d" % a, "tab=0&area=%d" % a, [{"v": v1}], st)
take("log_rich", "tab=3", [{"v": v1}], st)
ims = [Image.open(p).resize((480, 360)) for p in out]; cols = 4; rows = (len(ims) + cols - 1) // cols
sh = Image.new("RGB", (cols * 480, rows * 360))
for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 480, (i // cols) * 360))
sh.save(os.path.join(S, "sheet1.png")); print(len(out), "枚")
