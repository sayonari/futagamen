"""下画面を本物の Chrome で撮る部品．desk.shot(出力, 手順の列, クエリ)，desk.live(g) がいまの値"""
import atexit, shutil
from zd import *
import gamelib, shot as S
PTS = gamelib.points({"dir": R})
def theme_dir():
    d = os.path.join(CACHE, "theme%d" % os.getpid()); atexit.register(shutil.rmtree, d, True); shutil.rmtree(d, True); shutil.copytree(R + "/theme", d); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), d); return d
def shot(out, steps, q="", size="960,807"): d = theme_dir(); gamelib.game = lambda gid: {"theme_dist": d}; return S.shot("zanzo", out, q, json.dumps(steps), size)
def live(g): return gamelib.read_all(g.n, PTS)
