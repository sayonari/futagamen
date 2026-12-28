"""自前アプリと同じ条件（全メモリの読み書き・まとめ書き）の試験台．rockman1・4・6 の e2e_ext.py からも使う．
本物のゲーム（改造版コア）と本物の下画面プログラム（node tools/harness.js で dist の app.js）をつなぐ．
値は 6 コマごとに渡し，下画面が1回に出した書き込みは「次のコマの頭」にまとめて入れる（自前アプリと同じ）．"""
import json, os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib
from nesrun import BUTTONS


class Rig:
    """emu＝Nes，gid＝ゲームの id．ext=False なら従来の環境（_ext を渡さず，1コマに1バイトずつ届く）"""
    def __init__(self, emu, gid, ext=True, interval=6, query="?fresh=1"):
        assert emu.ext, "改造版のコア（core/build_mac.sh）が要る"
        self.nes, self.ext, self.interval, self.t = emu, ext, interval, 0
        self.g = gamelib.game(gid); self.pts = gamelib.points(self.g, ext=ext)
        self.queue, self.log, self.v, self.dbg = [], [], None, None
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), self.g["theme_dist"], query],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
        self.feed()

    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush()
        r = json.loads(self.node.stdout.readline())
        if r["err"]: raise RuntimeError("下画面のエラー: " + r["err"])
        if r["w"]:
            self.log.append((self.t, r["w"])); self.queue += [(a, x) for a, x in r["w"]]
        return r["w"]

    def feed(self):
        if self.ext: self.v = gamelib.read_all(self.nes, self.pts)
        else:
            ram = self.nes.ram; self.v = gamelib.decode(self.pts, lambda a, n: ram[a:a + n].tobytes())
        return self.ask({"v": self.v})

    def tap(self, x, y): return self.ask({"tap": [x, y]})

    def run(self, n=1, *pad, each=None):
        """n コマ進める．pad＝押しているボタン名．each(nes) は毎コマの後に呼ぶ"""
        self.nes.pad = sum(1 << BUTTONS[b] for b in pad)
        for _ in range(n):
            if self.ext: gamelib.write_all(self.nes, self.queue); self.queue = []
            elif self.queue: gamelib.write_all(self.nes, [self.queue.pop(0)])
            self.nes.run(1); self.t += 1
            if each: each(self.nes)
            if self.t % self.interval == 0: self.feed()
        self.nes.pad = 0

    def press(self, *pad, n=3, after=6): self.run(n, *pad); self.run(after)

    def close(self):
        self.node.stdin.close(); self.node.wait()
