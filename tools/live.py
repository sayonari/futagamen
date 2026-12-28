"""本物のゲームの値を本物の下画面に流し，上下を並べた絵を作る（確認用）
  python3 tools/live.py <id> 出力.png [状態名|-] [操作列 "start:5 w:200 a+right:30"] [クエリ "tab=1"]"""
import json, os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
from nesrun import Nes, ROOT
from shot import shot
from PIL import Image
gid, out = sys.argv[1:3]; st = sys.argv[3] if len(sys.argv) > 3 else "-"; ops = sys.argv[4] if len(sys.argv) > 4 else "w:60"; q = sys.argv[5] if len(sys.argv) > 5 else ""
g = gamelib.game(gid); pts = gamelib.points(g, ext=True); nes = Nes(game=gid)
if st != "-": nes.load_state(pickle.load(open(os.path.join(g["cache"] if gid != "keru" else os.path.join(ROOT, ".cache"), st + ".st"), "rb")))
nes.run(2); steps = []
for op in ops.split():
    b, n = op.split(":"); nes.pad = 0
    if b != "w": nes.hold(*b.split("+"))
    for i in range(int(n)):
        nes.run(1)
        if nes.frames % 6 == 0: steps.append({"v": gamelib.read_all(nes, pts), "wait": 1})
    nes.pad = 0
tmp = os.path.join(g["cache"], "_live.png"); r = shot(gid, tmp, q, json.dumps(steps[-1500:]))
a = Image.fromarray(nes.frame).resize((768, 720), Image.NEAREST); b = Image.open(tmp).convert("RGB")
o = Image.new("RGB", (768 + 10 + b.width, 720), (90, 90, 90)); o.paste(a, (0, 0)); o.paste(b, (778, 0)); o.save(out)
print(out, "値", len(steps), "回", (r or {}).get("errors"))
