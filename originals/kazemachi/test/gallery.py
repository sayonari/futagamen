"""見てもらう画像を out/ に：python3 test/gallery.py 面番号 …（面を選ぶ所だけ番地を書きかえる）"""
from bot import *
st = int(sys.argv[1]); b = Bot(1, 40 + st); n = b.n; b.begin(st); best = None; bs = None; pk = 0
for i in range(3600):
    v = b.step(); r = n.ram
    if v["mode"] in (3, 4): break
    if v["mode"] != 2 or r[SYM["fade"]] or r[SYM["flash"]]: continue
    cnt = sum(1 for k in range(14) if r[A["e_t"] + k] and 30 < r[A["e_y"] + k] < 170)
    if not v["boss"]:
        q = cnt + min(10, v["chain"]) * 1.2 + (3 if r[SYM["big"]] else 0) + (2 if r[SYM["strk"]] else 0)
        if best is None or q > best[0]: best = (q, n.frame.copy(), v)
    else:
        q = cnt + 6 * v["bopen"] + (3 if r[SYM["big"]] else 0) + 2 * sum(1 for k in range(8) if r[A["b_t"] + k]) 
        if bs is None or q > bs[0]: bs = (q, n.frame.copy(), v)
Image.fromarray(best[1]).resize((768, 720), 0).save(R + "/out/stage%d.png" % st); json.dump(best[2], open(R + "/build/stage%d.json" % st, "w"), default=int)
if bs: Image.fromarray(bs[1]).resize((768, 720), 0).save(R + "/out/boss%d.png" % (st // 2))
print(st, "ok", v["mode"], v["lag"])
