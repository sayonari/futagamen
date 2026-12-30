"""通し試験：題名の画面で相手を予約（下画面のタッチだけ）→ その相手と試合 → TKO 勝ち・負け・判定の記録．roms/ の版ごとに走らせる．
  python3 games/punchout/test_play.py [ROM のファイル名]      値の列は .cache/punchout/seq_*.json に残す（shots.py が使う）"""
import json, os, subprocess, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib; from nesrun import Nes
g = gamelib.game("punchout"); pts = gamelib.points(g); rom = os.path.join(R, "roms", sys.argv[1]) if len(sys.argv) > 1 else None
n = Nes(rom=rom, game="punchout"); h = subprocess.Popen(["node", os.path.join(R, "tools", "harness.js"), g["theme_dist"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); h.stdout.readline(); seq = []; shots = {}; wrote = []


def send(m):
    h.stdin.write(json.dumps(m) + "\n"); h.stdin.flush(); r = json.loads(h.stdout.readline()); assert not r["err"], r["err"]
    for a, v in r["w"]: n.poke(a, v); wrote.append((n.frames, a, v))
    return r


def run(k, f=None):
    """k コマ進める．6 コマごとに値を下画面へ渡す"""
    for t in range(k):
        if f: f(t)
        n.run(1)
        if n.frames % 6 == 0: v = gamelib.decode(pts, lambda a, s: n.ram[a:a + s].tobytes()); seq.append({"v": v}); r = send({"v": v}); run.d = r["dbg"]
    n.pad = 0


def press(b, k): n.pad = 0; run(5, lambda t: n.hold(b)); run(k)
def keep(name, k=60): shots[name] = seq[-k:]; n.screenshot(os.path.join(R, ".cache", "punchout", "up_%s.png" % name), 1)
def title():
    while n.ram[4] != 1: press("start", 150)
    run(90)


def bout(win, limit=9000):
    def f(t):
        r = n.ram; n.pad = 0
        if r[0] != 1: (n.hold("start") if t % 60 < 5 and r[0x391] and r[0x398] else None); return
        if win:
            if r[0x391]: n.poke(0x391, 0x60); n.poke(0x323, 2)
            if r[0x398] > 2 and t % 900 > 880: n.poke(0x398, 1)
            if t % 30 < 6: n.hold("b")
        else:
            if 0 < r[0x391] < 0x60 and t % 500 > 400: n.poke(0x391, 1)
            if r[0x391] == 0 and t % 8 < 4: n.hold("a", "b")
    for i in range(limit // 60):
        run(60, lambda t: f(i * 60 + t))
        if run.d["result"]: return
    raise AssertionError("決着がつかない")


run(300); title(); S = n.save_state(); keep("title")
cards = [160, 226]; x = lambda i: 5 + i % 5 * 62.4 + 30; y = lambda i: 33 + i // 5 * 60 + 28
for i, win in ((1, True), (0, True), (6, False)):
    n.load_state(S); run(12); wrote.clear(); send({"tap": [160, 226]}); send({"tap": [x(i), y(i)]}); send({"tap": [206, 192]}); assert run.d is not None; run(30); keep("want%d" % i)
    press("start", 330); assert n.ram[1] == i and n.ram[6] == 1, ("相手", n.ram[1]); assert send({"v": seq[-1]["v"]})["dbg"]["want"] == -1; n0 = len(wrote); keep("vs%d" % i)
    press("start", 60)
    while n.ram[0x300] != 1: run(30, lambda t: n.hold("start") if t < 5 else setattr(n, "pad", 0))
    for j in range(200):      # 途中の場面も1つ残す
        run(10, lambda t: n.hold("b") if (j * 10 + t) % 30 < 6 else setattr(n, "pad", 0))
        if run.d["dmg"] and n.ram[0] == 1: keep("fight%d" % i); break
        if win and n.ram[0x391]: n.poke(0x391, 0x60); n.poke(0x323, 2)
    bout(win); d = run.d; keep("end%d" % i); assert len(wrote) == n0, "試合中に書き込みをした"
    print("相手 %d：%s %s %d 秒　ダウン %s／%s　下画面の書き込み %d 回（$0001 だけ：%s）" % (i, "勝ち" if d["result"]["win"] else "負け", d["result"]["how"], d["result"]["t"], d["f"]["od"], d["f"]["md"], len(wrote), {a for _, a, _ in wrote} == {1}))
    assert d["result"]["win"] == win
json.dump(shots, open(os.path.join(R, ".cache", "punchout", "seq.json"), "w")); 
for opp, won in ((1, 1), (2, 0)):      # 判定：3ラウンドを倒れずに終える（得点だけ 9000 点を書く）．相手1は判定勝ち，王者戦（相手2）は判定では勝てなかった
    n.load_state(S); run(12); send({"tap": [160, 226]}); send({"tap": [x(opp), y(opp)]}); send({"tap": [206, 192]}); press("start", 330); assert not run.d["result"]
    def f(t):
        n.pad = 0; r = n.ram
        if r[0] == 1: n.poke(0x391, 0x60); n.poke(0x398, 0x60); n.poke(0x3EA, 9)
        elif t < 5: n.hold("start")
    for i in range(140):
        run(120, f)
        if run.d["result"]: break
    d = run.d; print("判定", opp, d["save"]["log"][0]); assert d["save"]["log"][0][:3] == [opp, won, "判定"]
print("記録", json.dumps(d["save"], ensure_ascii=False)); print("合格")
