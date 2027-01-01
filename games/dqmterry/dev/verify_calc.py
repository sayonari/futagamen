"""theme/game.js の 配合（child, plus）と 仲間になる割合（join）を，ゲームの処理そのもの（16:45A3，54:55BB）を呼んだ答えと比べる
PATH=/usr/bin:$PATH nice -n 15 python3 games/dqmterry/dev/verify_calc.py（先に tools/build.py dqmterry と dev/states.py）"""
import json, os, pickle, random, subprocess, sys
H = os.path.dirname(os.path.realpath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path[:0] = [os.path.join(R, "tools"), os.path.join(R, "games", "dq12gb", "dev")]
import glob, gbt
C = os.path.join(R, ".cache", "dqmterry"); data = glob.glob(os.path.join(R, "dist", "themes", "*", "assets", "data.js")); data = [d for d in data if "dqmterry" in d.lower()][0]
def js(expr, arg):
    s = "global.window={};const f=require('fs');eval(f.readFileSync(%s,'utf8'));eval(f.readFileSync(%s,'utf8'));const G=window.GAME,a=JSON.parse(f.readFileSync(0,'utf8'));console.log(JSON.stringify(a.map(%s)))" % (json.dumps(data), json.dumps(os.path.join(H, "..", "theme", "game.js")), expr)
    return json.loads(subprocess.run(["node", "-e", s], input=json.dumps(arg), capture_output=True, text=True, check=True).stdout)
t = gbt.T("dqmterry"); ld = lambda k: t.load(pickle.load(open(os.path.join(C, k + ".st"), "rb")))
ld("t_g1"); random.seed(11); Q, A = [], []
for _ in range(3000):
    q = [random.randrange(215), random.randrange(215), random.choice((0, 1, 3, 5, 9, 20)), random.choice((0, 2, 4, 6, 12)), random.randrange(10, 70), random.randrange(10, 70)]; Q.append(q)
    for s in (0, 1): b = 0xCAC1 + 149 * s; t.wr(b + 9, q[s]); t.wr(b + 0x62, q[2 + s]); t.wr(b + 0x4B, q[4 + s])
    for a, v in ((0xDA75, 0), (0xDA76, 1), (0xDA6F, q[0]), (0xDA70, q[1]), (0xC86C, 0)): t.wr(a, v)
    t.call(0x1645A3); A.append([int(t.rd(0xDA71)[0]), int(t.rd(0xDA77)[0])])
B = js("q=>{const c=G.child(q[0],q[1],G.plus({lv:q[4],plus:q[2]},{lv:q[5],plus:q[3]}));return [c.id,c.plus]}", Q); bad = [(q, a, b) for q, a, b in zip(Q, A, B) if a != b]; print("配合：一致", 3000 - len(bad), "/ 3000", bad[:4])
ld("t_b8"); N = 1000; Q = [[c, p, o] for c in range(8) for p in (10, 20, 40, 110, 410) for o in (0, 1)]; E = js("q=>G.join(q[0],q[1],!!q[2])", Q); D = []
for (c, p, o), e in zip(Q, E):
    k = 0; t.wr(0xDC3D, 5); t.wr(0xCA94, 4 if o else 0)
    for i in range(N):
        for a, v in ((0xDD61, 1), (0xDB86, c), (0xDB83, p & 255), (0xDB84, p >> 8), (0xC899, random.randrange(256)), (0xC89A, random.randrange(256))): t.wr(a, v)
        t.call(0x5455BB); k += t.regs()["af"] >> 4 & 1
    D.append((abs(k / N - e), c, p, o, k / N, round(e, 3)))
print("割合：", len(D), "条件 ×", N, "回．ちがいの最大", max(D), " 平均", round(sum(d[0] for d in D) / len(D), 4))
