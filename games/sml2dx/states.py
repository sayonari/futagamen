"""確認用の状態を .cache/sml2dx/ に作る： python3 games/sml2dx/states.py [面の番号（16 進）…]  → map（世界の地図），lv<番号>．地図から入る時に面の番号を書きかえる（確認用だけ）"""
import os, sys; R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "games", "dq12gb", "dev"))
from k import N
n = N("sml2dx"); os.makedirs(n.d, exist_ok=True); b = lambda a: int(n.n.peek(a)[0]); n.go("w:600 start:5:120 right:14:20 down:10:400", False); n.save("map"); st = n.st()
for i in [int(a, 16) for a in sys.argv[1:]] or range(32):
    n.n.load_state(st); n.n.hold("a"); n.wr((0xA269, 0x77))
    for _ in range(120):
        n.n.run(1)
        if b(0xA269) != 0x77: break
    n.wr((0xA269, i)); n.n.pad = 0; n.n.run(330); n.save("lv%02X" % i)
