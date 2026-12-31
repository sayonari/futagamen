"""スーパードンキーコング3の確認用の状態を作る： python3 games/dkc3/states.py [コース番号（16進．25〜4C） …]
  番号なし：世界の地図（1つめのコースの上）を .cache/dkc3/m7.st に．番号あり：入る瞬間に $7E00C0 を書きかえ，そのコースの頭を L<番号>.st に（下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "dkc3"); os.makedirs(C, exist_ok=True); n = Nes(game="dkc3"); M = os.path.join(C, "m7.st")
save = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def go(s):
    for q in s.split():
        k, f = q.split(":")
        if k == "w": n.run(int(f))
        else: n.hold(*k.split("+")); n.run(int(f)); n.pad = 0; n.run(2)
if len(sys.argv) == 1 or not os.path.exists(M):      # 名前を入れて始め，リンクリーの所を出て，ファンキーの所で船を借り，オランガタンガ湖へ
    n.run(200); go("w:700 start:5 w:200 b:5 w:200 b:5 w:200 b:5 w:60 start:5 w:200 w:300 b:5 w:200 b:5 w:200 b:5 w:200 b:5 w:300 b:5 w:300 w:300")
    save("m0"); n.load_state(pickle.load(open(os.path.join(C, "m0.st"), "rb"))); n.run(1)
    go("start:5 w:300 w:300 b:5 w:100 b:5 w:100 b:5 w:100 b:5 w:100 b:5 w:100 b:5 w:100 up:40 w:20 right:40 w:20 b:5 w:300"); save("m1")
    go("right:30 w:60 up:20 w:60 b:5 w:300 " + "b:5 w:100 " * 9 + "b:5 w:300")
    go("right:60 up:40 right:40 up:30 right:30 w:30 b:5 w:200 w:100 right:60 w:60 b:5 w:300 w:200 left:60 down:120 right:120 w:30 b:5 w:200 right:60 w:200 b:5 w:300 right:100 w:100")
    go("left:20 down:30 right:60 w:60 b:5 w:300 w:100 right:60 w:200 b:5 w:200 w:300 left:20 down:60 down:60 right:60 right:60 w:60 b:5 w:300 w:100 right:60 w:200 b:5 w:200 w:300"); save("m7")
    print("地図", "%X" % n.peek(0x7E05EB)[0], "%X" % n.peek(0x7E05ED)[0], "（1 1 なら成功）")
for a in sys.argv[1:]:
    n.load_state(pickle.load(open(M, "rb"))); n.run(1); n.press("b", 5, 29)
    for i in range(420):
        if i < 8: n.poke(0x7E00C0, int(a, 16)); n.poke(0x7E00C1, 0)
        n.run(1)
    save("L" + a.upper()); print(a, "番号 %02X" % n.peek(0x7E00C0)[0])
