"""呪文の効きやすさの読み方が正しいか：同じ戦いを少しずつずらして何度もやり直し，呪文をかけて，効いた割合を表の割合と比べる： python3 games/dq12sfc/dev/verify_res.py"""
from states import *
load("i_start"); i_late(); goto(0x22, 70, 101)
RATE = (100, 85, 60, 48, 36, 24, 12, 0)
def enemy(i):
    """戦いの最中の敵 1 体を i 番にすりかえる（能力の番地 $0EE0，HP）"""
    a = 0xDA0E + 18 * (i - 1); wr(0xF2B, i); wr(0xEE0, a, a >> 8); wr(0xFE9, 200); wr(0xFF7, 200); wr(0xC09, 150); wr(0xC0D, 90)
fight(2); save("res")
def cast(row, col, i, w):
    load("res"); enemy(i); n.run(w); go("down:4:12 a:4:30"); go("down:4:10 " * row + "right:4:10 " * col + "a:4:20"); hp = 200
    for _ in range(14):
        go("a:4:16")
        if rd(0xFE9) != 200: return True
        if rd(0x100C) or rd(0x1013): return True
    return False
if "pic" in sys.argv:
    load("res"); enemy(33); go("down:4:12 a:4:40"); n.screenshot(os.path.join(C, "res.png"), 2); print(cast(0, 0, 33, 1)); n.screenshot(os.path.join(C, "res2.png"), 2)
else:
    for (row, col), nm, by in (((0, 1), "ギラ", 6), ((1, 0), "ラリホー", 7)):
        for i in (30, 36, 33, 38, 28):
            r = ROM.b(0x0BDA0E + 18 * (i - 1) + by)[0] >> 5; k = sum(cast(row, col, i, 1 + 3 * w) for w in range(40)); print(nm, "敵", i, "値", r, "表 %d%%" % RATE[r], "効いた %d／40" % k, flush=True)
