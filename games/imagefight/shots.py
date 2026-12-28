"""本物のゲーム（Mesen）と本物の下画面プログラム（node）をつないで遊ばせ，記録のつき方を確かめてから，その値で全タブを撮る．先に tools/build.py imagefight．
  .cache/venv/bin/python games/imagefight/shots.py   →  .cache/imagefight/shots/real_*.png（左＝ゲーム画面，右＝STATUS / RECORD）"""
import json, os, subprocess, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import shot
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); S = os.path.join(C, "shots")
KEY = "imagefight_ds"; LIVES = 0x48; FRAMES = 9000; FINAL = 1; SNAP = (1000,)


class Link:
    def __init__(self, nes, query="?fresh=1"):
        self.nes = nes; self.queue = []; self.dbg = None; self.writes = []
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), g["theme_dist"], query], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: print("JS ERR", r["err"]); sys.exit(1)
        t = self.nes.frames + 1
        for a, v in r["w"]: t += 1; self.queue.append((t, a, v)); self.writes.append((a, v))
        self.dbg = r["dbg"]; return r
    def vals(self): r = self.nes.ram; return gamelib.decode(pts, lambda a, n: r[a:a + n])
    def step(self, n=1, pad=()):
        for _ in range(n):
            for q in [q for q in self.queue if q[0] <= self.nes.frames]: self.nes.poke(q[1], q[2]); self.queue.remove(q)
            self.nes.hold(*pad); self.nes.run(1)
            if self.nes.frames % 6 == 0: self.ask({"v": self.vals()})
    def tap(self, x, y): self.ask({"tap": [x, y]})
    def close(self): self.node.stdin.close(); self.node.wait()


def snap(L, name, extra=""):
    v = L.vals(); store = json.loads(L.ask({"v": v, "store": True})["store"].get(KEY, "{}"))
    sheet = Image.new("RGB", (512 + 2 * 484, 480), (40, 40, 40)); sheet.paste(Image.fromarray(L.nes.frame).resize((512, 480), Image.NEAREST), (0, 0))
    for t in range(2):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps({KEY: store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name, v)


def pad_at(f): return (("b",) if f % 6 < 3 else ()) + (("left",) if f % 160 < 50 else ("right",) if 80 <= f % 160 < 130 else ()) + (("up",) if f % 400 < 30 else ("down",) if 200 <= f % 400 < 230 else ())


def main():
    nes = boot(); L = Link(nes); L.step(12)
    # スピードのタッチ切り替え：4 つのマスを順にタッチし，番地 $0400 と，右へ 20 コマ動いた距離を見る
    S0 = nes.save_state()
    for n in range(4):
        nes.load_state(S0); L.step(12); L.tap(12 + n * 76 + 35, 99); L.step(18); x0 = int(nes.ram[0x5C]); L.step(20, ("right",)); x1 = int(nes.ram[0x5C])
        print("スピード %d をタッチ: 書き込み %s → $0400=%d，右へ 20 コマで %+d ドット 「%s」" % (n + 1, ["%03X=%02X" % w for w in L.writes], nes.ram[0x400], x1 - x0, L.dbg["msg"])); L.writes.clear()
    nes.load_state(S0); L.step(12); deaths = 0; lives = int(nes.ram[LIVES]); played = False; last = None
    for f in range(FRAMES):
        L.step(1, pad_at(f)); v = L.vals(); lv = int(nes.ram[LIVES])
        if L.dbg["sess"]: played = True; last = dict(L.dbg["sess"])
        if played and not L.dbg["sess"]: break
        if lv == lives - 1: deaths += 1
        lives = lv
        if f in SNAP: snap(L, "play%d" % SNAP.index(f))
    L.step(60); d = L.dbg
    print("残機が減った回数 %d（＋最後の 1 機 %d）／下画面のミスの記録 %d（面ごと %s），最近のゲーム %d 件 %s，最後に見た値 %s，書き込み %d バイト" % (deaths, FINAL, d["total"], d["sdeaths"], len(d["games"]), d["games"][:1], last, len(L.writes)))
    print("OK" if d["total"] == deaths + FINAL and len(d["games"]) == 1 and d["games"][0]["score"] == last["score"] and not L.writes else "!! 想定と違う（ゲームオーバーまで行かなかった場合もここに出ます）")
    snap(L, "over")


if __name__ == "__main__":
    main()
