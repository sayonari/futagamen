"""確認用の状態を作る： python3 games/drmariogb/states.py → .cache/drmariogb/ に lv8（レベル 8 の始め），lv0，near（あと 1 つでクリア），clear，over，pause"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "drmariogb"); os.makedirs(O, exist_ok=True); n = Nes(game="drmariogb"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def play():
    while b(0xFFE1) != 4 or not 24 <= b(0xC201) <= 40: n.run(1)
n.run(300); n.press("start", 4, 60); sel = n.save_state(); n.press("start", 4, 60); play(); save("lv0"); n.press("start", 4, 30); save("pause")
n.load_state(sel); n.run(1)
for _ in range(8): n.press("right", 4, 8)
n.press("start", 4, 60); play(); save("lv8")
for i in range(128): n.poke(0xC800 + i, 0xE2 if 120 <= i < 123 else 0xFF)
for a, v in ((0xFFD5, 0), (0xFFD6, 0), (0xFFD7, 3), (0xFFD2, 3), (0xFFD1, 3), (0xC203, 21)): n.poke(a, v)
while b(0xC202) > 48: n.press("left", 3, 3)
save("near"); n.hold("down"); n.run(60); n.pad = 0; n.run(500); save("clear")
n.load_state(pickle.load(open(os.path.join(O, "lv0.st"), "rb"))); n.hold("down"); n.run(1500); n.pad = 0
while b(0xFFE1) not in (15, 16): n.run(10); n.hold("down")
n.pad = 0; n.run(120); save("over"); print("できました", b(0xFFE1))
