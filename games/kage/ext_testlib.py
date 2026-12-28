"""10 本のゲームの下画面を，本物のゲームのメモリの値を流して確かめる道具（node の上で動かす．絵は tools/live.py で撮って目で見る）．
見ること：全部の見出しを開いて例外が出ない／メモリへの書き込みが 0／拡張の番地が無い環境（ext=false）でも全部の見出しが動く／
値が 1 つも来ていなくても落ちない／つなぎ直しても落ちない／ゲームごとの値が合っている．状態は .cache/<id>/*.st（ROM 由来．git に入れない）．"""
import json, pickle, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import gamelib
from nesrun import Nes
IDS = "kage jajamarudai taruruuto1 chipdale2 ducktales2 elrond biodan mappyland ninjakun2 hellokitty".split()


class Screen:
    """下画面プログラム 1 つ．step で値やタップを送り，例外と書き込みが無いことを毎回確かめる"""
    def __init__(self, g, q):
        self.p = subprocess.Popen(["node", "tools/harness.js", g["theme_dist"], q], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, cwd=ROOT)
        assert self.p.stdout.readline().strip() == "ready"

    def step(self, x):
        self.p.stdin.write(json.dumps(x) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline())
        assert not r["err"], r["err"]; assert not r["w"], r["w"]; return r

    def tabs(self, vals):      # 見出しの帯を端から端までさわる
        for x in range(12, 320, 24): self.step({"tap": [x, 228]}); r = self.step({"v": vals})
        self.step({"tap": [20, 228]}); return r

    def close(self): self.p.stdin.close(); self.p.wait(timeout=10); assert self.p.returncode == 0


def run(gid):
    subprocess.run([sys.executable, "tools/build.py", gid], check=True, stdout=subprocess.DEVNULL, cwd=ROOT)
    g = gamelib.game(gid); cache = Path(g["cache"]); n = Nes(game=gid); n.run(1); boot = n.save_state(); ps = gamelib.points(g, ext=True); p0 = gamelib.points(g)
    def load(s, k=12): n.load_state(pickle.loads((cache / (s + ".st")).read_bytes())); n.pad = 0; n.run(k)
    def vals(): return gamelib.read_all(n, ps)
    def base(): v = gamelib.read_all(n, p0); v["_ext"] = 0; return v
    first = {"ducktales2": "p3", "hellokitty": "noballoon", "chipdale2": "hold"}.get(gid, "play")
    for lang in ("ja", "en"):
        load(first); s = Screen(g, "?ext=1&lang=" + lang); r = before = s.step({"v": vals()}); frames = []
        for i in range(240):      # 本当に遊ばせながら値を流す
            if gid == "hellokitty": n.hold(*(["down"] if i % 10 < 4 else []))
            elif gid == "chipdale2": n.hold(*(["b"] if i < 4 else []))
            else: n.hold("right", *(["a"] if i % 50 < 12 else []))
            n.run(1)
            if i % 6 == 5: frames.append(vals()); r = s.step({"v": frames[-1]})
        n.pad = 0; d = (r.get("dbg") or {}).get("ext")
        if gid == "chipdale2": assert before["dbg"]["ext"]["data"]["carry"] and not d["data"]["carry"], d
        if gid == "ducktales2": assert d["mapWidth"] > 256, d
        if gid == "hellokitty": assert vals()["bal"] >= 1
        s.tabs(frames[-1]); s.step({"v": frames[0], "first": True}); s.tabs(frames[0]); s.close()
        s = Screen(g, "?lang=" + lang); s.step({"v": base()})
        for f in frames[::4]: s.step({"v": dict({k: f[k] for k in p0 if k in f} if isinstance(p0, dict) else {k: v for k, v in f.items() if k in base()}, _ext=0)})
        s.tabs(base()); s.close()                                               # 拡張の番地が無い環境
        s = Screen(g, "?ext=1&lang=" + lang); s.tabs({"_ext": 1}); s.close()      # 値がまだ来ていない
    # ゲームごとの値：場面を本当に出して確かめる
    s = Screen(g, "?ext=1")
    if gid == "jajamarudai":
        n.load_state(boot); n.run(200); n.press("start", 5, 95); (cache / "ext_play.st").write_bytes(pickle.dumps(n.save_state())); s.step({"v": vals()}); load("play"); n.poke(0x88, 5); n.run(30); d = s.step({"v": vals()})["dbg"]["ext"]["data"]
        assert d["scene"] == "01-1" and d["left"] == 2, d
    elif gid == "ninjakun2":
        n.load_state(boot); n.run(400); n.press("start", 5, 195); n.press("start", 5, 95); n.press("a", 5, 260); (cache / "ext_play.st").write_bytes(pickle.dumps(n.save_state())); s.step({"v": vals()}); n.run(400); d = s.step({"v": vals()})["dbg"]["ext"]
        assert d["data"]["scene"] == "1-B" and d["cur"] == {"x": 7 * 256, "y": 6 * 240}, d
    elif gid == "taruruuto1":
        for x in ("d3", "map", "play2"): load(x, 60); d = s.step({"v": vals()})["dbg"]["ext"]
        assert d["data"]["clear"] == "1-2", d
    elif gid == "kage":
        load("play"); r = s.step({"v": vals()}); hp = vals()["hp"]; n.press("b", 300, 60); r = s.step({"v": vals()}); d = r["dbg"]
        assert hp - vals()["hp"] == 8 and d["save"]["nin"] == 1, (hp, vals()["hp"], d)
    s.close(); print(gid, "OK", json.dumps(d, ensure_ascii=False)[:200], flush=True)


if __name__ == "__main__": run(sys.argv[1])
