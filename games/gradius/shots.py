"""実際に遊ばせた RAM の値と保存データで，下画面の全タブを撮って上画面と並べる．先に tools/build.py gradius．
  python3 games/gradius/shots.py   →  .cache/gradius/shots/real_*.png（左＝ゲーム画面，右＝GAUGE / STAGE / RECORD）"""
import json, os, sys, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from test_touch import Link, g, pts
import shot
from PIL import Image
S = os.path.join(C, "shots")


def snap(L, name, extra=""):
    nes = L.nes; r = nes.ram; v = gamelib.decode(pts, lambda a, n: r[a:a + n])
    store = json.loads(L.ask({"v": v, "store": True})["store"].get("gradius_ds", "{}"))
    top = Image.fromarray(nes.frame).resize((512, 480), Image.NEAREST)
    sheet = Image.new("RGB", (512 + 3 * 484, 480), (40, 40, 40)); sheet.paste(top, (0, 0))
    for t in range(3):
        p = os.path.join(S, "_t.png")
        res = shot.shot(GID, p, "tab=%d%s&store=%s" % (t, extra, urllib.parse.quote(json.dumps({"gradius_ds": store}))), json.dumps([{"v": v}, {"v": v}]))
        if res and res["errors"]: print(res["errors"])
        sheet.paste(Image.open(p).convert("RGB").resize((480, 360), Image.LANCZOS), (516 + t * 484, 60))
    sheet.save(os.path.join(S, "real_%s.png" % name)); print("real_%s.png" % name, {k: v[k] for k in ("stage", "posh", "posl", "gauge", "speed", "missile", "weapon", "option", "shield", "lives")})


def main():
    nes = boot(); S0 = nes.save_state(); L = Link(nes); lit = False
    # 1 面：撃ちながら進む．カプセルを取ったらタッチで装備（光っている所をそのまま付ける）
    for f in range(2001):
        pad = ("a",) if f % 4 < 2 else ()
        if 0x20 < f % 400 < 0x40: pad += ("up",)
        if 0x100 < f % 400 < 0x118: pad += ("down",)
        L.step(1, pad)
        r = nes.ram
        if r[0x42] and not lit and nes.frames % 6 == 0: lit = True; snap(L, "lit")
        if f % 30 == 0 and r[0x100] == 1 and r[0x42] in (1, 2, 5) and L.dbg and not L.dbg["expect"]: L.cell(int(r[0x42]))
        if f == 2000: snap(L, "play1")
    # 3 面：面と位置を書き換えて（確認用の作りもの）やられさせ，復活地点から．ゲージ 4 にしてストックを 2 個ためたところ
    L.close(); nes.load_state(S0); nes.run(1); L = Link(nes, "")
    nes.poke(0x19, 2); nes.poke(0x3F, 6)
    for f in range(1100):
        L.step(1, ("a",) if f % 4 < 2 else ())
        if nes.ram[0x100] == 1 and nes.ram[0x20] == 2 and nes.ram[0x1B] == 0x80: break
    L.step(60); nes.poke(0x42, 4); L.step(12); L.stock(); L.step(18); L.stock(); L.step(18)
    snap(L, "stage3_stock")


if __name__ == "__main__":
    main()
