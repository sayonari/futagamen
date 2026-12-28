"""題名から結末まで通す：python3 test/full.py [無敵 1/0] [難しさ 0-2] [撮る間隔（コマ）]
結果は out/full_*.json，画面は .cache/zanzo/full/ に残る"""
import time
from zd import *
from PIL import Image
inv, diff, every = [int(x) for x in sys.argv[1:] + ["0", "1", "0"][len(sys.argv) - 1:]]
g = Game(inv, 0, diff); d = os.path.join(CACHE, "full"); os.makedirs(d, exist_ok=True); last = None; log = []; t0 = time.time(); lag0 = 0; tail = 0; black = 0
rep = []; over = 0
while g.f < 60000:
    g.step(); s = (g.rd("gstate"), g.rd("stage")); lag = g.rd("lag_count")
    if s != last:
        log.append(dict(f=g.f, gs=s[0], stage=s[1] + 1, lives=g.rd("lives"), deaths=g.rd("sb_deaths"), lag=(lag - lag0) & 255)); print(log[-1], flush=True); lag0 = lag; last = s; over += s[0] == 6; t = g.f
    if every and g.f % every == 0: Image.fromarray(g.n.frame).save("%s/f%05d_g%d_s%d.png" % (d, g.f, s[0], s[1] + 1))
    if s[0] == 7:
        tail += 1
        if tail > 150: break
out = dict(無敵=bool(inv), 難しさ=diff, 結末=g.rd("gstate") == 7, コマ=g.f, 被弾=g.rd("sb_deaths"), コンティニュー=g.rd("continues"), ゲームオーバー=over, 撃墜=g.rd("sb_kills") + 256 * g.rd("sb_kills", 1), 処理落ち=sum(x["lag"] for x in log), 場面=log, 実時間=round(time.time() - t0))
print({k: v for k, v in out.items() if k != "場面"}); json.dump(out, open(OUT + "/full_%d_%d.json" % (inv, diff), "w"), ensure_ascii=False, indent=1)
