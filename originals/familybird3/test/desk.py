"""下画面を本物の Chrome で撮る．desk.py [lang=en]：場面ごとの一覧を out/desk_*.png に"""
import atexit, shutil, tempfile
from fb import *
import gamelib, shot as S
_d = None
def theme_dir():
    global _d
    if _d is None: _d = tempfile.mkdtemp(); atexit.register(shutil.rmtree, _d, True); shutil.copytree(R + "/theme", _d, dirs_exist_ok=True); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), _d)
    return _d
def shot(out, data, q="", size="960,807"): d = theme_dir(); gamelib.game = lambda gid: {"theme_dist": d}; return S.shot("familybird3", out, q, json.dumps(data), size)
def values(n): return gamelib.read_all(n, gamelib.points({"dir": R}))
def pair(up, desk, out):
    a = Image.fromarray(up).resize((768, 720), 0); b = Image.open(desk).convert("RGB"); o = Image.new("RGB", (768 + 10 + b.width, 720), (90, 90, 90)); o.paste(a, (0, 0)); o.paste(b, (778, 0)); o.save(out)
BOOK = json.dumps({"fb3_book": {"b": [[3, 4, 4, 5, 6, 5, 3, 2, 3, 5, 6, 7, 5, 4], [2, 3, 5, 4, 3, 1, 2, 4], [], [], []], "r": 2, "s": 3}})
if __name__ == "__main__":
    q = sys.argv[1] if len(sys.argv) > 1 else ""; tag = "_en" if "en" in q else ""; f = FB(); f.n.run(150); hist = []; only = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    if tag: f.w("tk_lang", 2); f.n.run(80)
    def run(k):
        for _ in range(k): f.step(menu=False); f.n.frames % 6 or hist.append({"v": values(f.n), "wait": 1})
    def cap(name, extra=(), store=""):
        if only and name not in only: return
        r = shot(OUT + "/_d.png", hist[-150:] + list(extra), q + ("&store=" + __import__("urllib.parse").parse.quote(BOOK) if store else "")); pair(f.n.frame, OUT + "/_d.png", OUT + "/desk_%s%s.png" % (name, tag)); print(name, r["errors"], r["writes"][-6:], flush=True)
    run(30); cap("title"); cap("map", [{"tap": [42, 124]}, {"wait": 50}], 1)
    f.w("tk_go", 1)
    while f.rd("game_state") != STORY or f.rd("state_new"): f.n.run(1)
    f.n.run(40); run(12); cap("story"); f.bump("tk_start"); f.n.run(100); f.bump("tk_start")
    while f.rd("game_state") != PLAY or f.rd("play_mode") != 1: f.n.run(1)
    hist.clear(); run(700); cap("play", [{"tap": [80, 200]}])
    v = values(f.n); f.n.run(1)
    while f.rd("game_state") == PLAY: f.n.run(1)
    f.n.run(60); run(12); cap("over", (), 1); f.bump("tk_start"); f.n.run(100)
    for st, nm in ((2, "town"), (4, "space"), (5, "rainbow")):
        f.goto(st); hist.clear(); run(420); cap(nm)
        while f.rd("game_state") != OVER: f.n.run(1)
        f.n.run(60); f.bump("tk_start"); f.n.run(60)
    f.goto(3, 1); hist.clear(); run(620); cap("cave")
    for k in range(4000):
        if f.rd("boss_on") == 2 and f.rd("boss_t2") == 0: break
        if f.rd("game_state") == OVER: f.n.run(60); f.bump("tk_flap"); f.n.run(200)
        run(1)
    run(100); cap("boss")
