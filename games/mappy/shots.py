"""下画面の主な画面を tools/shot.py で撮って .cache/mappy/shots/ に置く（先に tools/build.py mappy）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
from PIL import Image
n = nes(); n.run(100); title = dsrig.values(n)
load("ready"); n.hold("right"); n.run(150); n.pad = 0; p1 = dsrig.values(n); g1 = n.frame.copy()
n.hold("left"); n.run(330); n.pad = 0; p2 = dsrig.values(n); g2 = n.frame.copy()
REC = {"mappy_ds": {"top": 7, "hi": 48210, "miss": 6, "r": dict({str(i): {"c": 1 + i % 2, "s": 3000 + i * 850, "m": i % 3} for i in range(1, 7)}, **{"7": {"c": 0, "s": 0, "m": 2}})}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_now_a", "tab=0", p1)
T("03_now_b", "tab=0", p2)
T("04_record", "tab=1" + q, p2, fresh=False)
dsrig.sheet(["01_title", "02_now_a", "03_now_b", "04_record"], "sheet1", 2)
im = Image.new("RGB", (512, 240)); im.paste(Image.fromarray(g1), (0, 0)); im.paste(Image.fromarray(g2), (256, 0)); im.save(os.path.join(C, "shots", "game.png"))
