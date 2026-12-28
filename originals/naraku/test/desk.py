"""下画面を本物の Chrome で撮る：desk.shot(出力, 値の辞書か [{"v":…},{"tap":…}])"""
import atexit, shutil
from nk import *
import gamelib, shot as S
def theme_dir():
    d = os.path.join(CACHE, "theme%d" % os.getpid()); atexit.register(shutil.rmtree, d, True); shutil.rmtree(d, True); shutil.copytree(R + "/theme", d); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), d); return d
def shot(out, data, q="", size="960,807"): d = theme_dir(); gamelib.game = lambda gid: {"theme_dist": d}; return S.shot("naraku", out, q, json.dumps(data), size)
def values(n): return gamelib.read_all(n, gamelib.points({"dir": R}))
if __name__ == "__main__":
    a = sys.argv[1:]; base = dict(sig0=78, sig1=82, sig2=75, sig3=49, mode=2, act=0, hp=4, hpm=5, heat=60, lv=2, ki=9, kim=12, hx=120, hy=176, tools=59, h0=0, h1=40, h2=0, cq=1, cp=1, cr=70, cn=90, cs=3, et0=1, ex0=200, et1=1, ex1=230, lx=128)
    base.update(json.loads(a[1]) if len(a) > 1 else {}); print(shot(a[0], [{"v": base}] * 8 + [{"v": base, "wait": 300}]))
