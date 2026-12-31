"""向き番号 28 通りのブロックを1つずつ置かせて，4 マスの位置を測る（theme/app.js の SHAPE と見比べる）． python3 games/tetrisgb/verify_shapes.py
置いた所（$C201，$C202）から見た，行・列のずれを出す"""
import json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes
import numpy as np
n = Nes(game="tetrisgb"); b = lambda a: int(n.peek(a)[0]); n.run(1000)
for _ in range(3): n.press("start", 5, 60)
assert b(0xFFE1) == 0; st = n.save_state(); out = []
for i in range(28):
    n.load_state(st); n.run(2)
    for a, v in ((0xC201, 40), (0xC202, 63), (0xC203, i)): n.poke(a, v)
    for _ in range(400):
        n.hold("down"); n.run(1)
        if b(0xFF98) == 2: break
    y, x = b(0xC201), b(0xC202); n.pad = 0; n.run(3); f = n.peek(0xC800, 0x240).reshape(18, 32)[:, 2:12]; c = np.argwhere(f != 0x2F); r0, c0 = (y - 24) // 8, (x - 63) // 8 + 4
    out.append([[int(p[0]) - r0, int(p[1]) - c0] for p in c])
print(json.dumps(out))
p = os.path.join(R, "games", "tetrisgb", "theme", "app.js")
if os.path.exists(p):
    m = re.search(r"var SHAPE = (\[\[.*?\]\]\]);", open(p, encoding="utf-8").read(), re.S)
    if m: print("app.js の表と", "全部一致" if json.loads(m[1]) == out else "ちがう！")
