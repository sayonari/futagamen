"""下画面を本物の Chrome で撮る．desk.shot(出力, 値の辞書 か [{"v":…},{"tap":…}], …)"""
import atexit, os, sys, tempfile, shutil, json
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ROOT = os.path.join(R, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot as S


def theme_dir():
    d = os.path.join(ROOT, ".cache", "kazemachi", "theme%d" % os.getpid()); atexit.register(shutil.rmtree, d, True); shutil.rmtree(d, ignore_errors=True); shutil.copytree(R + "/theme", d); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), d); return d


def shot(out, data, size="960,807", q=""):
    d = theme_dir(); gamelib.game = lambda gid: {"theme_dist": d}; return S.shot("kazemachi", out, q, json.dumps(data), size)


def values(nes):
    g = {"dir": R}; return gamelib.read_all(nes, gamelib.points(g))
