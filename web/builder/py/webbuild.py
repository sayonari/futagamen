"""worker.js から呼ばれる側：手順を1つ動かす（android/…/ondevice.py と同じ役目）．スクリプトの違いはここで吸収する"""
import collections, gc, json, os, runpy, shutil, sys, traceback, warnings
import numpy, PIL.Image, PIL.PngImagePlugin      # ctypes を差し替える前に読んでおく
import random
W = "/work"; warnings.simplefilter("ignore"); sys.dont_write_bytecode = True; sys.setrecursionlimit(3000)
_path = list(sys.path); _ct = sys.modules.get("ctypes"); LOG = collections.deque(maxlen=200)


class Out:
    def __init__(s): s.buf = ""
    def write(s, t):
        s.buf += t
        while "\n" in s.buf:
            line, s.buf = s.buf.split("\n", 1)
            if line.strip(): LOG.append(line)
        return len(t)
    def flush(s): pass
    def isatty(s): return False


def reset():
    """前の手順・前のゲームの部品を忘れる（別プロセスで動かすのと同じ状態にする）"""
    for n, m in list(sys.modules.items()):
        if (getattr(m, "__file__", None) or "").startswith(W + "/") and n != "webbuild" or n in ("nescore", "webctypes"): del sys.modules[n]
    sys.path[:] = [os.path.join(W, "tools")] + _path; random.seed(); numpy.random.seed(); sys.argv = [""]
    if _ct is None: sys.modules.pop("ctypes", None)
    else: sys.modules["ctypes"] = _ct
    gc.collect()


def setup(path, gid, rom_name, tag="", lend=""):
    """そのゲームに要る物だけを /work に広げる"""
    os.chdir("/"); shutil.rmtree(W, ignore_errors=True); LOG.clear(); pre = ("tools/", "lib/", "games/%s/" % gid, *("games/%s/" % x for x in lend.split()))      # lend＝部品を借りるゲーム
    for n, t in json.load(open(path, encoding="utf-8")).items():
        if n.startswith(pre):
            f = os.path.join(W, n); os.makedirs(os.path.dirname(f), exist_ok=True)
            with open(f, "w", encoding="utf-8") as o: o.write(t)
    for d in ("roms", ".cache/" + gid, "games/%s/theme" % gid): os.makedirs(os.path.join(W, d), exist_ok=True)
    if tag: reset(); import usver; usver.apply(W, gid, tag)      # 海外版・別の版の ROM：違う所だけを重ねる


def run(gid, step, core):
    reset(); os.chdir(W); sys.modules["nescore"] = core; old = sys.stdout, sys.stderr; sys.stdout = sys.stderr = Out()
    try:
        import webctypes; sys.modules["ctypes"] = webctypes
        if step == "BUILD":
            import build; build.build(gid)
        else:
            a = step.split(); p = os.path.join(W, "games", gid, a[0]); sys.argv = [p] + a[1:]; sys.path.insert(0, os.path.dirname(p))
            try: runpy.run_path(p, run_name="__main__")
            except SystemExit as e:
                if e.code: raise RuntimeError("終了コード %s" % e.code)
        return ""
    except BaseException: LOG.append(traceback.format_exc()); return "\n".join(LOG)
    finally: sys.stdout, sys.stderr = old; reset()


def walk(root): return sorted(os.path.relpath(os.path.join(d, f), root) for d, _, fs in os.walk(root) for f in fs)


def collect(gid, dist):
    """出来たもののうち，同梱のプログラムと違うファイル（素材）だけの一覧"""
    src = os.path.join(W, "dist", "themes", dist); th = os.path.join(W, "games", gid, "theme"); out = []
    for f in walk(src):
        o = os.path.join(th, f)
        if f in ("ds.js", "theme.json") or os.path.exists(o) and open(o, "rb").read() == open(os.path.join(src, f), "rb").read(): continue
        out.append(f)
    return src, out


def clear():
    os.chdir("/"); shutil.rmtree(W, ignore_errors=True); gc.collect()
