"""下画面の主な画面を tools/shot.py で撮って .cache/pacman/shots/ に置く（先に tools/build.py pacman）．値は実際のゲームの RAM から読む．"""
import sys, os, json, urllib.parse; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
from PIL import Image
n = nes(); n.run(100); title = dsrig.values(n)
load("ready")
for s in ["left", "down", "right", "up", "left"]: n.hold(s); n.run(45)
n.pad = 0; p1 = dsrig.values(n); g1 = n.frame.copy()
n.hold("down"); n.run(45); n.pad = 0; n.run(60); p2 = dsrig.values(n); g2 = n.frame.copy()
REC = {"pacman_ds": {"top": 5, "hi": 31240, "miss": 4, "eaten": 23, "best4": 3, "r": {"0": {"c": 3, "m": 0}, "1": {"c": 2, "m": 1}, "2": {"c": 1, "m": 2}, "3": {"c": 1, "m": 0}, "4": {"c": 0, "m": 1}}}}
q = "&store=" + urllib.parse.quote(json.dumps(REC))
T = dsrig.take
T("01_title", "tab=0", title)
T("02_now", "tab=0", p1)
T("03_now_power", "tab=0&chain=1" + q, p2, fresh=False)
T("04_record", "tab=1" + q, p2, fresh=False)
dsrig.sheet(["01_title", "02_now", "03_now_power", "04_record"], "sheet1", 2)
im = Image.new("RGB", (512, 240)); im.paste(Image.fromarray(g1), (0, 0)); im.paste(Image.fromarray(g2), (256, 0)); im.save(os.path.join(C, "shots", "game.png"))
