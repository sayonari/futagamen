"""確認用の状態を作る： python3 games/nekotako/states.py → .cache/nekotako/ に wmap（世界の地図），play（1-1 の始まり），st1〜（1-2 から先．自動操縦で面を終わらせて進む）
自動操縦は，主人公の位置を書きかえて，ネコをたたく → 落ちた魚を取る → 船へもどる，をくり返す"""
import os, pickle, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "nekotako"); os.makedirs(O, exist_ok=True); n = Nes(game="nekotako"); save = lambda f: pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb")); A = 0x7E0000
W = lambda a: int(n.peek(A + a)[0]) | int(n.peek(A + 1 + a)[0]) << 8
def w(a, v): n.poke(A + a, v & 255); n.poke(A + 1 + a, v >> 8)
def put(x, y): w(0x402, x * 4); w(0x404, y * 4); w(0x406, 0); w(0x408, 0)
S = lambda t: [a for a in range(0x400, 0x600, 32) if W(a) == t]
hud = lambda: n.vpeek(0xF098)[0] == 0x34 and n.vpeek(0xF09A)[0] == 0x29


def clear():
    for t in range(400):
        if W(0x1B0) >= W(0x1B2): return True
        u = S(6)
        if W(0x1AC) and u: put(W(u[0] + 10), W(u[0] + 12) - 22); n.run(25); continue
        f = S(3); c = [a for a in S(4) if not W(a + 0x1E)]
        if f: put(W(f[0] + 10), W(f[0] + 12)); n.run(3)
        elif c: a = c[t % len(c)]; put(max(4, W(a + 10) - 12), W(a + 12)); n.press("y", 4, 6)
        else: n.run(20)
    return False


n.run(900); n.press("start", 5, 120); n.press("start", 5, 180); save("wmap")
for k in range(int(sys.argv[1]) if len(sys.argv) > 1 else 3):
    for i in range(80):
        if hud() and S(1) and S(6) and W(0x1B0) == 0: break
        n.press("a", 5, 30)
    n.run(60); save("st%d" % W(0x172) if k else "play"); print("フィールド", W(0x172), "魚", W(0x1B2), "残り時間", W(0x1B8)); print("  クリア", clear()); n.run(600)
