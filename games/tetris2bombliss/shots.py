"""下画面の全タブを実際の値で撮り，1 枚にまとめる．
  python3 games/tetris2bombliss/shots.py st:bc st:bp dump:mid [hold=2]
  st:名前 … .cache/tetris2bombliss/名前.st の RAM の値／dump:名前 … test_hold.py --dump で残した値と保存データ
  →  .cache/tetris2bombliss/shots/real_名前.png"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import ROOT, C
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot, gamelib
from PIL import Image
GID = os.path.basename(os.path.dirname(os.path.abspath(__file__)))
g = gamelib.game(GID); pts = gamelib.points(g)
S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
extra = "".join("&" + a for a in sys.argv[1:] if "=" in a and ":" not in a); nes = None
for arg in sys.argv[1:]:
    if ":" not in arg: continue
    kind, name = arg.split(":")
    if kind == "st":
        import pickle
        if nes is None:
            from nesrun import Nes
            nes = Nes(game=GID)
        nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(2); r = nes.ram
        d = {"v": gamelib.decode(pts, lambda a, n: r[a:a + n]), "store": {}}
    else: d = json.load(open(os.path.join(C, name + ".json")))
    ims = []
    for t in range(3):
        p = os.path.join(S, "_t%d.png" % t)
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps(d["store"]))), json.dumps([{"v": d["v"]}, {"v": d["v"]}]))
        if res and res["errors"]: print(res["errors"])
        ims.append(Image.open(p).convert("RGB"))
    w, h = ims[0].size; sheet = Image.new("RGB", (w * 3 // 2, h // 2))
    for i, im in enumerate(ims): sheet.paste(im.resize((w // 2, h // 2), Image.LANCZOS), (i * w // 2, 0))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name)
