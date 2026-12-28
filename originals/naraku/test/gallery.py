"""見てもらう画像を out/ に：python3 test/gallery.py 演目(0-5)．自動で遊び，にぎやかな瞬間を選ぶ（場面 2 枚・大一番 2 枚）．6 演目そろったら all.png も作る"""
from duo import *
from PIL import Image
k = int(sys.argv[1]); n = boot(); c = Crew(n, 30 + k); to_act(n, k); a = Actor(n, 3 + k); f = 0; best = {}; last = 0
def busy():
    r = n.ram; A = SYM; e = sum(1 for i in range(6) if r[A["e_t"] + i] and 20 < r[A["e_x"] + i] < 236 and r[A["e_st"] + i] < 4); s = sum(1 for i in range(8) if r[A["s_t"] + i]); h = {1: 2, 4: 3}.get(int(r[A["hst"]]), 0); lf = sum(1 for i in range(3) if r[A["lf_h"] + i] > 24)
    return e * 2 + min(s, 3) + h + lf + int(r[A["io_lv"]]) * .7 + (2 if r[A["sh_t"]] else 0) + (2 if 40 < r[A["hx"]] < 216 else 0) - (9 if r[A["flash"]] or any(r[A["palbuf"] + i] != r[A["palsrc"] + i] for i in (6, 7, 10, 11, 14, 15)) or r[A["dark"]] or r[A["hst"]] in (5, 6) else 0)
while f < 24000 and rd(n, "io_mode") != 3:
    m = rd(n, "io_mode")
    if m == 2 and not rd(n, "trans"): a.step()
    else: n.pad = 0; m == 4 and (f // 3) % 40 == 0 and n.hold("a")
    n.run(3); f += 3; v = c.step()
    if rd(n, "b1nt") and not rd(n, "flash"): best["face"] = (0, n.frame.copy(), None)
    if m != 2 or rd(n, "trans"): continue
    key = ("敵A" if rd(n, "bs_open") else "敵B") if rd(n, "bs_on") and not rd(n, "bs_die") else None if rd(n, "bs_on") else "表" if not rd(n, "side") else "裏"
    if key:
        raw = busy(); q = min(raw, last + 12) + (3 if key == "敵B" and rd(n, "bs_fr") == 1 else 0)
        clean, last = raw > 0 and last > 0, raw
        if clean and (key not in best or q > best[key][0]): best[key] = (q, n.frame.copy(), dict(v))
import pickle; pickle.dump(best, open(CACHE + "/gal%d.pkl" % k, "wb"))
for i, key in enumerate(("表", "裏")): key in best and Image.fromarray(best[key][1]).resize((768, 720), 0).save(R + "/out/act%d_%s.png" % (k + 1, "ab"[i]))
for i, key in enumerate(("敵A", "敵B")): key in best and Image.fromarray(best[key][1]).resize((768, 720), 0).save(R + "/out/boss%d_%s.png" % (k + 1, "ab"[i]))
if "face" in best: Image.fromarray(best["face"][1]).resize((768, 720), 0).save(R + "/out/mie%d.png" % (k + 1))
print(k + 1, {q: round(b[0], 1) for q, b in best.items()}, "mode", rd(n, "io_mode"), "lag", rd(n, "io_lag"))
ps = [CACHE + "/gal%d.pkl" % i for i in range(6)]
if all(map(os.path.exists, ps)):
    G = [pickle.load(open(p, "rb")) for p in ps]; rows = [[g.get(q, g["face"])[1] for g in G] for q in ("表", "裏", "敵B", "敵A")]
    Image.fromarray(np.vstack([np.hstack(r) for r in rows])).save(R + "/out/all.png")
