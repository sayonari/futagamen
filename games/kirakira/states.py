"""カービィのきらきらきっずの確認用の状態を作る： python3 games/kirakira/states.py → .cache/kirakira/ に m_challenge，m_round，m_story，m_time（遊び方ごとの始め）と top（組が上にいる所）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "kirakira"); os.makedirs(C, exist_ok=True); n = Nes(game="kirakira"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); w = lambda x: b(x) | b(x + 1) << 8; sv = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(600)
for k, f in (("start", 120), ("start", 120), ("a", 120)): n.press(k, 5, f)
st = n.save_state()
for nm, mv in (("challenge", 0), ("round", 1), ("story", 2), ("time", 4)):
    n.load_state(st); n.run(1)
    for _ in range(mv): n.press("right", 5, 30)
    for i in range(60):
        n.press("a" if i % 4 else "start", 5, 75)
        if all(w(x) in (1, 2, 3, 6) for x in (0x8936, 0x8938, 0x8926)) and b(0x8978) < 4 and w(0x893C) % 16 == 0: break
    sv("m_" + nm); print(nm, "遊び方", b(0x95E), "何組め", b(0x8978))
    if nm == "challenge":
        c = b(0x8978); n.hold("down")
        while b(0x8978) == c: n.run(1)
        n.pad = 0; n.run(3); sv("top")
