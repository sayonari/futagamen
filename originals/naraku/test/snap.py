"""自動で遊びながら，条件に合う瞬間を 3 倍で残す：python3 test/snap.py 演目 "コマ,コマ,…" 出力"""
from bot import *
act = int(sys.argv[1]); ts = sorted(int(x) for x in sys.argv[2].split(",")); n = boot(); to_act(n, act); a = Actor(n); f = 0; sh = []
while ts:
    if rd(n, "io_mode") == 2 and not rd(n, "trans"): a.step()
    else: n.pad = 0
    n.run(2); f += 2
    if f >= ts[0]: sh.append(n.frame.copy()); ts.pop(0)
sheet(sh, sys.argv[3], min(2, len(sh)), 3)
