"""ドクターマリオ（SFC）の確認用の状態を作る： python3 games/drmariosfc/states.py → .cache/drmariosfc/ に p0（レベル 4・MED の頭），com（コンピューターと対戦），last（あと 1 ぴき）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "drmariosfc"); os.makedirs(C, exist_ok=True); n = Nes(game="drmariosfc"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); sv = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(500); st = n.save_state(); n.press("start", 5, 210)
for _ in range(4): n.press("right", 5, 8)
n.press("start", 5, 150)
while b(0x305) != 5: n.run(1)
sv("p0"); print("レベル", b(0x340), "ウイルス", b(0x3CE))
for r in range(1, 17):
    for c in range(1, 9): n.poke(0x7E0100 + r * 16 + c, 0)
for r, c, v in ((16, 4, 0x81), (15, 4, 0x15), (14, 4, 0x11), (16, 5, 0x1B), (16, 6, 0x1E), (16, 7, 0x02)): n.poke(0x7E0100 + r * 16 + c, v)
n.poke(0x7E03CE, 1); n.poke(0x7E0317, 2); sv("last")
n.load_state(st); n.run(1)
for _ in range(2): n.press("down", 5, 20)
for _ in range(6):
    n.press("start", 5, 200)
    if b(0x305) == 5: break
n.run(150); sv("com")
