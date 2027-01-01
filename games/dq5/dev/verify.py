"""出る敵の組が正しいか：地上と洞くつで実際に戦いになるまで歩き，出た敵が下画面の表に入っているかを見る"""
from states import *
Z = lambda z: set(ROM.b(0x2396F3 + 22 * z + 12, 10)); W = {0: 0x23F1FC, 1: 0x23F273, 2: 0x23F394}; ok = ng = 0
for e, P, (a, f, x, y) in ((1, MID, (2, 0, 0x1D, 0x50)), (2, LATE, (24, 0, 0x1E, 0x5A)), (1, MID, (41, 0, 0x20, 0x32)), (2, LATE, (32, 0, 0x2F, 0x36)), (1, MID, (4, 0, 0x1B, 0x48)), (2, LATE, (31, 0, 0x64, 0x1C))):
    for s in range(3):
        base(e, P); 
        if not out(a, f, x, y, "right" if a == 31 else "down"): print("外に出られない", a); break
        if not fight(s + 1, 300): print("出ない", a); continue
        q = n.peek(0x7E00B6, 4); tx, ty = (int(q[0]) | int(q[1]) << 8) >> 1, (int(q[2]) | int(q[3]) << 8) >> 1; z = int(ROM.b(W[e] + (ty >> 4) * 17 + (tx >> 4))[0]); b = n.peek(0x7E07C0, 128).reshape(8, 16); L = {int(r[0]) for r in b if r[10] & 64}; sp = set(ROM.b(0x23B04B + 6 * (ROM.b(0x2396F3 + 22 * z + 11)[0] >> 3), 3)); good = L <= Z(z) | sp; ok += good; ng += not good; print(a, (tx, ty), "組", z, "ゲーム", int(n.peek(0x7E1A98)[0]), sorted(L), good)
print("合う", ok, "合わない", ng)
