"""ヒントのとおりに，本物のゲームのネズミを動かして解かせる： python3 games/qbillion/test_hint.py [面の番号 …]（状態は states.py が作る）
見る事：ヒントの手が本物でも押せる／下画面が数えた手数／クリアの記録"""
import json, os, pickle, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); os.chdir(R); sys.path.insert(0, "tools")
import gamelib
from nesrun import Nes
g = gamelib.game("qbillion"); pts = gamelib.points(g); n = Nes(game="qbillion"); b = lambda a: int(n.peek(a)[0]); K = ["up", "right", "down", "left"]; DD = [-10, 1, 10, -1]
def run(stage):
    node = subprocess.Popen(["node", "tools/harness.js", g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); node.stdout.readline(); dbg = [None]
    def ask(m): node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; dbg[0] = r["dbg"]
    def go(k, *pad):
        n.hold(*pad)
        for _ in range(k):
            n.run(1)
            if n.frames % 6 == 0: ask({"v": gamelib.read_all(n, pts)})
        n.pad = 0
    pos = lambda: (b(0xC200) - 16) // 16 * 10 + (b(0xC201) - 8) // 16
    n.load_state(pickle.load(open(".cache/qbillion/g%d.st" % (stage - 1), "rb"))); go(30); ask({"tap": [274, 157]})
    for _ in range(4000):
        if dbg[0]["sol"] or not dbg[0]["job"]: break
        go(6)
    if not dbg[0]["sol"]: node.kill(); return "答え なし（%s）" % dbg[0]["msg"]
    total = len(dbg[0]["sol"]["m"]); done = 0
    while dbg[0]["sol"] and done < total + 3:
        i, d = dbg[0]["sol"]["m"][0]; f = i - DD[d]; back = f - DD[d]; ok = 0 <= back < 90 and not (d & 1 and back // 10 != f // 10)
        for tgt in ([back] if ok else []) + [f]:
            for _ in range(60):
                p = pos()
                if p == tgt: break
                dy, dx = tgt // 10 - p // 10, tgt % 10 - p % 10; k = ("down" if dy > 0 else "up") if dy and tgt != f else ("right" if dx > 0 else "left") if dx else "down" if dy > 0 else "up"; go(8, k); go(10)
        if not ok: go(2, K[d]); go(12)
        before = dbg[0]["sess"]["n"]; go(8, "a"); go(34)
        if dbg[0]["sess"]["n"] != before + 1: node.kill(); return "手が ちがった %s %s" % ((i, d), pos())
        done += 1
    r = (total, dbg[0]["sess"], dbg[0]["best"]); node.kill(); return r
for s in [int(a) for a in sys.argv[1:]] or [1, 2, 3, 4, 5, 7, 8, 11, 12, 16, 30]: print("GAME", s, run(s))
