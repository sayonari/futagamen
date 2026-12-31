"""「まっすぐ のばすと」の見通しを，本物で確かめる： python3 games/qix/verify_cut.py [回数=60]
下画面（node）が出した向きと ％ のとおりに線を引き，ゲームの ％ がどれだけ増えたかと比べる．クイックスに当たった回は数えない"""
import base64, json, os, pickle, random, subprocess, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); os.chdir(R); sys.path.insert(0, "tools")
import gamelib
from nesrun import Nes
g = gamelib.game("qix"); pts = gamelib.points(g); node = subprocess.Popen(["node", "tools/harness.js", g["theme_dist"], "", "1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert node.stdout.readline().strip() == "ready"; n = Nes(game="qix"); b = lambda a: int(n.peek(a)[0]); random.seed(4)
def ask():
    d = None
    for _ in range(5):
        m = {"v": gamelib.read_all(n, pts), "mem": {str(0x01000000): base64.b64encode(bytes(n.peek(0x01000000, 0x1C00))).decode()}}; node.stdin.write(json.dumps(m) + "\n"); node.stdin.flush(); r = json.loads(node.stdout.readline()); assert not r["err"], r["err"]; d = r["dbg"]
    return d
D = []; side = 0; ln = 0
for k in range(int(sys.argv[1]) if len(sys.argv) > 1 else 60):
    n.load_state(pickle.load(open(".cache/qix/%s.st" % random.choice(["s1", "s1", "cl0"]), "rb"))); n.run(1 + random.randrange(900)); n.hold(random.choice(["left", "right"])); n.run(random.randrange(20, 160)); n.pad = 0; n.run(2); p0, l0 = b(0xC640), b(0xC642); d = ask()
    if not d["P"]: continue
    p = random.choice(d["P"]); n.hold(["up", "right", "down", "left"][p["d"]], "a"); n.run(int(p["len"] * 3.4) + 30); n.pad = 0; n.run(60); got = b(0xC640) - p0
    if b(0xC642) < l0 or got <= 0: ln += 1; continue
    ok = abs(got - p["pct"]) <= 1.6; D.append(ok); side += not ok
    if not ok: print("ちがう", p, "本物", got)
print("引けた回", len(D), "一致（差 1.6 以内）", sum(D), "ちがい", side, "失敗して数えない回", ln); node.kill()
