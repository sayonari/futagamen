"""職業の選択わく（スプライト 1〜8．OAM の写し $0204〜$0223）の X 位置を，B＋右で 1 つずつ動かして読む．
下画面は $E4（選んでいる職業）を書くとき，このわくの X も同じ値に書きかえる（ゲームは選択が変わったときにしか描き直さないため）．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes(); load("play"); tab = {}
for k in range(12):
    r = n.ram; tab[int(r[0xE4])] = [int(r[a]) for a in (0x207, 0x20B, 0x20F, 0x213, 0x217, 0x21B, 0x21F, 0x223)]
    n.hold("b", "right"); n.run(6); n.pad = 0; n.run(14)
for k in sorted(tab): print(k, tab[k])
# 0 へ戻ったとき（B＋左）の位置
for k in range(12):
    n.hold("b", "left"); n.run(6); n.pad = 0; n.run(14)
    r = n.ram
    if r[0xE4] == 0: print("戻った 0:", [int(r[a]) for a in (0x207, 0x20B, 0x20F, 0x213, 0x217, 0x21B, 0x21F, 0x223)]); break
