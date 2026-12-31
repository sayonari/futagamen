"""アクションの「ひらめき」の通し試験：本物のゲームと下画面プログラムをつなぎ，ひらめきのとおりに動かし続ける（先に states.py）． python3 games/ycookie/test_action.py [回数=60]
出た手順どおりに動かして 1 本そろったか（途中で行や列がくっつくと，手順は無しになる）と，得点・面の記録が本物と合うかを見る"""
import sys, os
N = int(sys.argv[1]) if len(sys.argv) > 1 else 60; sys.argv = sys.argv[:1]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "test_puzzle.py")).read(); exec(src[:src.index("L = [a for a")])
import pickle
n.load_state(pickle.load(open(os.path.join(R, ".cache", "ycookie", "s_action.st"), "rb"))); n.run(1); ask({"v": {"scene": 0}}); w = lambda x: b(x) | b(x + 1) << 8; tot = lambda: sum(w(0x54C + 4 * i) for i in range(5)); st = dict(hints=0, lines=0, cut=0, none=0, over=0); run(40)
def turn(q, i, d):
    states.go(n, 0 if q == "r" else i, i if q == "r" else 0, run); g0 = grid(); n.hold("a"); run(5); n.hold("a", ("right" if d > 0 else "left") if q == "r" else "up" if d > 0 else "down")
    for _ in range(12):
        run(1)
        if grid() != g0: break
    n.pad = 0; run(12)
while st["hints"] < N:
    if b(0x378) == 5: st["over"] += 1; break
    for _ in range(300):
        if b(0x366) and b(0x37A) == 1: break
        run(5)
    else: n.press("start", 5, 30); continue
    run(8); s0 = tot(); tap(262, 126); h = dbg["hint"]
    if not h: st["none"] += 1; run(200); continue
    st["hints"] += 1
    for _ in range(8):
        turn(*h["path"][0]); run(12); h = dbg["hint"]
        if not h: break
    run(20)
    for _ in range(20):
        if tot() > s0: break
        run(8)
    st["lines" if tot() > s0 else "cut"] += 1
    if dbg["hint"]: tap(262, 126)
run(80); print(st, "得点", w(0x3F8) * 10, "面", b(0x13C) + 1, b(0x13E) + 1); print({x: dbg["save"][x] for x in ("best", "round", "stage", "baked")}, [w(0x54C + 4 * i) for i in range(5)]); node.kill()
