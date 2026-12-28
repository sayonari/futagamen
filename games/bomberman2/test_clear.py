"""面クリアの記録の確かめ（仮の値）：本物の 1-1 の値を下画面へ流したあと，ステージ番号（$3E）だけ 1 つ進めた値を流し，
「1-1 をクリア・残りタイム」が記録されるかを見る．実際に出口へ入ってはいない（自動操作で敵を倒しきれないため）．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import dsrig
n = nes(); load("s11"); rig = dsrig.Rig()
v = dsrig.values(n); t = v["t2"] * 100 + v["t1"] * 10 + v["t0"]
rig._io({"v": dict(v, play=0)}); rig._io({"v": v}); rig._io({"v": dict(v, play=0)})
d = rig._io({"v": dict(v, play=0, stage=1)})["dbg"]
r = d["save"]["rec"].get("1-1")
print("OK " if r and r["clear"] == 1 and r["best"] == t else "NG ", "1-1 の記録", r, "（そのときの残りタイム %d）" % t)
d = rig._io({"v": dict(v, stage=1)})["dbg"]
print("OK " if d["cur"]["key"] == "1-2" else "NG ", "次の面", d["cur"]["key"])
rig.close()
