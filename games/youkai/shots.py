"""確認用：主な画面をまとめて撮る → .cache/youkai/shots/sheet1.png．実プレイ（敵を倒してお金を拾う）の RAM の流れと，値を書いた状態．
  python3 games/youkai/shots.py"""
import json, os, pickle, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes
from PIL import Image
C = ".cache/youkai"; S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
g = gamelib.game("youkai"); pts = gamelib.points(g); nes = Nes(game="youkai")
os.system("python3 tools/build.py youkai > /dev/null")
def vals():
    r = nes.ram; return gamelib.decode(pts, lambda a, s: r[a:a + s].tobytes())
out = []
def take(name, q, steps):
    p = os.path.join(S, name + ".png"); r = shot.shot("youkai", p, q, json.dumps(steps, separators=(",", ":"))); out.append(p)
    if r and r["errors"]: print(name, r["errors"])
def run(n, pad=(), every=6, steps=None, pokes=()):
    for f in range(n):
        p = list(pad)
        if "bb" in p: p.remove("bb"); p += ["b"] if (f // 3) % 2 == 0 else []
        nes.hold(*p); nes.poke(0x3C3, 16)
        for a, v in pokes: nes.poke(a, v)
        nes.run(1)
        if steps is not None and f % every == 0: steps.append({"v": vals()})
    nes.pad = 0
# 電源投入 → 開始 → 敵を倒してお金を拾う（実プレイ）
nes.run(400); nes.press("start", 10, 120); nes.press("start", 10, 110)
steps = []
run(120, ("bb",), steps=steps); run(40, ("right",), steps=steps); run(40, ("left",), steps=steps); run(40, ("right",), steps=steps); run(80, ("left",), steps=steps)
nes.screenshot(os.path.join(S, "game_money.png"), 1)
take("main_real", "tab=0", steps); take("log_real", "tab=2", steps); take("items_real", "tab=1", steps)
# ピオスが増える所：これから足される分（$03CD）に 12 を書く → ゲームが 1 コマに 100 ずつピオスへ移す
nes.poke(0x3CD, 12); run(4, steps=steps, every=2); take("main_pending", "tab=0", list(steps))
run(40, steps=steps); nes.screenshot(os.path.join(S, "game_pious.png"), 1)
take("main_pious", "tab=0", steps); take("log_pious", "tab=2", steps)
# ピオスを多くした状態と持ち物いっぱい（値を書く）
nes.poke(0x3CD, 90); run(200, steps=steps)
for a in range(0x3F1, 0x3FC): nes.poke(a, 1)
nes.poke(0x3FA, 3); nes.poke(0x3FC, 5); nes.poke(0x3E5, 1); run(60, steps=steps)
nes.screenshot(os.path.join(S, "game_rich.png"), 1)
take("main_rich", "tab=0", steps); take("items_rich", "tab=1", steps); take("log_rich", "tab=2", steps)
take("main_none", "tab=0", [{"v": {}}])
ims = [Image.open(p).resize((480, 360)) for p in out] + [Image.open(os.path.join(S, n)).resize((384, 360)) for n in ("game_money.png", "game_pious.png", "game_rich.png")]
cols = 4; rows = (len(ims) + cols - 1) // cols
sh = Image.new("RGB", (cols * 480, rows * 360))
for i, im in enumerate(ims): sh.paste(im, ((i % cols) * 480, (i // cols) * 360))
sh.save(os.path.join(S, "sheet1.png")); print(len(out), "枚")
