"""実プレイの値（test_hold.py --dump で残した .cache/drmario/名前.json）で下画面の全タブを撮り，1 枚にまとめる．
  python3 games/drmario/shots.py mid over   →  .cache/drmario/shots/real_名前.png"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from probe import ROOT, C
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot
from PIL import Image
S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
for name in sys.argv[1:]:
    d = json.load(open(os.path.join(C, name + ".json"))); ims = []
    for t in range(3):
        p = os.path.join(S, "_t%d.png" % t)
        shot.shot("drmario", p, "tab=%d&hold=12&store=%s" % (t, urllib.parse.quote(json.dumps(d["store"]))), json.dumps([{"v": d["v"]}, {"v": d["v"]}]))
        ims.append(Image.open(p).convert("RGB"))
    w, h = ims[0].size; sheet = Image.new("RGB", (w * 3, h))
    for i, im in enumerate(ims): sheet.paste(im, (i * w, 0))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name)
