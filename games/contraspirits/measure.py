"""武器の効き目を数える：1 面のバリケードの前で，的の体力を大きくして，Y をおし続けて 5 秒でへった量．  python3 games/contraspirits/measure.py"""
from bossrig import *
if __name__ == "__main__":
    n = boot(); get(n, "boss1_8"); print([(hex(q[0]), hex(q[1]), q[2], q[3], q[4]) for q in foes(n)]); S = n.save_state()
    for x in (60, 130):
        for k, nm in enumerate(("はじめの銃", "スプレッド", "クラッシュ", "ホーミング", "火炎", "レーザー")):
            n.load_state(S); n.run(1); B = {q[0]: 20000 for q in foes(n) if q[1] in (0x14, 0x15)}
            for a in B: pw(n, a + 6, 20000)
            pw(n, 0x1F80, 2)
            for f in range(300): god(n); [[n.poke(W + q[0] + i, 0) for i in range(64)] for q in foes(n) if q[1] in (0x0A, 0x0B)]; pw(n, 0x20A, x); pw(n, 0x204, 0); (pw(n, 0x20E, 185), pw(n, 0x212, 4)) if f == 0 else None; pw(n, 0x1F84, k); pw(n, 0x1F86, k); n.hold("y"); n.run(1)
            print("x", x, nm, {hex(w(n, a + 0x10)): 20000 - w(n, a + 6) for a in B}); sys.stdout.flush()
