"""確認用の状態を作る： python3 games/popndis/states.py popndis|popnani → .cache/<id>/ に psel（フリーの曲選び），p0（1曲めの始まり），pc（その 15 秒ほど後．何も押さない）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
G = sys.argv[1] if len(sys.argv) > 1 else "popndis"; O = os.path.join(ROOT, ".cache", G); os.makedirs(O, exist_ok=True); n = Nes(game=G); put = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
P = {"popndis": "w900 start60 start120 down30 down30 a150 a300 right150 a200", "popnani": "w900 start120 down60 down60 a150 a150 a150"}[G]
for q in P.split():
    k = q.rstrip("0123456789"); w = int(q[len(k):]); n.run(w) if k == "w" else n.press(k, 5, w)
    if k == "w": boot = n.save_state()
put("psel")
if G == "popndis":      # マジカルモード（かんたんな形）の曲選びも残す
    keep = n.save_state(); n.load_state(boot)
    for q in P.replace("right150 ", "").split()[1:]: n.press(q.rstrip("0123456789"), 5, int(q.lstrip("abcdefghijklmnopqrstuvwxyz")))
    put("msel"); n.load_state(keep)
for f in range(1200):
    n.pad = 0; n.hold("a") if f % 90 < 5 else None; n.run(1)
    if n.peek(0xC94C)[0]: break
n.pad = 0; put("p0"); n.run(1400); put("pc"); print("曲", n.peek(0xC540)[0], "時刻", int(n.peek(0xC947)[0]) | int(n.peek(0xC948)[0]) << 8)
