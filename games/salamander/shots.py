"""実際に遊ばせた RAM の値と保存データで，下画面の全タブを撮って上画面と並べる．先に tools/build.py．
  python3 games/salamander/shots.py   →  .cache/salamander/shots/real_*.png（左＝ゲーム画面，右＝GAUGE / STAGE / RECORD）"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from test_touch import Link, g, pts, GAUGE, PSTATE, ALIVE, KEY, BTN
import shot
from PIL import Image
S = os.path.join(C, "shots")
SHOOT = "b" if BTN == "a" else "a"


def snap(L, name, extra=""):
    nes = L.nes; r = nes.ram; v = gamelib.decode(pts, lambda a, n: r[a:a + n])
    store = json.loads(L.ask({"v": v, "store": True})["store"].get(KEY, "{}"))
    top = Image.fromarray(nes.frame).resize((512, 480), Image.NEAREST)
    sheet = Image.new("RGB", (512 + 3 * 484, 480), (40, 40, 40)); sheet.paste(top, (0, 0))
    for t in range(3):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps({KEY: store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name)


def main():
    nes = boot(); L = Link(nes); lit = False
    for f in range(1500):
        L.step(1, (SHOOT,) if f % 4 < 2 else ())
        r = nes.ram
        if r[GAUGE] and not lit and nes.frames % 6 == 0: lit = True; snap(L, "lit")
        if f % 30 == 0 and r[PSTATE] == ALIVE and r[GAUGE] in (1, 2, 5) and L.dbg and not L.dbg["expect"]: L.cell(int(r[GAUGE]))
        if f == 1200: snap(L, "play1")
    nes.poke(GAUGE, 4); L.step(12); L.stock(); L.step(18); L.stock(); L.step(18)
    snap(L, "stock")


if __name__ == "__main__":
    main()
