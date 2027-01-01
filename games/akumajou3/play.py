"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py akumajou3 と bossrig.py）．  python3 games/akumajou3/play.py [en] [a b c d]"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "pacman")); sys.path.insert(0, HERE)
from rig import *
import scene
from scene import god
EN = "en" in sys.argv; r = Rig("akumajou3", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("ab"); E = "en_" if EN else ""; R = scene.rom()
def safe(_=None): god(n)
if __name__ == "__main__":
    if "a" in part:        # 手を加えない通し：題名 → 名前 → はじめ → やられる → ゲームオーバー → 合言葉 → 入れる画面
        r.run(503); r.press("start", 6, 100); r.shot(E + "01_title"); r.press("start", 6, 100); r.press("start", 6, 300); r.shot(E + "02_name"); r.press("a", 6, 100); r.press("start", 6, 200); r.shot(E + "03_story"); r.press("start", 6, 600); r.shot(E + "04_start"); r.hold("right"); r.run(100); n.pad = 0; r.press("b", 5, 40); r.shot(E + "05_candle"); print(r.dbg()["taken"])
        for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "1%d_tab" % t)
        r.tap_id("tab:0"); n.poke(0x37, 0); n.poke(0x48, 2); n.poke(0x7B, 1); n.poke(0x7C, 0); k = 0
        while n.ram[0x18] != 6 and k < 3000: r.run(30); k += 30
        r.run(200); r.shot(E + "20_over"); r.press("select"); r.press("start", 6, 300); r.shot(E + "21_pass"); print(r.dbg()["pw"]); r.press("start", 5, 300); r.press("start", 5, 200); r.press("select", 5, 20); r.press("start", 5, 250); r.press("a", 5, 30); r.press("start", 6, 250); r.shot(E + "22_enter"); print(r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:        # 15 の面
        scene.boot(n); S = n.save_state(); r.again = True
        for s in range(15):
            for b in ([1] if s == 0 else [0] if s in (1, 5, 11, 13) else [R.nsec[s] - 1] if s % 2 else [1]):
                n.load_state(S); scene.start(n, s, b); n.poke(0x48, s % 3 + 1); n.poke(0x82, s % 5 or 11); n.poke(0x4A, 64 - s * 4); r.again = True; r.run(30); r.shot(E + "3_st%02d" % s); r.tap_id("tab:1"); r.run(6); r.shot(E + "3_st%02d_map" % s); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_b", scale=.5, cols=6))
    if "c" in part:        # ボス（bossrig.py で作った場面）
        for k in (1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 19): r.load("boss%d" % k); r.run(60, each=safe); r.shot(E + "4_boss%02d" % k)
        r.load("drac"); r.run(30, each=safe); r.shot(E + "4_boss13"); print(r.sheet(E + "sheet_c", scale=.5, cols=6))
        import bossrig; r.load("boss1"); h = 64; run0 = type(n).run; out = []          # 本当に戦わせて「あと何発」が減るのを見る
        def run(m=1):
            global h
            run0(n, m)
            if n.frames % 6 == 0: r.feed(1)
            if int(n.ram[0x4B]) < h and n.frames % 6 == 0: h = int(n.ram[0x4B]); q = r.dbg(); out.append((h, round(q["per"] and h / q["per"], 1))); len(out) == 4 and r.shot(E + "4_fight")
        n.run = run; print("戦い", bossrig.fight(n, 1, 1500)); del n.run; print("体力と あと何発", out)
    if "d" in part:        # 縦の部屋，分かれ道の説明，ヒント
        scene.boot(n); S = n.save_state()
        for i, t in enumerate(((0, 1, 1, 120, 300), (4, 1, 1, 120, 500), (13, 2, 1, 120, 500), (14, 0, 1, 120, 600), (2, 2, 0, 180, 160), (10, 6, 1, 120, 500))):
            x, y = t[3], R.floor(*t); n.load_state(S); scene.go(n, *t[:4], y, R=R, wait=60, step=god); r.again = True; r.run(30, each=safe); r.shot(E + "5_v%d" % i); r.tap_id("tab:1"); r.run(6, each=safe); r.shot(E + "5_v%d_map" % i); r.tap_id("tab:0")
        r.tap_id("tab:2")
        for i in (0, 2, 7, 10): r.tap_id("n:%d" % i); r.run(6, each=safe); r.shot(E + "6_n%d" % i); [r.tap_id("hint") for _ in range(1 + i % 3)]; r.run(6, each=safe); r.shot(E + "6_n%d_hint" % i)
        r.tap_id("tab:3")
        for i in range(4): r.tap_id("who:%d" % i); r.run(6, each=safe); r.shot(E + "7_who%d" % i)
        print(r.sheet(E + "sheet_d", scale=.5, cols=6))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
