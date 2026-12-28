"""迷路の作り方（PRG $C668〜 を読んで写したもの）．階数だけから $0100〜$017F と同じ 128 バイトを作る．
theme/app.js の mazeGen() と同じ内容．verify.py が全60階で実際の RAM と突き合わせる．"""

def gen(floor):
    s54 = (floor * 3 + 3) & 255; s53 = (s54 + 2) & 255
    m = [0] * 128

    def rng():
        nonlocal s53, s54
        s53 = (s53 * 5 + 1) & 255
        carry = s54 >> 7; s54 = (s54 << 1) & 255
        if carry == ((s54 >> 5) & 1): s54 = (s54 + 1) & 255
        return s54 ^ s53

    DIRS = [(0x11, 0x14, -16), (0x14, 0x11, 16), (0x18, 0x12, -1), (0x12, 0x18, 1)]
    start = 0x10
    while start != 0x70:
        for i in range(128): m[i] &= 0x0F
        cur = start
        if m[cur] == 0:
            while True:
                if cur & 15 == 15: break
                if all(m[(cur + d) & 127] & 0xF0 for d in (-16, 16, -1, 1)): break
                while True:
                    a, b, d = DIRS[rng() & 3]
                    nx = (cur + d) & 127
                    if not m[nx] & 0xF0: break
                old = m[nx]; m[nx] |= b; m[cur] |= a; cur = nx
                if old or cur & 15 == 15 or cur >= 0x70 or cur < 0x10: break
        start += 1
    if floor == 60:
        m = [0x0A] * 128; x = 0x0E
        for _ in range(7):
            m[x] = 8; m[x + 1] = 2; x += 0x10
    m[0x6F] |= 2   # 画面を描く処理（$C8BA）が必ず立てる
    return [v & 15 for v in m]
