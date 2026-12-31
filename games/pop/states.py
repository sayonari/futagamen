"""プリンス・オブ・ペルシャの，どの面からでも始めた状態を作る（下画面の確認用）： python3 games/pop/states.py [面の番号（0〜19．21＝見本，22〜26＝練習） …]  → .cache/pop/L<番号>.st，やられて「続ける」を待つ dead.st"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "pop"); os.makedirs(C, exist_ok=True); n = Nes(game="pop"); put = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(800); n.press("start", 5, 200); put("menu"); n.press("a", 5, 200); n.run(900); n.poke(0x7E0508, 0); n.run(600); put("dead"); dead = n.save_state()
for a in sys.argv[1:] or range(20):
    n.load_state(dead); n.run(1); n.poke(0x7E0544, int(a)); n.press("a", 8, 500); put("L%s" % a); print(a, "面の番号", n.peek(0x7E0579)[0], "体力", n.peek(0x7E0508)[0])
