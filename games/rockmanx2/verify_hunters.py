"""下画面の「ここを クリアすると ハンターは どこへ」（theme/app.js の after）が，ゲームの動きと同じかの試験： python3 games/rockmanx2/verify_hunters.py [回数]   先に states.py．node を使う
  でたらめな進み具合を本体のメモリに書き，本物のステージ選びを開かせて，3 人の居場所を比べる"""
import json, os, pickle, random, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="rockmanx2"); st1 = pickle.load(open(os.path.join(ROOT, ".cache", "rockmanx2", "st1.st"), "rb")); random.seed(2); PRIZE = [3, 6, 2, 8, 7, 1, 5, 4]; cases = []
def w(a, *v):
    for i, x in enumerate(v): n.poke(0x7E0000 + a + i, x)
for _ in range(int(sys.argv[1]) if len(sys.argv) > 1 else 60):
    k = random.choice((1, 1, 2, 3, 4, 5, 6)); own = random.sample(range(1, 9), k); rest = [s for s in range(1, 9) if s not in own]; st = random.choice(rest)
    if k < 2: h = [0, 0, 0]
    else:
        pl = random.sample(rest, min(3, len(rest))) + [0, 0]; h = [random.choice((pl[i], pl[i], pl[i], 0x80, 0 if k > 2 else pl[i])) for i in range(3)]
    n.load_state(st1); n.run(1); w(0x1FD2, 0x40); w(0x1FD6, *h)
    for s in range(1, 9): w(0x1FB9 + PRIZE[s - 1] * 2, 0x5C if s in own or s == st else 0)
    w(0xD1, 0, 0, 0); w(0x1E58, 0, 0, 0, 0); n.run(900); cases.append({"own": own, "h": h, "st": st, "real": [int(x) & 0x8F for x in n.peek(0x7E1FD6, 3)]})
src = open(os.path.join(HERE, "theme", "app.js")).read(); fn = re.search(r"  function after\(st\) \{.*?\n  \}", src, re.S).group(0)
js = "var C=%s,c,bad=0;function hun(i){return c.h[i]}function beaten(s){return c.own.indexOf(s)>=0}function count(){return c.own.length}\n%s\nfor(c of C){var r=after(c.st);if(JSON.stringify(r)!==JSON.stringify(c.real)){bad++;console.log('ちがい',JSON.stringify(c),JSON.stringify(r))}}console.log('ハンターの行き先',C.length,'通り，ちがい',bad)" % (json.dumps(cases), fn)
print(subprocess.run(["node", "-e", js], capture_output=True, text=True).stdout)
