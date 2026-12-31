"""ヨッシーのクッキーの確認用の状態を作る： python3 games/ycookie/states.py → .cache/ycookie/ に s_action（アクション 1-1），s_grow（行と列が来ている所），s_puz（パズル 1-1），s_pass（1-1 クリアのあと），s_demo（題名のあとの見本）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "ycookie"); b = lambda n, x: int(n.peek(0x7E0000 + x)[0])
def sv(n, k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def cur(n): return (b(n, 0x373) - 8) // 16, (b(n, 0x374) - 8) // 16
def go(n, x, y, run=None):
    run = run or n.run
    for _ in range(40):
        c = cur(n)
        if c == (x, y): return
        n.hold("left" if c[0] > x else "right" if c[0] < x else "down" if c[1] > y else "up"); run(6); n.pad = 0; run(8)
def turn(n, q, i, d, run=None):      # 1 手動かす
    run = run or n.run; go(n, 0 if q == "r" else i, i if q == "r" else 0, run); m = b(n, 0x93B); n.hold("a"); run(5); n.hold("a", ("right" if d > 0 else "left") if q == "r" else "up" if d > 0 else "down")
    for _ in range(20):
        run(1)
        if b(n, 0x93B) != m: break
    n.pad = 0; run(20)
def stage(n, r, s):      # s_pass から，番号を書きかえて，その面を始める
    n.load_state(pickle.load(open(os.path.join(C, "s_pass.st"), "rb"))); n.press("start", 5, 0)
    for i in range(200):
        if i < 100:
            for x in (0x13C, 0x156, 0x202): n.poke(0x7E0000 + x, r - 1)
            n.poke(0x7E013E, s - 1)
        n.run(1)
    n.press("start", 5, 60)
if __name__ == "__main__":
    os.makedirs(C, exist_ok=True); n = Nes(game="ycookie"); n.run(5); top = n.save_state(); n.run(695); n.press("start", 5, 200); n.press("start", 5, 460); st = n.save_state()
    for nm, k in (("s_action", 0), ("s_puz", 2)):
        n.load_state(st); n.run(1)
        for _ in range(k): n.hold("down"); n.run(10); n.pad = 0; n.run(20)
        n.press("start", 5, 170)
        for i in range(8):
            n.press("start", 5, 150)
            if b(n, 0x364) and b(n, 0x366) and b(n, 0x37A) == 1: break
        sv(n, nm); print(nm, "場面", b(n, 0x44), "盤面", b(n, 0x364), b(n, 0x366))
        if not k: n.run(1000); sv(n, "s_grow")
        else: turn(n, "c", 2, -1); turn(n, "c", 2, -1) if b(n, 0x366) else None; n.run(500); sv(n, "s_pass"); print("クリア", b(n, 0x366) == 0)
    n.load_state(top); n.run(1)
    for i in range(120):
        n.run(100)
        if b(n, 0x131): break
    n.run(300); sv(n, "s_demo"); print("見本", b(n, 0x131), b(n, 0x44))
