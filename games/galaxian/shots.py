"""本物のゲーム（Mesen）と本物の下画面プログラム（node）をつないで遊ばせ，記録のつき方を確かめてから，その値で全タブを撮る．先に tools/build.py galaxian．
  python3 games/galaxian/shots.py  →  .cache/galaxian/shots/real_*.png（左＝ゲーム画面，右＝2 タブ）"""
import json, os, subprocess, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import shot
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); S = os.path.join(C, "shots"); KEY = "galaxian_ds"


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


def pad_at(f): return (("a",) if f % 4 < 2 else ()) + (("left",) if f % 120 < 40 else ("right",) if 60 <= f % 120 < 100 else ())


def alive(r): return sum(bin(int(x)).count("1") for x in r[0xC3:0xCD])


def main():
    nes = boot(); nes.run(200); L = Link(nes); L.step(6); n0 = alive(nes.ram); kills = 0; prev = n0; shots = 0; p44 = int(nes.ram[0x44]); deaths = 0; lv = int(nes.ram[0x42]); done = False
    for f in range(6000):
        L.step(1, pad_at(f)); r = nes.ram
        if r[0x42] > 9: break                          # ゲームオーバー
        n = alive(r)
        if n < prev: kills += prev - n
        prev = n
        if r[0x44] == 1 and p44 != 1: shots += 1       # 毎コマ見た本当の発射回数（弾の状態が 2→1 になった回数）
        p44 = int(r[0x44])
        if r[0x42] == lv - 1: deaths += 1
        lv = int(r[0x42])
        if f == 600: snap(L, "play1", tabs=2)
    L.step(30); d = L.dbg; gm = d["games"][0] if d["games"] else {}
    print("毎コマ数えた発射 %d／下画面 %s，編隊の減った数 %d／下画面 %s，残機が減った回数 %d（＋最後の 1 機）／下画面のミス %s，面 %s，最近のゲーム %d 件，書き込み %d" %
          (shots, gm.get("shots"), kills, gm.get("kills"), deaths, gm.get("deaths"), gm.get("stage"), len(d["games"]), L.writes))
    L.step(900); print("ゲームオーバーのあと 900 コマ：最近のゲーム %d 件（1 のまま＝デモで二重に数えない）" % len(L.dbg["games"]))
    print("OK" if abs(shots - gm.get("shots", 0)) <= max(2, shots // 20) and gm.get("kills") == kills and gm.get("deaths") == deaths + 1 and L.writes == 0 and len(L.dbg["games"]) == 1 else "!! 想定と違う")
    snap(L, "over", tabs=2)


if __name__ == "__main__":
    main()
