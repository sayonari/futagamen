"""FF4：「レベルアップまで」の計算が，本物の戦いの後の値と合うか： python3 games/ff4/verify_level.py
  ゴブリンとの戦い（states.py の b_goblin）で，もらう経験値ちょうどで上がる場合と，1 足りない場合を比べる"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="ff4"); st = pickle.load(open(os.path.join(ROOT, ".cache", "ff4", "b_goblin.st"), "rb"))
b = lambda a, k: int.from_bytes(n.peek(a, k).tobytes(), "little")


def put(a, v, k):
    for i in range(k): n.poke(a + i, v >> 8 * i & 255)


def run(short):
    n.load_state(st); n.run(2); c, lv = b(0x7E2080, 1) & 31, b(0x7E2082, 1); base = b(0x7E20BD, 3)
    p = (b(0x0FB500 + (c - 1) * 2, 2) | 0x0F0000) + (min(lv, 69) - 1) * 5; need = b(p + 3, 2) + (b(p + 2, 1) >> 5) * 65536
    gain = GAIN; put(0x7E20B7, base + need - gain - short, 3); put(0x7E1077, base + need - gain - short, 3)
    for i in range(3): put(0x7E2287 + i * 128, 1, 2)
    for i in range(400):
        n.press("a", 4, 16)
        if b(0x7E0203, 1) == 0 and i > 20: break
    n.run(60); return lv, b(0x1042, 1), b(0x1077, 3) - (base + need - gain - short)


GAIN = 1; _, _, GAIN = run(0); ok = True
for short in (0, 1):
    lv, now, g = run(short); want = lv + (short == 0); ok &= now == want; print("足りない数 %d：レベル %d → %d（もらった経験値 %d）%s" % (short, lv, now, g, "○" if now == want else "×"))
sys.exit(not ok)
