"""覚える特技の条件が正しいか：あと 1 でレベルが上がる なかまに，条件ぎりぎりの力を持たせて（足りない時と 足りる時），戦いに勝たせる"""
from states import *
S = lambda i: ROM.N[639 + i]
def run(sp, lv, st, learn, know=()):
    load("t_gate1"); mate(0, sp, "ためし", 0, lv, know=know, flag=2); r = ROM.b(0x034461 + 43 * sp, 43); ex = int.from_bytes(ROM.b(0x1341E6 + 297 * r[2] + 3 * lv, 3), "little") - 1; b = 0xCAC1; wr(b + 0x4D, ex, ex >> 8, ex >> 16); wr(b + 0x31, *(list(learn) + [255] * 25)[:25])
    for k, v in enumerate(st): wr(b + 0x50 + 2 * k, v, v >> 8)
    fight(2)
    for _ in range(60):
        go("a:5:60")
        if P(0xC88A)[0] != 2: break
    return int(P(b + 0x4B)[0]), [S(int(x)) for x in P(b + 0x29, 8) if x < 178], [int(P(b + 0x50 + 2 * k)[0]) | int(P(b + 0x51 + 2 * k)[0]) << 8 for k in range(1, 9, 1)]
for nm, s, kn in (("ギラ", 3, ()), ("ベギラマ", 4, (3,)), ("ホイミ", 43, ()), ("たいあたり", 60, ()), ("れんぞくこうげき", 80, ())):
    q = ROM.b(0x0650E0 + 18 * s, 18); n_ = [q[1 + 2 * k] | q[2 + 2 * k] << 8 for k in range(6)]; lv = max(1, q[0] - 1); base = ROM.b(0x164874 + s)[0]
    for ok in (0, 1):
        v = [max(1, x + 5 if ok else x // 3) for x in n_]; st = [max(60, v[0]), max(60, v[0]) if ok else max(9, v[0]), v[1], v[1], max(40, v[2]), v[3], v[4], v[5], 5]; l2, k2, _ = run(8, lv, st, [base if not kn else kn[0]], kn); print(nm, "力が 足りる" if ok else "足りない", "Lv", lv, "→", l2, k2, "○" if (nm in k2) == bool(ok) else "×")
