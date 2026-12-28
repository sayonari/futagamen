"""調査用：撃った回数（$07C6）を表の 1 つ手前に書いてからベルを 1 発撃ち，ベルの見た目の色を撮る．
  .cache/venv/bin/python games/twinbee/probe_color.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = Nes(game=GID); load(nes, "bell"); S = nes.save_state(); slot = 0; tiles = []
for idx in (1, 4, 9, 14, 19, 30, 31):
    nes.load_state(S); nes.run(1); nes.poke(0x7C6, idx - 1); c0 = idx - 1; hit = None
    for f in range(300):
        r = nes.ram
        if r[0x7C6] != c0: hit = f; break
        g = f + 372; pad = (("b",) if g % 6 < 3 else ()) + (("left",) if g % 160 < 50 else ("right",) if 80 <= g % 160 < 130 else ())      # ベルを見つけたときと同じ操作の続き
        nes.hold(*pad); nes.run(1)
    nes.pad = 0; nes.run(12); r = nes.ram; x, y = int(r[0x403 + slot]), int(r[0x405 + slot])
    c = nes.frame[max(0, y - 12):y + 20, max(0, x - 12):x + 20]; t = np.zeros((32, 32, 3), np.uint8); tiles.append(nes.frame[:, :].copy())
    px_ = nes.frame[y:y + 16, x:x + 16].reshape(-1, 3); cols = {}
    for p in map(tuple, px_): cols[p] = cols.get(p, 0) + 1
    print("回数 %d → %d（%s コマ目に当たった）：種類 $0506=%02X 状態 $040A=%02X  多い色 %s" % (idx - 1, r[0x7C6], hit, r[0x506 + slot], r[0x40A + slot], sorted(cols.items(), key=lambda kv: -kv[1])[:4]))
Image.fromarray(np.concatenate([t[:160] for t in tiles], 1)).save(os.path.join(C, "bell_colors.png"))
