"""主な画面を撮る（先に build.py punchout と test_play.py）： python3 games/punchout/shots.py [en]  → .cache/punchout/shots/"""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "tools"))
import shot; from PIL import Image
C = os.path.join(R, ".cache", "punchout"); O = os.path.join(C, "shots"); os.makedirs(O, exist_ok=True); en = "en" in sys.argv; S = json.load(open(os.path.join(C, "seq.json")))
sv = {"punchout_ds": {"ko": {"0": 41, "1": 131, "2": 58, "3": 224, "4": 102, "5": 199}, "w": {"0": 3, "1": 2, "2": 1, "3": 1, "4": 1, "5": 1, "6": 1}, "l": {"6": 2, "2": 1}, "log": [[6, 1, "判定", 540], [6, 0, "TKO", 211], [5, 1, "KO", 199], [4, 1, "KO", 102], [3, 1, "TKO", 224], [2, 1, "KO", 58], [2, 0, "KO", 75]]}}
q = "lang=" + ("en" if en else "ja") + "&store=" + __import__("urllib.parse").parse.quote(json.dumps(sv)); L = []
for name, tab, seq in (("title", 0, S["title"][-3:]), ("vs", 0, S["vs6"][-3:]), ("fight", 0, S["fight1"]), ("down", 0, S["end1"][:14]), ("win", 0, S["end1"]), ("lose", 0, S["end6"]), ("cards", 1, S["title"][-3:]), ("detail", 1, S["title"][-3:] + [{"tap": [222, 60]}, {"v": S["title"][-1]["v"]}]), ("rec", 2, S["title"][-3:])):
    p = os.path.join(O, name + ("_en" if en else "") + ".png"); r = shot.shot("punchout", p, q + "&tab=%d" % tab, json.dumps(seq)); L.append(p); print(name, r and r["errors"], r and r["writes"][:3])
W = Image.new("RGB", (3 * 640, 3 * 480))
for i, p in enumerate(L): W.paste(Image.open(p).convert("RGB").resize((640, 480)), (i % 3 * 640, i // 3 * 480))
W.save(os.path.join(O, "all%s.png" % ("_en" if en else "")))
