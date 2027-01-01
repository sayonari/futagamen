"""下画面が作るパスワード（theme/app.js の make）を，本物の画面に入れて通るかの試験： python3 games/rockmanx2/verify_password.py [回数]   先に states.py．node を使う"""
import json, os, pickle, random, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="rockmanx2"); pw = pickle.load(open(os.path.join(ROOT, ".cache", "rockmanx2", "pw.st"), "rb")); random.seed(3); D = []
for _ in range(int(sys.argv[1]) if len(sys.argv) > 1 else 40):
    wp = random.choice((random.randrange(256), 255)); rest = [s for s in range(1, 9)]; random.shuffle(rest); h = [random.choice((0, 0x80, rest[i])) for i in range(3)]
    D.append({"a": random.randrange(256), "h": random.randrange(256), "w": wp, "n": h, "f": random.randrange(5) if wp == 255 else 0})
fn = re.search(r"  function make\(D\) \{.*?\n  \}", open(os.path.join(HERE, "theme", "app.js")).read(), re.S).group(0); tab = n.peek(0x06B47E, 96 + 16 + 128).tobytes()
js = "var T=%s;function bits(v){var n=0;while(v){n+=v&1;v>>=1}return n}var LV={b:function(a){return T[a-0x06B47E]}};\n%s\nconsole.log(JSON.stringify(%s.map(make)))" % (json.dumps(list(tab)), fn, json.dumps(D))
P = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True).stdout); bad = 0; u8 = lambda a: int(n.peek(0x7E0000 + a)[0])
for d, p in zip(D, P):
    n.load_state(pw); n.run(1)
    for i, x in enumerate(p): n.poke(0x7E1E74 + i, x)
    n.run(10); n.hold("start"); n.run(4); n.pad = 0; n.run(200)
    wp = sum((u8(0x1FBB + i * 2) >> 6 & 1) << i for i in range(8)); h = [0x80 if u8(0x1FD6 + i) & 0x80 else u8(0x1FD6 + i) & 15 for i in range(3)]
    got = (u8(0x1FD0), u8(0x1FD3), wp, u8(0x1FAE) if wp == 255 else 0); ok = u8(0xD0) == 2 and got == (d["a"], d["h"], d["w"], d["f"]); gone = [i for i in range(3) if (h[i] == 0x80) != (d["n"][i] == 0x80)]
    if not ok or gone: bad += 1; print("ちがい", d, p, got, h)
print("パスワード", len(D), "通り，ちがい", bad)
