"""下画面の主な画面を tools/shot.py で撮って .cache/binaryland/shots/ に置く（先に tools/build.py binaryland）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
from PIL import Image
n = nes(); n.run(100); title = dsrig.values(n)
load("play"); n.hold("right"); n.run(40); n.hold("up"); n.run(50); n.pad = 0; n.run(4); p1 = dsrig.values(n); g1 = n.frame.copy()
n.run(150); n.hold("left"); n.run(30); n.pad = 0; n.run(200); p17 = dsrig.values(n); g17 = n.frame.copy()   # しばらく後（くもが動いた後）
trap = dict(p1, gs=1)
REC = {"binaryland_ds": {"top": 17, "miss": 9, "r": dict({str(i): {"c": 1 + i % 2, "t": 300 + i * 23, "m": i % 3} for i in range(1, 15)}, **{"15": {"c": 0, "t": -1, "m": 3}})}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_map_r1", "tab=0", p1)
T("03_map_later", "tab=0" + q, p17, fresh=False)
T("04_map_trapped", "tab=0", trap)
T("05_record", "tab=1" + q, p17, fresh=False)
dsrig.sheet(["01_title", "02_map_r1", "03_map_later", "04_map_trapped", "05_record"], "sheet1")
im = Image.new("RGB", (512, 240)); im.paste(Image.fromarray(g1), (0, 0)); im.paste(Image.fromarray(g17), (256, 0)); im.save(os.path.join(C, "shots", "game.png"))
