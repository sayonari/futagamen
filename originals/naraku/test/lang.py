"""言葉と難しさ：初めての起動は端末の設定に合わせ，本人が選んだら次からもそれを使う：python3 test/lang.py [画の出力先]"""
from bot import *
import desk, gamelib
out = sys.argv[1] if len(sys.argv) > 1 else R + "/out"; n = boot(); h = None; PT = gamelib.points({"dir": R}); TI = {}; D = {}
def desk_open(q):
    global h
    if h: h.terminate(); h.wait(timeout=5)
    h = None if q is None else subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), desk.theme_dir(), "?lang=" + q if q != "ja" else ""], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    if h: assert h.stdout.readline().strip() == "ready"
def send(o):
    h.stdin.write(json.dumps(o) + "\n"); h.stdin.flush(); r = json.loads(h.stdout.readline()); assert not r["err"], r["err"]; [n.poke(a, v) for a, v in r["w"] if isinstance(a, int)]; D.update(r["dbg"])
def run(k):
    for i in range(0, k, 3): n.run(3); h and send({"v": gamelib.read_all(n, PT)})
def start(q, wipe=False):
    if wipe: [n.wpoke(0x6000 + i, 0xA7) for i in range(8)]
    n.lib.retro_reset(); desk_open(q); run(420); assert rd(n, "io_mode") == 0 and not rd(n, "curt")
def st(): return rd(n, "io_lang"), rd(n, "io_opt"), rd(n, "io_diff")
def cap(): return [int(x) for x in n.vpeek(0x2322, 28)]
def pic(k): n.screenshot(out + "/lang_%s.png" % k, 2)
start(None, True); ja = cap(); assert st() == (0, 0, 0); print("下画面なし：日本語・ふつう")
start("en", True); assert st() == (1, 2, 0) and cap() != ja, st(); pic("en"); print("英語の端末：英語で始まる")
start("ja", True); assert st() == (0, 2, 0) and cap() == ja, st(); print("日本語の端末：日本語")
n.press("select", 4, 10); run(60); assert st() == (1, 3, 0); start("ja"); assert st() == (1, 1, 0), st(); start(None); assert st() == (1, 1, 0); print("SELECT で英語を選ぶ → 次からも英語")
start("en"); send({"tap": [262, 31]}); run(60); assert st() == (0, 1, 0) and D["lang"] == "ja", (st(), D); start("en"); assert st() == (0, 1, 0) and D["lang"] == "ja"; print("英語の端末で，下の札から日本語を選ぶ → 次からも日本語．下も日本語")
send({"tap": [60, 31]}); run(40); assert st() == (0, 1, 1); pic("easy"); start("ja"); assert st() == (0, 1, 1); n.press("start", 4, 0); run(400); n.press("a", 4, 0); run(300); print("やさしい：提灯", rd(n, "hp"), "／", rd(n, "io_hpm")); assert rd(n, "hp") == 7; pic("easy_play")
start("ja"); n.press("up", 4, 10); run(60); assert st() == (0, 1, 0); n.press("down", 4, 10); run(60); assert st() == (0, 1, 1)
start("en", True); n.press("up", 4, 10); run(60); assert st() == (1, 2, 1), st(); start("ja"); assert st() == (0, 2, 1), st(); print("難しさだけ選んだとき：難しさは残り，言葉は端末のまま")
for i in range(5): n.wpoke(0x6000 + i, int(n.peek(0x6000 + i, 1)[0]) ^ (i == 3)); 
start(None); assert st() == (0, 0, 0); print("こわれた控えは読まない"); desk_open(None); print("言葉と難しさ OK")
