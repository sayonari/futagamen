"""確認用の状態を作る： python3 games/sml2/states.py [面の番号（16 進）…]
→ .cache/sml2/ に map（世界の地図），lv<番号>（その面の始め）．地図から A で入る時に，面の番号を書きかえて好きな面へ行く（確認用だけ）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "sml2"); os.makedirs(O, exist_ok=True); n = Nes(game="sml2"); b = lambda a: int(n.peek(a)[0]); save = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
n.run(600); n.press("start", 5, 120); n.press("right", 14, 20); n.press("down", 10, 400); save("map"); st = n.save_state()
for i in [int(a, 16) for a in sys.argv[1:]] or [0, 2, 6, 12, 15, 18, 24]:
    n.load_state(st); n.hold("a"); n.poke(0xA269, 0x77)
    for _ in range(120):
        n.run(1)
        if b(0xA269) != 0x77: break
    n.poke(0xA269, i); n.pad = 0; n.run(330); save("lv%02X" % i); print("%02X" % i, "場面", hex(b(0xFF9B)))
