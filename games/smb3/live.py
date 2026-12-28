"""ext（全メモリが読める環境）の確認用の部品：本物のゲームの値を下画面のプログラム（tools/harness.js）に渡し，出た書き込みとボタン操作をゲームに返す．"""
import json, subprocess
from s3 import *
import gamelib, shot as shotmod
G = gamelib.game("smb3"); PTSX = gamelib.points(G, ext=True)


class Live:
    def __init__(self, nes, every=6, delay=0, seed=1, ext=True):
        self.nes, self.every, self.delay, self.ext = nes, every, delay, ext
        self.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "", str(seed)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.p.stdout.readline(); self.q = []; self.t = 0; self.auto = [0, 0]; self.seen = 0; self.log = []; self.dbg = {}; self.err = None

    def close(self): self.p.stdin.close(); self.p.wait()

    def _io(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline())
        assert not r["err"], r["err"]
        self.dbg = r["dbg"]
        if r["w"]: self.q.append((self.t + self.delay, "w", r["w"])); self.log.append((self.t, r["w"]))
        for name, n in self.dbg["press"][self.seen:]: self.q.append((self.t + self.delay, "p", (name.split()[1], n))); self.log.append((self.t, name))
        self.seen = len(self.dbg["press"])

    def feed(self): v = gamelib.read_all(self.nes, PTSX) if self.ext else gamelib.decode(gamelib.points(G), lambda a, n: self.nes.peek(a, n).tobytes()); self._io({"v": v})
    def tap(self, x, y): self._io({"tap": [x, y]})
    def tap_cell(self, i): self.tap(*self.dbg["cells"][i])          # ますの場所は，下画面のプログラムに聞く

    def run(self, n, *buttons):
        """n コマ進める．書き込みは delay コマ遅れて，1 回ぶんを必ず同じコマの頭に入れる"""
        for _ in range(n):
            if self.t % self.every == 0: self.feed()
            for e in [e for e in self.q if e[0] <= self.t]:
                self.q.remove(e)
                if e[1] == "w": gamelib.write_all(self.nes, e[2])
                else: self.auto = [1 << {"a": 8, "b": 0}[e[2][0]], e[2][1]]
            self.nes.hold(*buttons)
            if self.auto[1] > 0: self.nes.pad |= self.auto[0]; self.auto[1] -= 1
            self.nes.run(1); self.t += 1
        self.nes.pad = 0


def inv(nes, player=0): return [int(x) for x in nes.peek(0x7D80 + 0x23 * player, 28) if x]
def set_inv(nes, items, player=0):
    for i in range(28): nes.wpoke(0x7D80 + 0x23 * player + i, items[i] if i < len(items) else 0)


def enter(nes, world, hi, x, y, n=330):
    """近道：そのワールドの開始の状態から，マップの (hi*256+x, y) に立って A で入る（先に capture_maps.py）"""
    load(nes, "world%d" % world); nes.poke(0x77, hi); nes.poke(0x79, x); nes.poke(0x75, y); nes.run(20); nes.press("a", 5, n)


def picture(nes, name, tab=0, taps=(), store=None, n=4):
    """いまのゲームの値をそのまま下画面に渡して撮る"""
    steps = [{"v": gamelib.read_all(nes, PTSX), "wait": 1} for _ in range(n)] + [{"tap": list(t), "wait": 1} for t in taps] + [{"v": gamelib.read_all(nes, PTSX), "wait": 1}]
    q = "tab=%d" % tab + ("&store=" + json.dumps({"smb3_ds": store}) if store else "")
    r = shotmod.shot("smb3", os.path.join(SH, name), q, json.dumps(steps)); assert r and not r["errors"], r
    return r["writes"]
