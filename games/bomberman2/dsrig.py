"""下画面のプログラム（dist の ds.js ＋ app.js）を node の試験台（tools/harness.js）で動かし，エミュレータと交互に進める小道具．
実機と同じ入口（updateData / emulink.write）を通るので，下画面が出した書き込みをそのままゲームへ入れて確かめられる．"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl
sys.path.insert(0, os.path.join(gl.ROOT, "tools"))
import gamelib, shot

G = gamelib.game(gl.GID); PTS = gamelib.points(G)
SHOTS = os.path.join(gl.C, "shots")


def values(n):
    ram = n.ram
    return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


class Rig:
    def __init__(self, query="?fresh=1"):
        self.p = subprocess.Popen(["node", os.path.join(gl.ROOT, "games", "bomberman2", "harness.js"), G["theme_dist"], query],
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.p.stdout.readline().strip() == "ready"
        self.pending = []          # 下画面が出した書き込み（まだゲームへ入れていないもの）
        self.log = []

    def _io(self, msg):
        self.p.stdin.write(json.dumps(msg) + "\n"); self.p.stdin.flush()
        r = json.loads(self.p.stdout.readline())
        if r.get("err"): raise RuntimeError(r["err"])
        self.pending += r["w"]; self.log += r["w"]
        return r

    def feed(self, n):
        return self._io({"v": values(n)})["dbg"]

    def tap(self, x, y):
        return self._io({"tap": [x, y]})["dbg"]

    def step(self, n, frames=6, per_frame=1):
        """frames コマ進めながら，たまっている書き込みを 1 コマに per_frame 個ずつ入れ，最後に値を下画面へ渡す"""
        for _ in range(frames):
            for a, v in self.pending[:per_frame]: n.poke(a, v)
            del self.pending[:per_frame]
            n.run(1)
        return self.feed(n)

    def close(self):
        self.p.stdin.close(); self.p.wait()


def take(name, query, data, fresh=True):
    """tools/shot.py で下画面を 1 枚撮る．data は値の辞書か，[{"v":…},{"tap":[x,y]}…] の列"""
    os.makedirs(SHOTS, exist_ok=True)
    r = shot.shot(gl.GID, os.path.join(SHOTS, name + ".png"), query + ("&fresh=1" if fresh else ""), json.dumps(data))
    print(name, "書き込み:", " ".join("%04X=%02X" % (a, v) for a, v in (r or {}).get("writes", [])), (r or {}).get("errors") or "")
    return r


def sheet(names, out, cols=3):
    from PIL import Image
    ims = [Image.open(os.path.join(SHOTS, n + ".png")).convert("RGB").resize((320, 240), Image.NEAREST) for n in names]
    rows = (len(ims) + cols - 1) // cols
    s = Image.new("RGB", (cols * 320, rows * 240))
    for i, im in enumerate(ims): s.paste(im, ((i % cols) * 320, (i // cols) * 240))
    s.save(os.path.join(SHOTS, out + ".png"))
