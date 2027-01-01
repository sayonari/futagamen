"""沙羅曼蛇の素材：6つの面の全体の絵とボスの写真，出てくる敵の台本と絵（どれも capture_stages.py がゲーム自身から作る）．
drops.json＝カプセルを落とす敵の出る位置（find_drops.py で調べた数．絵ではない）"""
import json, os, shutil


def build(g, theme, rom):
    here = os.path.dirname(os.path.abspath(__file__)); a = os.path.join(theme, "assets"); c = os.path.join(g["cache"], "stages"); d = json.load(open(os.path.join(c, "data.json")))
    shutil.copy(os.path.join(c, "men.png"), os.path.join(a, "art.png"))
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(d["men"], separators=(",", ":")) + ";")
    for i in range(6):
        for k in "sb": shutil.copy(os.path.join(c, "%s%d.png" % (k, i)), a)
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.SAL=" + json.dumps({"len": d["len"], "gate": d["gate"], "core": d["core"], "wave": d["wave"], "drop": json.load(open(os.path.join(here, "drops.json")))}, separators=(",", ":")) + ";")
