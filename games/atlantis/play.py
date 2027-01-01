"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮り，道順の正しさを確かめる（先に tools/build.py atlantis）． python3 games/atlantis/play.py [en] [a b c]
 a 題名・1面・ほかのタブ・めざす先を変える   b FINAL までの道順のとおりに，次の扉の前へ移して（閉じた扉・隠し扉は，ゲーム自身のボンの処理で開けて）上を押し，FINAL に着くまで   c いろいろなゾーンの景色（地形の絵と本物の画面の比べ），ミス・時間切れ・ゲームオーバー・デモ"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
import numpy as np
from PIL import Image
r = Rig("atlantis", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in ("a", "b", "c")] or list("abc")
def m(a): return int(n.ram[a])
def D(): return r.dbg()
def start(): n.lib.retro_reset(); r.again = True; r.run(300); r.press("start", 5, 60); r.run(420)
def settle(k=12):
    for _ in range(200):
        if m(0x148) == 0: break
        r.run(6)
    r.run(k)
def warp(e):
    """入口番号を書いて，ゲームのゾーン移動を起こす"""
    n.poke(0x196, e); n.poke(0x1C2, 0xFF); r.run(18); n.poke(0x148, 20); settle()
def go(x, y): n.poke(0x210, x); n.poke(0x211, 0x80); n.poke(0x212, y // 4 | 0x40); n.poke(0x213, 0)


if __name__ == "__main__":
    if "a" in part:
        r.run(300); r.shot("01_title"); start(); r.shot("02_start"); r.hold("right"); r.run(150); r.hold(); r.run(6); r.shot("03_walk"); r.tap_id("tab:1"); r.run(6); r.shot("10_all"); r.tap_id("look:19"); r.run(12); r.shot("11_look"); r.tap_id("sr"); r.run(6); r.shot("12_scroll"); r.tap_id("aim"); r.run(6); r.shot("13_aim"); r.tap_id("tab:2"); n.poke(0x450, 255); n.poke(0x455, 255); r.tap_id("it:5"); r.run(6); r.shot("14_items"); r.tap_id("tab:3"); r.run(6); r.shot("15_record"); r.tap_id("hide"); r.tap_id("tab:0"); r.run(6); r.shot("16_hide"); r.tap_id("tab:3"); r.tap_id("hide"); r.tap_id("tab:0"); print(r.sheet("sheet_a", cols=5, scale=.55))
    def follow(goal, lim=14, pic=None):
        log = []
        for step in range(lim):
            d = D()
            if d["cur"] == goal: break
            if not d["way"]: log.append("道なし"); break
            to, k, x, y, i = d["way"][0]; a = d["cur"]; go(max(1, x - 1), y); n.poke(0x457, 0xFF); r.run(6)
            if pic is not None and step < 12: r.shot("%s_%02d" % (pic, step))
            if isinstance(k, str): log.append("%s %s" % (a + 1, k)); break
            for _ in range(8):          # ボンの爆発の所（$0260・$0262・$026E）を扉の前に書き，ゲームの「扉を開ける」処理（$B48E）を通す
                K = [int(v) for v in n.ram[0x250:0x260]]; T = [K[q] for q in range(0, 16, 4) if K[q] & 0x80 and K[q + 1] == x and K[q + 2] == y // 4]
                if not T or not T[0] & 5: break
                n.poke(0x260, x); n.poke(0x262, (y // 4 | 0x40) - 1); n.poke(0x26E, 0xFF); r.run(1); n.poke(0x26E, 0); r.run(12)
            for t in range(40):
                go(x, y); n.poke(0x457, 0xFF); n.hold(*([] if t % 3 == 0 else ["up"])); r.run(3)
                if m(0x148): break
            r.hold(); ok = m(0x148) > 0; n.poke(0x148, min(m(0x148), 20)); settle(); log.append("%d→%d %s" % (a + 1, D()["cur"] + 1, "OK" if ok and D()["cur"] == to else "NG（予定 %d，種類 %02X）" % (to + 1, k)))
            if not ok: break
        return log
    if "b" in part:
        start(); L = follow(99, pic="20"); print("FINAL まで", L, "着いた", D()["cur"] == 99); r.shot("21_final"); print(r.sheet("sheet_b", cols=5, scale=.5))
        good = bad = 0; BAD = []
        for g in (19, 51, 68, 30, 77, 12, 90, 60, 40, 85):
            start(); r.js("DS.dbg()"); r.tap_id("tab:1"); r.tap_id("look:%d" % g); r.tap_id("aim"); L = follow(g, 16); ok = m(0x192) == g or "%d→%d OK" % (0, 0) in L or any("→%d OK" % (g + 1) in q for q in L); good += ok; bad += not ok; print(g + 1, "面へ", L, "着いた" if ok else "×", flush=True)
        print("めざした面に着いた", good, "着かない", bad)
    if "c" in part:
        import importlib.util as iu, gamelib; here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here); import zones
        rom = gamelib.rom_bytes(r.g); prg = gamelib.prg(rom); T = np.stack(gamelib.chr_tiles(rom)); dd = []; i = 0x55E0
        while prg[i] != 0xFF: dd.append(list(prg[i:i + 4])); i += 4
        start(); ok = ng = 0; seen = set()
        for e, d in enumerate(dd):          # 100 のゾーン：着いた所の本物の画面と，組み立てた絵を比べる（人物・扉・字を除くため，合う点の割合で見る）
            if d[0] in seen: continue
            seen.add(d[0]); n.poke(0x194, 6); n.poke(0x457, 0xFF); n.poke(0x450, 0xFF); n.poke(0x196, e); n.poke(0x1C2, 0xFF); n.run(20); n.poke(0x148, 2)
            for _ in range(300):
                n.run(1)
                if m(0x148) == 0: break
            n.run(6); im, pal = zones.render(prg, T, d[0]); px = m(0x210) * 16 + (m(0x211) >> 4) - 128; w = pal[np.take(im, np.arange(px, px + 256) % 4096, axis=1)]; s = float((np.abs(n.frame.astype(int) - w).sum(2) < 12).mean()); ok += s > 0.8; ng += s <= 0.8
            if s <= 0.8: print("  合わない", d[0] + 1, round(s, 3))
        print("景色が合うゾーン", ok, "合わない", ng, "／", len(seen)); start()
        for k, e in enumerate((0x14, 0x49, 0x50, 0x90, 0x78)): warp(e); r.shot("30_z%d" % k)
        start(); n.poke(0x1D0, 0); n.poke(0x1D1, 5); n.poke(0x1D2, 0); r.run(6); r.shot("31_time"); n.poke(0x1D1, 0); n.poke(0x1D2, 2)
        for _ in range(200):
            r.run(6)
            if m(0x1C3): break
        r.run(12); r.shot("32_dead"); r.run(200); settle(); n.poke(0x194, 0); n.poke(0x1D0, 0); n.poke(0x1D1, 0); n.poke(0x1D2, 2); r.run(700); r.shot("33_over"); r.run(900); r.shot("34_after"); r.tap_id("tab:3"); r.run(6); r.shot("35_rec"); r.tap_id("tab:0")
        for _ in range(1500):
            r.run(6)
            if m(0x151): break
        r.run(200); r.shot("36_demo"); warp(0x29) if 0 else None; print(r.sheet("sheet_c", cols=5, scale=.5))
    print("訳し漏れ", r.missing()); r.close()
