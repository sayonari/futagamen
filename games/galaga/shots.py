"""本物のゲーム（Mesen）と本物の下画面プログラム（node）をつないで遊ばせ，記録のつき方を確かめてから，その値で全タブを撮る．先に tools/build.py galaga．
  python3 games/galaga/shots.py  →  .cache/galaga/shots/real_*.png（左＝ゲーム画面，右＝2 タブ）"""
import json, os, subprocess, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import shot
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); S = os.path.join(C, "shots"); KEY = "galaga_ds"


class Link:
    def __init__(self, nes, query="?fresh=1"):
        self.nes = nes; self.dbg = None; self.writes = 0
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], query], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
        self.writes += len(r["w"]); self.dbg = r["dbg"]; return r
    def vals(self): r = self.nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])
    def step(self, n=1, pad=()):
        for _ in range(n):
            self.nes.hold(*pad); self.nes.run(1)
            if self.nes.frames % 6 == 0: self.ask({"v": self.vals()})
    def tap(self, x, y): self.ask({"tap": [x, y]})


def snap(L, name, extra="", tabs=3):
    v = L.vals(); store = json.loads(L.ask({"v": v, "store": True})["store"].get(KEY, "{}"))
    sheet = Image.new("RGB", (512 + tabs * 484, 480), (40, 40, 40)); sheet.paste(Image.fromarray(L.nes.frame).resize((512, 480), Image.NEAREST), (0, 0))
    for t in range(tabs):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps({KEY: store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name, v)


def pad_at(f): return (("a",) if f % 6 < 3 else ()) + (("left",) if f % 200 < 80 else ("right",) if 100 <= f % 200 < 180 else ())


def digits(r, a, n): return int("".join(str(int(x) if x < 10 else 0) for x in r[a:a + n]))


def main():
    nes = boot(); L = Link(nes); last = None; cmax = 0; stage = 1; phase = 0
    for f in range(40000):
        r = nes.ram
        if phase == 0: nes.poke(0x487, 3); nes.poke(0x485, 3)          # チャレンジングステージが終わるまでは残機を書き足す（確認用）
        L.step(1, pad_at(f) if phase < 2 else ())
        r = nes.ram; st = digits(r, 0x480, 3)
        if r[0x62] == 1: last = (digits(r, 0xE0, 7), st, digits(r, 0x4A4, 4), digits(r, 0x4AC, 4))
        if st == 3 and r[0xC4] <= 40 and phase == 0: cmax = max(cmax, int(r[0xC4]))
        if f == 1500: snap(L, "play1")
        if st == 3 and cmax == 12 and phase == 0 and not os.path.exists(os.path.join(S, "_c")): open(os.path.join(S, "_c"), "w").close(); snap(L, "challenge")
        if st == 4 and phase == 0:
            phase = 1; print("チャレンジングステージ：$C4 の最大 %d／下画面の記録 %s" % (cmax, L.dbg["sess"]["ch"])); okc = L.dbg["sess"]["ch"] == [{"st": 3, "hits": cmax}]
        if phase == 1 and f % 600 == 0: phase = 2                      # あとは何もしないでゲームオーバーまで
        if r[0x62] == 0 and f > 600: break
    os.remove(os.path.join(S, "_c"))
    L.step(60); res = nes.save_state()
    nes.run(500); Image.fromarray(nes.frame).save(os.path.join(S, "results_screen.png")); nes.load_state(res)
    d = L.dbg; g1 = d["games"][0] if d["games"] else None
    print("ゲームの番地の最後の値（得点, ステージ, 撃った数, 当てた数）", last, "／下画面の記録", g1, "書き込み", L.writes)
    print("OK" if g1 and (g1["score"], g1["stage"], g1["shots"], g1["hits"]) == last and L.writes == 0 and okc else "!! 想定と違う")
    snap(L, "over")


if __name__ == "__main__":
    main()
