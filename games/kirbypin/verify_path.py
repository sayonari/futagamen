"""道すじの計算を本物と比べる： python3 games/kirbypin/verify_path.py [状態…]（.cache/kirbypin/ の .st）
本物のゲームと下画面（node）をつなぎ，6 コマごとに計算した道すじの，10・20・40 コマ先の場所を，そのあとの本物の場所と比べる"""
import base64, json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); os.chdir(R); sys.path.insert(0, "tools")
import gamelib
from nesrun import Nes
g = gamelib.game("kirbypin"); pts = gamelib.points(g); node = subprocess.Popen(["node", "tools/harness.js", g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"; n = Nes(game="kirbypin"); b = lambda a: int(n.peek(a)[0]); D = {10: [], 20: [], 40: []}; F = []
MEM = ((0x01000000, 0x2000), (0xFF40, 12), (0x03000000, 160), (0xC600, 0x800), (0xC47A, 4))
def ask(m):
    node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; return r["dbg"]
for st in sys.argv[1:] or ["tbl_w", "tbl_k", "tbl_p", "k_2", "w_2", "p_2", "r1_2"]:
    n.load_state(pickle.load(open(".cache/kirbypin/%s.st" % st, "rb"))); n.run(1); random.seed(1); pos = {}; pre = []; k = 0; fc = None
    for t in range(3600):
        if t % 7 == 0: n.hold(*random.choice([("a",), ("left",), (), (), ()]))
        if b(0xFF8D) > 128 and b(0xFFCD) in (2, 4, 6) and b(0xFF91) < 128:
            for a, v in ((0xC480, 0x80), (0xC481, 0xFB), (0xC47E, random.randrange(256)), (0xC47F, random.choice([0, 255]))): n.poke(a, v)
            k += 1
        n.run(1); pos[t] = ((b(0xC47A) | b(0xC47B) << 8) / 256, (b(0xC47C) | b(0xC47D) << 8) / 256, b(0xFFCD), k)
        if t % 6 == 0:
            m = {"v": gamelib.read_all(n, pts)}
            if t % 30 == 0: m["mem"] = {str(a): base64.b64encode(bytes(n.peek(a, c))).decode() for a, c in MEM}
            d = ask(m)
            if d["path"]: pre.append((t, d["path"], k, pos[t][2]))
    for t, p, k, room in pre:
        for h in D:
            q = pos.get(t + h)
            if q and q[2] == room and q[3] == k and h < len(p["pts"]) - 1: D[h].append(max(abs(q[0] - p["pts"][h][0]), abs(q[1] - p["pts"][h][1])))
for h, v in D.items(): v.sort(); print("%2d コマ先：%d 回，ずれ 2 点以内 %.0f%%，8 点以内 %.0f%%，まんなかの値 %.1f 点" % (h, len(v), 100 * sum(x <= 2 for x in v) / len(v), 100 * sum(x <= 8 for x in v) / len(v), v[len(v) // 2]))
node.kill()
