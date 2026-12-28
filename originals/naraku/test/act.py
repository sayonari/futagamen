"""1 演目を自動で遊ぶ：python3 test/act.py 番号(0-5) 出力.png [間隔] [何コマまで] [から]"""
from bot import *
act = int(sys.argv[1]); out = sys.argv[2]; iv = int(sys.argv[3]) if len(sys.argv) > 3 else 60; mx = int(sys.argv[4]) if len(sys.argv) > 4 else 9000; st = int(sys.argv[5]) if len(sys.argv) > 5 else 0
n = boot(); to_act(n, act); a = Actor(n); sh = []; f = 0; log = ""
while f < mx:
    m = rd(n, "io_mode")
    if m == 2 and not rd(n, "trans"): a.step()
    else: n.pad = 0
    n.run(2); f += 2
    if f >= st and (f // 2) % (iv // 2) == 0 and len(sh) < 40: sh.append(n.frame.copy())
    s = "m%d hp%d boss%d/%d" % (m, rd(n, "hp"), rd(n, "io_boss"), rd(n, "io_bhp"))
    if s != log: print(f, s, "heat", rd(n, "heat")); log = s
    if m not in (1, 2, 4): break
print("lag", rd(n, "io_lag"), "cue", rd(n, "io_cues")); sheet(sh, out, 5)
