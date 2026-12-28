"""かくれたアイテムと出口の置かれ方を調べる：タイトルでの待ち時間を変えて 1-1 を何度も始め，拡張 RAM の盤面（$6314＋行×32＋列）の
下位ビットが付いたマスと，そのときの RAM（$0000〜$07FF）を集める．結果は .cache/bomberman2/place.pkl"""
import sys, os, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
n = nes(); n.run(200); st0 = n.save_state(); out = []
for k in range(int(sys.argv[1]) if len(sys.argv) > 1 else 12):
    n.load_state(st0)
    n.run(k * 7); n.press("start", 5, 60 + k * 3); n.press("start", 5, 120 + k); n.press("start", 5, 120)
    n.run(1500)
    w = n.wram
    sp = {divmod(i - 0x314, 32): int(w[i]) for i in range(0x314, 0x474) if w[i] not in (0, 0x40, 0x20)}
    out.append((sp, n.ram, w)); print(k, sp)
pickle.dump(out, open(os.path.join(C, "place.pkl"), "wb"))
