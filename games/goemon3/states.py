"""がんばれゴエモン3 の確認用の状態を作る（下画面の中では使わない）
  python3 games/goemon3/states.py          → .cache/goemon3/p1.st（はじまりの町）
  python3 games/goemon3/states.py F4EC …   → 行き先の札（$84 番地．NOTES.md）の所へ．r<部屋>.st
  おみつの家の戸口の物の「行き先の札」（人物の表の +$4E）を書きかえてから入る．からくり屋敷（部屋が $100 より小さい）は，場面 $7E007E を 4（読みこみ）にする"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "goemon3"); os.makedirs(C, exist_ok=True); n = Nes(game="goemon3"); u = lambda a: int(n.peek(0x7E0000 + a)[0]) | int(n.peek(0x7E0001 + a)[0]) << 8
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def w16(a, v): n.poke(0x7E0000 + a, v & 255); n.poke(0x7E0001 + a, v >> 8)
if not os.path.exists(os.path.join(C, "p1.st")):
    n.run(600)
    for _ in range(6): n.press("start", 5, 152)
    n.run(60); save("p1")
P = pickle.load(open(os.path.join(C, "p1.st"), "rb"))
for a in sys.argv[1:]:
    p = int(a, 16); n.load_state(P); n.run(1); n.press("right", 9, 2)
    for q in range(0x400, 0x1600):
        if u(q) == 0xF5E0: w16(q, p)
    n.hold("up")
    for _ in range(200):
        n.run(1)
        if u(0x8E) != 0x100: break
    n.pad = 0; r = int(n.peek(0x840002 | p)[0]) | int(n.peek(0x840003 | p)[0]) << 8
    if r < 0x100: w16(0xC0, 0xFFFF); w16(0x7E, 4)
    n.run(330); save("r%03X" % u(0x8E)); print(a, "部屋 %X" % u(0x8E))
