"""星のカービィ3の確認用の状態を作る： python3 games/kirby3/states.py [レベル-面 …]（例：1-1 3-2 5-2）
  sel：面を選ぶ画面（下画面の中では使わない書きかえで，全部の面を選べるようにした所） ／ s<レベル><面>：その面の頭"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "kirby3"); os.makedirs(C, exist_ok=True); n = Nes(game="kirby3")
def do(s):
    for p in s.split():
        k, v = p.split(":")
        if k == "w": n.run(int(v))
        else: n.press(k, int(v), 2)
def poke(a, v): n.poke(0x4000000 + a, v)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
do("w:900 start:5 w:200 start:5 w:200 start:5 w:200 a:5 w:200 a:5 w:300 a:5 w:300"); poke(0x53CD, 7); poke(0x53CB, 5); do("a:5 w:500 right:5 w:60 left:5 w:60"); save("sel"); sel = n.save_state()
for a in sys.argv[1:] or ["1-1", "3-2", "5-2"]:
    w, s = a.split("-"); n.load_state(sel); poke(0x53CD, 7); poke(0x53CB, 5); poke(0x53CF, int(w) - 1); poke(0x53D3, int(s)); do("a:5 w:420"); save("s" + w + s); print(a)
