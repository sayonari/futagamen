"""呪文の効き方の表が正しいか：戦いの敵の番号だけを入れかえて，主人公の バギマ（風）と，仲間の呪文を当て，減った HP を表の値（0〜3）ごとに比べる"""
from states import *
RES = lambda i, t: int.from_bytes(ROM.b(0x238000 + 25 * i + 12, 5), "big") >> 36 - 2 * t & 3
def cast(who, down, ids, wait):
    n.load_state(S); n.run(wait)
    for k, i in enumerate(ids): wr(0x7E07C0 + 16 * k, i); wr(0x7E07C2 + 16 * k, 0x84, 3)
    go("a:5:50 down:5:20 a:5:50 " + "right:5:15 " * (down & 1) + "down:5:15 " * (down >> 1) + "a:5:50 a:5:50"); h0 = [900] * 3; best = [0] * 3
    for _ in range(90):
        n.run(10); h = [int(n.peek(0x7E07C2 + 16 * k)[0]) | int(n.peek(0x7E07C3 + 16 * k)[0]) << 8 for k in range(3)]
        if any(a != b for a, b in zip(h, h0)): n.run(420); h = [int(n.peek(0x7E07C2 + 16 * k)[0]) | int(n.peek(0x7E07C3 + 16 * k)[0]) << 8 for k in range(3)]; return [a - b for a, b in zip(h0, h)]
    return best
M = [ROM.names(0x23C240, 433)[197 + i] for i in range(236)]
for nm, ident, t, down in (("バギ系（主人公 バギ）", 0, 4, 2), ("ヒャド系（むすめ ヒャダルコ）", 2, 3, 2), ("イオ系（むすめ イオ）", 2, 2, 1), ("メラ系（ビアンカ メラ）", 3, 0, 0), ("ギラ系（ビアンカ ギラ）", 3, 1, 3)):
    base(1, [(ident, 40, (400, 400), (250, 250), (250, 50, 250, 200, 40), 600000, [], 0)]); warp(12, 1, 22, 58); fight(3); S = n.save_state(); out_ = {}
    for r in range(4):
        L = [i for i in range(10, 210) if RES(i, t) == r and "ダミー" not in M[i]][:4]
        for s in range(len(L)): out_.setdefault(r, []).extend([v for v in cast(0, down, [L[s]] * 3, 7 * s + 1)][:1 if t == 0 else 3])
    print(nm, out_, flush=True)
