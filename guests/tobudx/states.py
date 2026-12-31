"""確認用の状態を作る： python3 guests/tobu/states.py tobu|tobudx → .cache/<id>/ に menu（面えらび），go（PLAINS の始まり），win（ゴールの後．敵をよけて飛ぶ自動操縦）"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
G = sys.argv[1] if len(sys.argv) > 1 else "tobu"; O = os.path.join(ROOT, ".cache", G); os.makedirs(O, exist_ok=True); n = Nes(rom=os.path.join(ROOT, "guests", G, G + ".gb")); put = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb")); P = lambda a: int(n.peek(a)[0])
T, X, BL, GS = (0xC168, 0xC0C2, 0xC23A, 0xC0A5) if G == "tobudx" else (0xC0E1, 0xC0BB, 0xC1A2, 0xC0A4)
n.run(1240); n.press("start", 5, 120); n.press("start", 5, 120); put("menu"); n.press("a", 5, 220); put("go")
for f in range(4000):
    n.poke(BL, 128); n.hold("b"); y = P(X + 1); g = [i for i in range(10) if P(T + i) == 8]
    if g: n.poke(X, P(T - 20 + g[0]))
    else:
        for x in (88, 30, 146, 60, 116, 45, 130, 75, 100):
            if all(not (P(T + i) and abs(P(T - 20 + i) - x) < 26 and abs(P(T - 10 + i) + 3 - y) < 30) for i in range(10)): n.poke(X, x); break
    n.run(1)
    if P(GS) == 6: break
n.pad = 0; n.run(300); put("win"); print("ゴールまで", f, "コマ．記録（秒，点）", n.peek(0x04000000, 2).tolist())
