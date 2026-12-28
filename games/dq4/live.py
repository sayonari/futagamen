"""ext（全メモリが読める環境）の確認用の部品：保存した状態（.cache/dq4/*.st）の値を下画面に渡して撮る・node の試験台で動かす．"""
import json, os, pickle, subprocess, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, shot
from nesrun import Nes, ROOT
G = gamelib.game("dq4"); PTS = gamelib.points(G, ext=True); C = G["cache"]; SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)


def load(nes, name): nes.load_state(pickle.load(open(os.path.join(C, name + ".st"), "rb"))); nes.run(1)
def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(C, name + ".st"), "wb"))
def values(nes): return gamelib.read_all(nes, PTS)


def picture(nes, name, query="", taps=(), store=None, n=4):
    v = values(nes); steps = [{"v": v, "wait": 1}] * n + [{"tap": list(t), "wait": 1} for t in taps]
    q = query + ("&store=" + json.dumps({"dq4_ds": store}) if store else "")
    r = shot.shot("dq4", os.path.join(SH, name + ".png"), q, json.dumps(steps)); assert r and not r["errors"] and not r["writes"], r


class Harness:
    """tools/harness.js（画面なし）で下画面のプログラムを動かす"""
    def __init__(self):
        self.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"]], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); self.p.stdout.readline()
    def feed(self, v):
        self.p.stdin.write(json.dumps({"v": v}) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline()); assert not r["err"], r["err"]; assert not r["w"]; return r["dbg"]
    def close(self): self.p.stdin.close(); self.p.wait()
