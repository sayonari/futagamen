"""調査用：チャレンジングステージの命中数（$C4）と結果表示を見る．1 回目はそのまま，2 回目は結果の判定の直前に $C4 を 40 に書き換えて PERFECT になるかを見る．
  .cache/venv/bin/python games/galaga/probe_perfect.py   （先に probe_stage.py で challenge_start.st を作る）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = Nes(game=GID); load(nes, "challenge_start"); S = nes.save_state(); fr = []
def run(poke_at=None):
    nes.load_state(S); nes.run(1); prev = nes.ram; mx = 0; dec = None; shots = []
    for f in range(4000):
        pad = (("a",) if (f + 5442) % 6 < 3 else ()) + (("left",) if (f + 5442) % 200 < 80 else ("right",) if 100 <= (f + 5442) % 200 < 180 else ())
        if poke_at and f == poke_at: nes.poke(0xC4, 40)
        nes.hold(*pad); nes.run(1); r = nes.ram
        if r[0xC4] > mx: mx = int(r[0xC4]); last_inc = f
        if dec is None and r[0xC4] < prev[0xC4]: dec = f; print("  $C4 が減り始めた f=%d（最大 %d，最後に増えた f=%d），$C6=%d，$494=%d" % (f, mx, last_inc, r[0xC6], r[0x494]))
        if dec is not None and f in (dec - 2, dec + 60, dec + 200): shots.append(nes.frame.copy())
        if r[0x483] != prev[0x483]: break
        prev = r
    return mx, dec, last_inc, shots
mx, dec, li, s1 = run(); print("そのまま: 命中 %d" % mx)
mx2, dec2, li2, s2 = run(dec - 200); print("書き換え: $C4 最大 %d" % mx2)
montage(s1 + s2, "ga_perfect.png", 3)
