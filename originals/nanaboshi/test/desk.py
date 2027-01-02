"""下画面を本物の Chrome で撮る．desk.shot(出力, [{"v":…},{"tap":[x,y]},…]) """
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
