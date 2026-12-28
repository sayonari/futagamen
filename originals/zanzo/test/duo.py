"""本物の下画面のプログラムとつないで通す（題名の写しにさわって出撃，残像は指だけであやつる，自動射撃）：python3 test/duo.py [無敵] [難しさ 0-2] [en]
node の試験台（tools/harness.js）に値を渡し，出た書き込みをそのまま本体へ入れる．上のボタンは十字だけ"""
import subprocess, time, desk, gamelib
import finger as D
from zd import *
inv = int(sys.argv[1]) if len(sys.argv) > 1 else 0; diff = int(sys.argv[2]) if len(sys.argv) > 2 else 1; en = "en" in sys.argv; g = Game(inv, 0, diff); th = desk.theme_dir()
js = subprocess.Popen(["node", ROOT + "/tools/harness.js", th] + (["?lang=en"] if en else []), stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert js.stdout.readline().strip() == "ready"
def send(m):
    js.stdin.write(json.dumps(m) + "\n"); js.stdin.flush(); r = json.loads(js.stdout.readline()); assert not r["err"], r["err"]; gamelib.write_all(g.n, [w for w in r["w"] if not isinstance(w[0], str)]); return r
log = []; last = None; taps = dict(put=0, blast=0, move=0); miss = set(); autoed = False; t0 = time.time(); over = tail = 0; wait = 0
while g.f < 60000:
    s = g.rd("gstate"); g.step([k for k in g.bot(False) if k != "a"] if 2 <= s <= 5 else [])
    if g.f % 6: continue
    r = send({"v": desk.live(g)}); miss |= set(r.get("missing") or []); wait -= 1; s = g.rd("gstate")
    if s != last: log.append(dict(f=g.f, gs=s, stage=g.rd("stage") + 1, lives=g.rd("lives"), hits=g.rd("sb_deaths"))); print(log[-1], flush=True); last = s; over += s == 6; wait = 20
    if wait > 0: continue
    if s == 0:
        if g.rd("diff") != diff: send({"tap": [58 + diff * 84 + 30, 169]}); wait = 5
        else: send({"tap": [40, 110]}); wait = 20
    elif s == 6: send({"tap": [100, 195]}); wait = 20
    elif s in (2, 4):
        if not autoed: send({"tap": [20, 227]}); autoed = True; wait = 2; continue
        k = D.pick(g, wait)
        if k: send({"tap": k[1]}); taps[k[0]] += 1; wait = 3
    if s == 7:
        tail += 1
        if tail > 30: break
r = send({"v": desk.live(g), "store": True}); js.stdin.close()
out = dict(無敵=bool(inv), 難しさ=diff, 言葉="en" if en else "ja", 結末=g.rd("gstate") == 7, コマ=g.f, 被弾=g.rd("sb_deaths"), ゲームオーバー=over, 指=taps, 吸った弾=g.rd("sb_absorb") + 256 * g.rd("sb_absorb", 1), 起爆=g.rd("sb_blasts"), 処理落ち=g.rd("lag_count"), 記録=r["store"], 訳のない文=sorted(miss), 場面=log, 実時間=round(time.time() - t0))
print({k: v for k, v in out.items() if k != "場面"}); json.dump(out, open(OUT + "/duo_%d_%d%s.json" % (inv, diff, "_en" if en else ""), "w"), ensure_ascii=False, indent=1)
