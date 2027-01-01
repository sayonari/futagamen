"""上のゲーム（nesrun）と下画面（bench.js）を，アプリと同じ順でつなぐ．撮影 shot(…) も"""
import atexit, base64, json, os, shutil, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(H); ROOT = os.path.join(R, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from nesrun import Nes
G = json.load(open(os.path.join(R, "game.json"))); IV = json.load(open(os.path.join(R, "theme", "theme.json")))["interval"]
BIT = {1: 0, 4: 2, 8: 3, 16: 4, 32: 5, 64: 6, 128: 7, 256: 8}


class Two:
    """1コマ進めるたびに，書き込みを入れ，ボタンを重ね，決まったコマ数ごとに値を渡す．lag は下画面の返事が届くまでの遅れ（コマ）"""
    def __init__(self, lang="ja", lag=1, store=None):
        self.nes = Nes(rom=os.path.join(R, G["rom"])); self.lang, self.lag, self.store = lang, lag, dict(store or {}); self.pts = gamelib.points({"dir": R}, ext=True); self.f = 0; self.auto = [0, 0]; self.q = []; self.ev = []; self.pad = 0; self.p = None; self.miss = set(); self.wrote = {}; self.presses = 0; self.open()
    def open(self):
        if self.p: self.p.stdin.close(); self.p.wait()
        self.p = subprocess.Popen(["node", os.path.join(H, "bench.js"), os.path.join(R, "theme"), os.path.join(ROOT, "lib", "ds.js"), self.lang, json.dumps(self.store)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert self.p.stdout.readline() == "ready\n"; self.first = True; self.st = None; self.q = []
    def vals(self): return gamelib.read_all(self.nes, self.pts)
    def step(self, n=1):
        for _ in range(n):
            if self.first or self.f % IV == 0 or self.ev:
                m = {"t": self.f * 1000 / 60.1, "ev": self.ev}; self.ev = []
                if self.first or self.f % IV == 0: m["v"] = self.vals(); m["first"] = self.first; self.first = False
                self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); a = json.loads(self.p.stdout.readline()); assert not a["err"], a["err"]
                self.st = a["st"]; self.store = a["store"]; self.miss |= set(a["miss"]); self.q += [(self.f + self.lag, o) for o in a["ops"]]
            while self.q and self.q[0][0] <= self.f:
                o = self.q.pop(0)[1]
                if o[0] == "w":
                    for a, x in o[1]: self.wrote[a] = self.wrote.get(a, 0) + 1
                    gamelib.write_all(self.nes, o[1])
                else: self.auto = [sum(1 << b for k, b in BIT.items() if o[1] & k), o[2]]; self.presses += 1
            self.nes.pad = self.pad | (self.auto[0] if self.auto[1] > 0 else 0); self.auto[1] -= 1; self.nes.run(1); self.f += 1
    def tap(self, x, y, after=0): self.ev += [["down", 1, x, y], ["up", 1]]; self.step(1 + after)
    def drag(self, pts, each=2):
        self.ev.append(["down", 1, *pts[0]]); self.step(each)
        for p in pts[1:]: self.ev.append(["move", 1, *p]); self.step(each)
        self.ev.append(["up", 1]); self.step(1)
    def close(self): self.p.stdin.close(); self.p.wait()


def shot(out, data, lang="ja", store=None):
    """下画面を本物の Chrome で 960x720 に描かせて撮る"""
    import urllib.parse, shot as S
    d = os.path.join(ROOT, ".cache", "panels3", "theme_%s_%d" % (G["id"], os.getpid())); atexit.register(shutil.rmtree, d, True); shutil.rmtree(d, ignore_errors=True); shutil.copytree(R + "/theme", d); shutil.copy(os.path.join(ROOT, "lib", "ds.js"), d); gamelib.game = lambda gid: {"theme_dist": d}
    r = S.shot(G["id"], out, "lang=%s&store=%s" % (lang, urllib.parse.quote(json.dumps(store or {}))), json.dumps(data)); assert r and not r["errors"], r; return r


def pair(nes_frame, low, out):
    """上 1200x720 と下 960x720 を，実機と同じ向きに並べた絵"""
    from PIL import Image
    a = Image.fromarray(nes_frame).resize((768, 720), 0); b = Image.open(low).convert("RGB"); im = Image.new("RGB", (1200, 1450), (24, 24, 28)); im.paste(a, (216, 0)); im.paste(b, (120, 730)); im.save(out, optimize=True)
