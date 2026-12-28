"""解析用：開始状態 play を作り，セレクトで味を順に送って，下の表示欄と RAM の差を見る"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes_at(); n.run(200); n.press("start", 5, 150); save(n, "play")
strips = []; prev = n.ram
for i in range(16):
    strips.append(n.frame[196:224].copy())
    n.press("select", 4, 20); r = n.ram
    print(i, diff(prev, r)[:24]); prev = r
a = np.concatenate(strips, 0); Image.fromarray(a).resize((512, a.shape[0]*2), Image.NEAREST).save(os.path.join(C, "flavors.png"))
