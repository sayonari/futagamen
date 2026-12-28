"""面（SIDE）の番号の番地さがし：プレイ中に候補を 1 つずつ書きかえ，残りタイム（$4B/$4C）を 3 にして時間切れ → 面のやり直しを起こし，
左上の「SIDE 001」の表示が変わるかを見る．（「PLAYER 1」の画面で書きかえる方法では見つからなかった）"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes(); load("play"); st = n.save_state(); r0 = n.ram
n.poke(0x4B, 3); n.poke(0x4C, 0); n.run(460); base = n.frame.copy()
lo, hi = int(sys.argv[1], 16), int(sys.argv[2], 16)
for a in range(lo, hi):
    if (r0[a] > 8 and len(sys.argv) < 4) or a in (0x4B, 0x4C): continue
    n.load_state(st); n.poke(a, (int(r0[a]) + 1) & 255); n.poke(0x4B, 3); n.poke(0x4C, 0); n.run(460)
    d = (n.frame != base).any(axis=2)
    if d[8:20, 0:72].sum() > 3:
        print(hex(a), int(r0[a]), int(d.sum()), flush=True); n.screenshot(C + "/side_%03X.png" % a, 1)
print("done", flush=True)
