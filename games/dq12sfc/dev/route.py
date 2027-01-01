"""ロンダルキアへの洞くつの道すじを調べる（route.py の ROUTE のもと）： python3 games/dq12sfc/dev/route.py （10 分くらい）
1 マスずつ 4 方向へ実際に歩かせ，着いたマスを総当たりで広げて，次の階の階段までの最短を出す．落とし穴に落ちたマスは通らない"""
from states import *
import collections
JOB = [((0x9A, 4, 23), 0x9B, (68, 9)), ((0x9B, 68, 9), 0x9D, (42, 33)), ((0x9D, 42, 33), 0x9F, (26, 35)), ((0x9F, 26, 35), 0xA0, (14, 29)), ((0xA0, 14, 29), 0xA2, (16, 41)), ((0xA2, 16, 41), 0x92, (41, 56))]
DIR = {"left": (-1, 0), "right": (1, 0), "up": (0, -1), "down": (0, 1)}
def step(k):
    n.hold(k); n.run(10); n.pad = 0; n.run(10)
    for _ in range(3):
        if not (rd(0x58) | rd(0x5A)) & 8: break
        n.hold(k); n.run(4); n.pad = 0; n.run(8)
def find(start, m2, goal):
    load("ii_start"); goto(start[0], e=at(*start)); go("w:60 3*b:3:10"); wr(0xC87, 1)      # 1＝敵が出ない
    S = pos(); st = {S: n.save_state()}; par = {S: None}; q = collections.deque([S])
    while q:
        p = q.popleft(); s = st.pop(p)
        for k, (dx, dy) in DIR.items():
            n.load_state(s); step(k); r = pos()
            if rd(0x1074) | rd(0x1075) or r[0] == p[0] and r != p and r[1:] != (p[1] + dx, p[2] + dy): n.run(220); r = pos()
            if r == p: continue
            if r[0] != start[0]:
                if r[0] == m2 and abs(r[1] - goal[0]) + abs(r[2] - goal[1]) < 3:
                    o = [p]
                    while par[o[-1]]: o.append(par[o[-1]])
                    return [v[1:] for v in o[::-1]] + [(p[1] + dx, p[2] + dy)]
                continue
            if r not in par: par[r] = p; st[r] = n.save_state(); q.append(r)
def corners(o):
    out = [[o[0]]]
    for a, b in zip(o, o[1:]):
        if abs(a[0] - b[0]) + abs(a[1] - b[1]) > 1: out.append([b])      # くり返す所（画面の反対側へ）
        elif len(out[-1]) > 1 and (b[0] - a[0], b[1] - a[1]) == (a[0] - out[-1][-2][0] and (a[0] > out[-1][-2][0]) * 2 - 1, a[1] - out[-1][-2][1] and (a[1] > out[-1][-2][1]) * 2 - 1): out[-1][-1] = b
        else: out[-1].append(b)
    return out
if __name__ == "__main__":
    for s, m, g in JOB: o = find(s, m, g); print("0x%02X:" % s[0], corners(o) if o else None, flush=True)
