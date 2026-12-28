"""本物のゲーム（Mesen）と本物の下画面プログラム（node）をつないで遊ばせ，記録のつき方を確かめてから，その値で全タブを撮る．先に tools/build.py xevious．
  .cache/venv/bin/python games/xevious/shots.py  →  .cache/xevious/shots/real_*.png（左＝ゲーム画面，右＝AREA / HINT / KILLS / RECORD）
前半：無敵（確認用に $EE へ 0 を書く．下画面は何も書かない）で 2 エリアぶん進み，隠れキャラにブラスターを当てる．
      下画面が数えた撃墜数を，毎コマ見て数えた数・得点の増え方と突き合わせる．
後半：無敵をやめて，ゲームオーバーまで．ミスと「最近のゲーム」の記録を確かめる．"""
import json, os, subprocess, sys, urllib.parse
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import shot
from PIL import Image
g = gamelib.game(GID); pts = gamelib.points(g); S = os.path.join(C, "shots"); KEY = "xevious_ds"
PTS = {"toroid": 30, "giddo": 10, "torkan": 50, "zoshi": 70, "p100": 100, "jara": 150, "b150": 150, "kapi": 300, "b300": 300, "b600": 600, "terrazi": 700, "b1500": 1500,
       "barra": 100, "zolbak": 200, "logram": 300, "boza": 300, "derota": 1000, "sol": 2000, "solup": 2000, "flagup": 1000}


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
    def step(self, n=1, pad=(), inv=False):
        for _ in range(n):
            self.nes.hold(*pad)
            if inv: self.nes.poke(0xEE, 0)
            self.nes.run(1)
            if self.nes.frames % 6 == 0: self.ask({"v": self.vals()})
    def tap(self, x, y): self.ask({"tap": [x, y]})


def snap(L, name, extra="", tabs=4):
    v = L.vals(); store = json.loads(L.ask({"v": v, "store": True})["store"].get(KEY, "{}"))
    sheet = Image.new("RGB", (512 + tabs * 484, 480), (40, 40, 40)); sheet.paste(Image.fromarray(L.nes.frame).resize((512, 480), Image.NEAREST), (0, 0))
    for t in range(tabs):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps({KEY: store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name, {k: v[k] for k in ("lives", "area", "row")})


def hunter(r, f):
    """隠れキャラが画面にあれば合わせてブラスター，無ければ撃ちながら左右へ"""
    r = r.astype(int); pad = []; tgt = None
    for s in range(0, 0x80, 8):
        if r[0x300 + s] in (0x36, 0x38, 0x3C, 0x3E) and r[0x301 + s] == 0: tgt = s; break
    if tgt is None:
        return (("b",) if f % 4 < 2 else ()) + (("a",) if f % 16 < 4 else ()) + (("left",) if f % 240 < 60 else ("right",) if 120 <= f % 240 < 180 else ()) + (("down",) if r[0x24] < 0xB0 else ())
    ox, oy, px, py = r[0x303 + tgt], r[0x302 + tgt], r[0x23], r[0x24]
    if px < ox - 1: pad.append("right")
    elif px > ox + 1: pad.append("left")
    if r[0x300 + tgt] == 0x3E: pad.append("up" if py > oy + 2 else "down" if py < oy - 2 else "b")
    else:
        if py > oy + 0x42 and py > 0x60: pad.append("up")
        elif py < oy + 0x3E and py < 0xD0: pad.append("down")
        if (r[0x2E] or (r[0x300 + tgt] == 0x38 and 0 <= (oy - py + 0x4B) & 255 < 0x17 and abs(ox - px) < 4)) and f % 8 < 3: pad.append("a")
    return tuple(pad)


def score(r): return int("".join(str(int(x) & 15) for x in r[0x80:0x87])) * 10


def main():
    nes = boot(0); L = Link(nes, "?fresh=1&show=1"); truth = Counter(); prev = nes.ram.astype(int)
    for f in range(8300):
        L.step(1, hunter(nes.ram, f), inv=True); r = nes.ram.astype(int)
        for s in range(8):
            a = 0x380 + s * 16
            if (r[a] | r[a + 1] << 8) == 0xE2B4 and (prev[a] | prev[a + 1] << 8) != 0xE2B4: truth["air"] += 1
        for s in range(16):
            a = 0x300 + s * 8
            if r[a] == 0x10 and prev[a] != 0x10: truth["gnd"] += 1
        prev = r
        if f == 2600: snap(L, "sol")            # エリア 1 のソルを出したあたり
        if f == 3700: snap(L, "flag")
        if f == 6000: snap(L, "area2")
    k = L.dbg["sess"]["kills"]; AIRK = ("toroid", "giddo", "torkan", "zoshi", "p100", "jara", "b150", "kapi", "b300", "b600", "terrazi", "b1500")
    air = sum(k.get(x, 0) for x in AIRK); gnd = sum(k.get(x, 0) for x in ("barra", "zolbak", "logram", "boza", "derota", "sol", "gother"))
    est = sum(PTS.get(x, 0) * n for x, n in k.items()); sc = score(nes.ram)
    print("下画面の数え：", k)
    print("空：毎コマ数えた数 %d／下画面 %d．地上：毎コマ %d／下画面 %d" % (truth["air"], air, truth["gnd"], gnd))
    print("得点 %d／下画面の数×点数の合計 %d（差 %d：数えていない走る地上物などの分）" % (sc, est, sc - est))
    hi = int("".join(str(int(x) & 15) for x in nes.ram[0x4B:0x52])) * 10
    print("ハイスコアの番地 $4B〜 = %d（得点 %d が 20000 を超えたら同じ値になるはず）" % (hi, sc))
    ok = truth["air"] == air and truth["gnd"] == gnd and k.get("flagup", 0) >= 1 and k.get("flagget", 0) >= 1 and k.get("solup", 0) >= 3 and (hi == max(sc, 20000))
    snap(L, "kills")
    # 後半：無敵なしでゲームオーバーまで
    nes.poke(0xEE, 0x80)          # 無敵の印を元の値に戻す
    deaths = 0; lives = int(nes.ram[0x8D])
    for f in range(20000):
        L.step(1, (("b",) if f % 4 < 2 else ()) + (("left",) if f % 200 < 30 else ("right",) if 100 <= f % 200 < 130 else ()))
        lv = int(nes.ram[0x8D])
        if lv == lives - 1: deaths += 1
        lives = lv
        if lv == 0: break
    L.step(180); d = L.dbg
    print("残機が減った回数 %d／下画面のミスの記録 %d，エリアごと %s，最近のゲーム %d 件（%s 点・エリア %s），書き込み %d バイト" %
          (deaths, d["total"], {k: len(v) for k, v in d["deaths"].items()}, len(d["games"]), d["games"][0]["score"] if d["games"] else "-", d["games"][0]["area"] + 1 if d["games"] else "-", L.writes))
    ok &= d["total"] == deaths and len(d["games"]) == 1 and L.writes == 0
    snap(L, "over")
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__":
    main()
