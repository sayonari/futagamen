"""スーパードンキーコング2の確認用の状態を作る： python3 games/dkc2/states.py [コース番号（16進） …]
  番号なし：世界の地図（パイレーツ パニックの上）を .cache/dkc2/map.st に．番号あり：入る瞬間に $7E00D3 を書きかえ，そのコースの頭を L<番号>.st に（下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "dkc2"); os.makedirs(C, exist_ok=True); n = Nes(game="dkc2"); M = os.path.join(C, "map.st")
if len(sys.argv) == 1 or not os.path.exists(M):
    n.run(900)
    for b, w in (("start", 200), ("start", 200), ("b", 200), ("b", 300)): n.press(b, 5, w)
    pickle.dump(n.save_state(), open(M, "wb"))
for a in sys.argv[1:]:
    n.load_state(pickle.load(open(M, "rb"))); n.run(1); n.press("b", 5, 0)
    for i in range(500):
        if i < 14: n.poke(0x7E00D3, int(a, 16))
        n.run(1)
    pickle.dump(n.save_state(), open(os.path.join(C, "L%s.st" % a.upper().zfill(2)), "wb")); print(a, "番号 %02X" % n.peek(0x7E00D3)[0])
