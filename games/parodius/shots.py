"""実際に遊ばせた RAM の値と保存データで，下画面の全タブを撮って上画面と並べる．先に tools/build.py．
  python3 games/parodius/shots.py   →  .cache/parodius/shots/real_*.png（左＝ゲーム画面，右＝GAUGE / STAGE / RECORD）"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from test_touch import Link, g, pts, GAUGE, PSTATE, ALIVE, KEY, BTN, gv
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
    # キャラごとに：開始 → ゲージを書き換えて光らせ（カプセルを取った代わりの作りもの）→ タッチで装備 → 撃ちながら少し進む
    nes = boot(); states = {0: nes.save_state()}
    for c in (1, 3): load(nes, "start%d" % c); states[c] = nes.save_state()
    for c, cells in ((0, (1, 2, 4, 5, 5, 7)), (1, (1, 1, 3, 5)), (3, (2, 4, 5))):
        nes.load_state(states[c]); nes.run(1); L = Link(nes)
        for p in cells: nes.poke(GAUGE, gv(p)); L.step(12); L.cell(p); L.step(30)
        for f in range(200): L.step(1, ((SHOOT,) if f % 6 < 3 else ()) + (("up",) if f < 40 else ("down", "right") if f < 90 else ()))
        nes.poke(GAUGE, gv(4)); L.step(12); L.stock(); L.step(18)
        snap(L, "char%d" % c); L.close()


if __name__ == "__main__":
    main()
