"""覚える技の表が正しいか：あと少しでレベルが上がる仲間で実際に戦いに勝ち，立った印が表どおりかを見る"""
from states import *
def bits(k): b = n.peek(0x7E2040 + 42 * k, 42); return int(b[18]), int(b[35]) | int(b[36]) << 8 | int(b[37]) << 16
ok = ng = 0
for P in ([(0, 21), (3, 12), (0x82, 9)], [(1, 23), (2, 11), (7, 12)], [(0x87, 6), (0x85, 19), (0xA4, 7)], [(0x94, 3), (0x83, 9), (0x88, 9)], [(0x9A, 3), (0xA1, 9), (0x92, 9)]):
    base(1, [(i, lv, (400, 400), (100, 100), (250, 250, 250, 50, 40), 1000, [27] if i < 128 else [48], 1, 0, 1001) for i, lv in P]); warp(12, 1, 22, 58); a = [bits(k) for k in range(3)]; fight(2)
    for _ in range(160):
        go("a:5:30")
        if n.peek(0x7E1944)[0] != 82: break
    go("10*a:5:60")
    for k, (i, lv) in enumerate(P):
        l2, b2 = bits(k); E = ROM_LEARN(i)[0]; want = 0
        for q in E:
            if q[0] <= l2: want |= q[1] | (q[2] | q[3] << 8) << 8
        g = b2 & want == want and b2 & ~want == a[k][1] & ~want; ok += g; ng += not g; print("番号 %02X" % i, "レベル", a[k][0], "→", l2, "%06X → %06X" % (a[k][1], b2), "表と合う" if g else "ちがう %06X" % want)
print("合う", ok, "合わない", ng)
