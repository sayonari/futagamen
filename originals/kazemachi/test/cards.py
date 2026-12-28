"""札 8 種：本物の下画面をさわって置き，予定表がどう変わるか・得た電気が合うかを調べる（電気だけ書きこむ）"""
from bot import *
b = Bot(1, 1); n = b.n; b.begin(8); n.run(60); ok = 0; C = [0, 6, 4, 5, 6, 8, 8, 8, 12]
def pl(): r = n.ram; return {i: [int(x) for x in r[0x640 + i * 6:0x646 + i * 6]] for i in range(12) if r[0x640 + i * 6]}
for c in range(1, 9):
    for _ in range(4): b.send({"v": desk.values(n)}); n.run(3)
    n.poke(0x606, 40); b.send({"v": desk.values(n)}); q = [p for p in b.dbg["plan"] if 14 <= p[1] <= 75 and not p[5]][0]; bef = pl(); en = int(n.ram[0x606]); lane = (q[2] + 2) % 5
    b.send({"tap": [7.75 + (c - 1) * 38.5 + 17, 215]}); b.send({"tap": [33 + lane * 45, q[7]]}); k = int(b.dbg["pend"]["key"].split(":")[0]); bef = {**bef, k: pl()[k]}; n.run(2); aft = pl(); a, z = bef[k], aft[k]
    d = [z[0] - a[0], z[1] == lane, z[2], z[3] - a[3], z[4]]; same = sum(1 for k, v in aft.items() if v[0] == z[0])
    good = n.ram[0x6A6] == 1 and int(n.ram[0x606]) == en - C[c] and z[1] == lane and {1: z[4] == a[4] | 1, 2: z[4] == a[4] | 2 and z[0] <= a[0] // 2 + 1, 3: z[4] == a[4] | 4 and z[0] >= a[0] + 14, 4: z[2] == 0, 5: z[4] == a[4] | 16, 6: z[3] == min(7, a[3] * 2), 7: z[4] == a[4] | 8, 8: same >= 2}[c]
    ok += good; print(c, "前", a, "後", z, "同時", same, "○" if good else "×")
n.poke(0x606, 2); b.send({"v": desk.values(n)}); s0 = int(n.ram[0x6A5]); b.send({"tap": [25, 215]}); b.send({"tap": [33, 60]}); print("電気不足は送らない", int(n.ram[0x6A0]) == s0, b.dbg["note"]); print("合格 %d/8" % ok)
