"""下画面の「モンスターの道の予想」と「ねらう所」を，本物のゲームのその後の動きと比べる．  python3 games/pacman/verify_route.py
道：なわばりへ帰る間は ねらう所が動かないので，12マス先までの道と，実際に通ったマスの列が同じかを見る．追ってくる間は，次の1つめの曲がり角までで比べる
ねらう所：ゲームが道を決めるときに使う作業用の番地 $CD・$CE は4匹で使い回すので，道の一致で確かめる"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import play as P
r, n = P.r, P.n; r.run(400); r.press("start"); r.run(230); res = {}; m = P.m
for t in range(80 if P.US else 260):
    P.play(12)
    if m(0x3F) != 4 or m(0x48): r.run(120); continue
    st = n.save_state(); r.feed(); d = r.dbg()["route"]; ch, fr = m(0x87) & 15, m(0x88); jobs = [i for i in range(4) if d[i] and len(d[i]) > 2 and m(0xB8 + 2 * i) == 4 and not fr >> i & 1]
    real = {i: [] for i in jobs}
    for k in range(200):
        n.pad = 0; n.run(1)
        if (m(0x87) & 15) != ch or m(0x88) or m(0x3F) != 4: break
        for i in jobs:
            x, y = m(0x1E + 4 * i), m(0x20 + 4 * i)
            if not (x | y) & 7 and (not real[i] or real[i][-1] != [x, y]): real[i].append([x, y])
    for i in jobs:
        want = [p for p in d[i][1:] if p and not (p[0] | p[1]) & 7]; got = real[i]
        if got and d[i][0] == got[0]: got = got[1:]
        w = 11 if not ch >> i & 1 else 2; k = min(len(want), len(got), w)
        if k < 2: continue
        same = 0
        while same < k and want[same] == got[same]: same += 1
        a = res.setdefault(("帰る" if not ch >> i & 1 else "追う", i), [0, 0, 0]); a[0] += 1; a[1] += same == k; a[2] += same
        if same < k and a[0] - a[1] < 3: print("ちがい", i, bin(ch), want[:k], got[:k])
    n.load_state(st); r.again = True
    if t % 60 == 59: n.poke(0x67, 5)
for k, v in sorted(res.items()): print(k, "調べた %d 本　ぴったり %d 本　合ったマスの平均 %.1f" % (v[0], v[1], v[2] / v[0]))
r.close()
