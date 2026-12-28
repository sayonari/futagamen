"""実際に遊ばせた RAM の値で下画面の全タブを撮り，ゲームオーバーまでの記録も確かめる．先に tools/build.py twinbee．
  .cache/venv/bin/python games/twinbee/shots.py   →  .cache/twinbee/shots/real_*.png（左＝ゲーム画面，右＝POWER / BELL / RECORD）"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from test_touch import Link, g, pts, pick
import shot
from PIL import Image
S = os.path.join(C, "shots"); KEY = "twinbee_ds"


def snap(L, name):
    v = L.vals(); store = json.loads(L.ask({"v": v, "store": True})["store"].get(KEY, "{}"))
    sheet = Image.new("RGB", (512 + 3 * 484, 480), (40, 40, 40)); sheet.paste(Image.fromarray(L.nes.frame).resize((512, 480), Image.NEAREST), (0, 0))
    for t in range(3):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d&stock=%s&store=%s" % (t, urllib.parse.quote(json.dumps(L.dbg["stock"])), urllib.parse.quote(json.dumps({KEY: store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name, {k: v[k] for k in ("lives", "stage", "speed", "spfrac", "twin", "barrier", "bellc")})


def pad_at(f): return (("a",) if f % 4 < 2 else ()) + (("b",) if f % 6 < 3 else ()) + (("left",) if f % 160 < 50 else ("right",) if 80 <= f % 160 < 130 else ())


def main():
    nes = Nes(game=GID); load(nes, "bell"); L = Link(nes, "?fresh=1&auto=1"); L.step(12)
    pick(L, 0x1A); L.step(30); L.use("sp"); L.step(20); L.auto(); snap(L, "stock")           # 青をためて使ったところ
    deaths = 0; lives = int(nes.ram[0x80]); seen = False
    for f in range(30000):
        L.step(1, pad_at(f + 372))
        if not seen and nes.ram[0x7C6] == 3 and f > 200: seen = True; snap(L, "bell3")       # ベルを 3 回撃ったところ
        lv = int(nes.ram[0x80])
        if lv == lives - 1: deaths += 1
        lives = lv
        if nes.ram[0] != 5: break
    L.step(120); d = L.dbg
    print("残機が減った回数 %d／下画面のミスの記録 %d，ステージごと %s，最近のゲーム %s，自己ベスト %d（ゲームの番地の得点 %s）" % (deaths, d["total"], d["sdeaths"], d["games"], d["best"], nes.ram[0x5D:0x60].tobytes().hex()))
    print("OK" if d["total"] == deaths and len(d["games"]) == 1 else "!! 想定と違う")
    snap(L, "over")


if __name__ == "__main__":
    main()
