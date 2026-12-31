"""スーパードンキーコングの確認用の状態を作る： python3 games/dkc/states.py [コース番号（16進） …]
  番号なし：世界の地図（バナナジャングルの上）を .cache/dkc/map.st に．番号あり：入る瞬間に $7E003E を書きかえ，そのコースの頭を L<番号>.st に（下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "dkc"); os.makedirs(C, exist_ok=True); n = Nes(game="dkc"); M = os.path.join(C, "map.st")
if len(sys.argv) == 1 or not os.path.exists(M):
    n.run(600)
    for b, w in (("start", 200), ("start", 200), ("start", 200), ("b", 200), ("b", 300), ("b", 300), ("b", 600)): n.press(b, 5, w)
    pickle.dump(n.save_state(), open(M, "wb"))
for a in sys.argv[1:]:
    n.load_state(pickle.load(open(M, "rb"))); n.run(1); n.press("b", 5, 0); hit = 0
    for _ in range(400):
        if n.peek(0x7E003E)[0] == 0x16 and hit < 3: n.poke(0x7E003E, int(a, 16)); hit += 1
        n.run(1)
    pickle.dump(n.save_state(), open(os.path.join(C, "L%s.st" % a.upper()), "wb")); print(a, "番号 %02X" % n.peek(0x7E003E)[0])
