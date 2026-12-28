"""紹介ページ用の静止画：上 1200x720（4:3 の絵を中央に，左右は黒）と 512x480，下 960x720．python3 test/stills.py  → out/shot_*.png"""
import desk, subprocess
from zd import *
import finger as D
from PIL import Image
import numpy as np
SC = [("1_dawn", 1, "0", 1480), ("2_cave", 2, "0", 1500), ("3_furnace", 3, "b", 560), ("4_tide", 4, "b", 520), ("5_null", 5, "b", 760)]
if len(sys.argv) < 2:
    for s in SC: subprocess.check_call([sys.executable, os.path.abspath(__file__), s[0]])
    sys.exit()
nm, st, base, at = next(s for s in SC if s[0] == sys.argv[1]); g = Game(1, st); t0 = None; v = []; wait = 0; prev = None; best = None
import gamelib
js = subprocess.Popen(["node", ROOT + "/tools/harness.js", desk.theme_dir()], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); js.stdout.readline()
def send(m): js.stdin.write(json.dumps(m) + "\n"); js.stdin.flush(); gamelib.write_all(g.n, [w for w in json.loads(js.stdout.readline())["w"] if not isinstance(w[0], str)])
while True:
    s = g.rd("gstate"); prev = g.n.frame.copy() if g.f else None; g.step([k for k in g.bot(False) if k != "a"] + ["a"] if 2 <= s <= 5 else None); s = g.rd("gstate")
    if t0 is None and s == (4 if base == "b" else 2): t0 = g.f
    if g.f % 2 == 0: v.append({"v": desk.live(g), "wait": 25}); send(v[-1]); wait -= 1; v = v[-14:]
    if g.f % 2 == 0 and s in (2, 4) and wait <= 0:
        k = D.pick(g, wait)
        if k and (k[0] != "blast" or t0 is None or g.f < t0 + at): send({"tap": k[1]}); wait = 6
    if t0 is not None and at <= g.f - t0 < at + 420:      # 残像が弾をためて，画面に物が多い瞬間をえらぶ
        q = g.rd("m_charge") * 3 + sum(1 for i in range(NB) if g.rd("b_t", i)) + 3 * sum(1 for i in range(NE) if g.rd("e_t", i) and not g.rd("e_xh", i)) + (12 if g.rd("m_on") and abs(g.rd("mx") - g.rd("px")) > 40 else 0) - (50 if g.rd("bl_t") or g.rd("p_dead") or g.rd("pal_fx") else 0)
        if best is None or q > best[0]: best = (q, prev, g.n.frame.copy(), [dict(x) for x in v])
    if t0 is not None and g.f - t0 >= at + 420: break
# 残像は 1 コマおきに描かれるので，写っている方のコマを使う
_, a, b, v = best; pink = lambda f: int(((f[..., 0] > 180) & (f[..., 2] > 180) & (f[..., 1] < 150)).sum()); a = Image.fromarray(a if pink(a) > pink(b) else b)
a.resize((512, 480), Image.NEAREST).save(OUT + "/shot_%s_512.png" % nm); W = Image.new("RGB", (1200, 720)); W.paste(a.resize((1024, 960), Image.NEAREST).resize((960, 720), Image.LANCZOS), (120, 0)); W.save(OUT + "/shot_%s_top.png" % nm)
r = desk.shot(OUT + "/shot_%s_desk.png" % nm, v, "store=%7B%22zanzo.used%22%3Atrue%2C%22zanzo.auto%22%3Atrue%7D"); print(nm, best[0], r and r["errors"])
