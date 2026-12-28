"""下画面を本物の Chrome で撮る．desk.shot(出力, [{"v":…},{"tap":[x,y]},…]) ／ コマンド：場面ごとの一覧を out/desk_*.png に"""
import atexit, shutil, tempfile
from nb import *
import gamelib, shot as S
_d = None
def theme_dir():
    global _d
    if _d is None: _d = tempfile.mkdtemp(); atexit.register(shutil.rmtree, _d, True); shutil.copytree(R + "/theme", _d, dirs_exist_ok=True); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), _d)
    return _d
def shot(out, data, q="", size="960,807"): d = theme_dir(); gamelib.game = lambda gid: {"theme_dist": d}; return S.shot("nanaboshi", out, q, json.dumps(data), size)
def values(n): return gamelib.read_all(n, gamelib.points({"dir": R}))
def pair(up, desk, out):
    a = Image.fromarray(up).resize((768, 720), 0); b = Image.open(desk).convert("RGB"); o = Image.new("RGB", (768 + 10 + b.width, 720), (90, 90, 90)); o.paste(a, (0, 0)); o.paste(b, (778, 0)); o.save(out)
if __name__ == "__main__":
    q = sys.argv[1] if len(sys.argv) > 1 else ""; tag = "_en" if "en" in q else ""; n = NB(); n.n.run(120)
    def cap(name, steps=12, every=2, act=None):
        vs = []
        for i in range(steps * every):
            if act: act()
            n.n.run(1)
            if i % every == 0: vs.append({"v": values(n.n), "wait": 5})
        vs[-1]["wait"] = 320; up = n.n.frame; r = shot(OUT + "/_d.png", vs, q); pair(up, OUT + "/_d.png", OUT + "/desk_%s%s.png" % (name, tag)); print(name, r["errors"], r["writes"][-7:])
    cap("title"); n.order(act=1); n.n.run(60); cap("select"); n.order(song=5, diff=2, mode=2); n.n.run(14)
    while n.r16("song_f") < 60: n.n.run(1)
    cap("ready")
    while n.r16("song_f") < 700: n.n.run(1)
    cap("play", 60); n.w("tk_act", 3); n.n.run(60); n.order(song=1, diff=2, mode=1); n.n.run(20); ev = events(1, 2, "touch"); st = [0]
    def bot():
        f = n.r16("song_f")
        while st[0] < len(ev) and ev[st[0]][0] <= f: _, on, l, d = ev[st[0]]; st[0] += 1; (n.down(l, d) if on else n.up(l))
    while n.r16("song_f") < 455: bot(); n.n.run(1)
    cap("disc", 60, 2, bot)
    while n.rd("io_scene") == 2 and not n.rd("jam_on"): bot(); n.n.run(1)
    cap("jam", 30, 2, bot)
    while n.rd("io_scene") == 2: bot(); n.n.run(1)
    n.n.run(60); cap("result")
