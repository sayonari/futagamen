"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py getsufuuma と bossrig.py）．  python3 games/getsufuuma/play.py [en] [a b c d]"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "pacman")); sys.path.insert(0, HERE)
from rig import *
import scene, bossrig
from scene import put
BK = next((int(a[1]) for a in sys.argv[1:] if a[0] == "b" and a[1:].isdigit()), None)
if BK is not None: import nesrun; nesrun.default_rom = lambda g: bossrig.rom_path(BK)      # 魔神の場面は，写しの ROM で作ってある
EN = "en" in sys.argv; r = Rig("getsufuuma", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in ("a", "b", "c", "d")]; E = "en_" if EN else ""; R = scene.R0; EV = R.events()
def ev(t, a, f=None): return next(e for e in EV if e[2] == t and e[4] & 31 == a and (f is None or e[3] == f))
def stuff(ken=20, w=0x81, i=0x41, s=0, f=0, m=350): put(n, (0x7D2, ken), (0x7D9, w), (0x7DA, i), (0x7EF, s), (0x7F0, f), (0x7E8, m), (0x7E9, m >> 8))
if __name__ == "__main__":
    if BK is not None: r.load("bossf%d" % BK); stuff(20, 0xD1, 0x51, BK, BK + 1); r.run(60, each=lambda q: bossrig.god(n)); r.shot(E + "5_boss%d" % BK); bossrig.weapon(n, 3); r.again = True; r.run(240, each=lambda q: (bossrig.god(n), r.hold(*(["b"] if n.frames % 20 < 4 else [])))); r.shot(E + "5_boss%d_hit" % BK); print(r.dbg()["hit"])
    if "a" in part:        # 手を加えない通し：題名 → はじめ → 歩く → 店 → やられる → 呪文
        r.run(203); r.shot(E + "00_story"); r.press("start", 5, 100); r.shot(E + "01_title"); r.press("start", 5, 900); [r.press("start", 5, 60) for _ in range(6)]; r.run(200); r.shot(E + "02_start"); r.hold("down"); r.run(60); n.pad = 0; r.shot(E + "03_walk")
        for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "1%d_tab" % t)
        r.tap_id("tab:1"); [r.tap_id("hint") for _ in range(3)]; r.run(6); r.shot(E + "15_hint3"); r.tap_id("hint"); r.run(6); r.shot(E + "16_route"); r.tap_id("tab:0"); r.run(6); r.shot(E + "17_route"); print(r.dbg()["legs"])
        scene.event(n, ev(0, 2, 0), 300); r.run(12); put(n, (0x7EE, 1))
        for _ in range(80):
            r.hold("right"); r.run(18, each=lambda q: put(n, (0x7D3, 0)))
            if n.ram[0xEC] != 1: break
        n.pad = 0; r.shot(E + "18_dead"); r.run(500); r.shot(E + "19_over"); r.press("select"); r.press("start", 6, 200); r.shot(E + "20_pw"); print(r.dbg()["pw"]); r.press("start", 6, 400); r.press("start", 6, 100); r.tap_id("tab:0"); r.run(6); r.shot(E + "21_after"); r.press("select"); r.press("start", 6, 200); r.shot(E + "22_enter"); print([int(v) for v in n.ram[0xEC:0xEE]], r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:        # 店・ほこら・アクション面
        scene.boot(n); S = n.save_state()
        for a in (0, 3, 6, 7, 8): n.load_state(S); stuff(m=300); scene.event(n, ev(3, a), 250); r.again = True; r.run(12); r.shot(E + "3_shop%d" % a)
        for a in (3, 11, 0): n.load_state(S); stuff(); scene.event(n, ev(4, a), 250); r.again = True; r.run(12); r.shot(E + "3_hokora%d" % a)
        for f, d in ((0, 1), (0, 3), (1, 0), (1, 6), (2, 2), (2, 8), (3, 4), (3, 9)): n.load_state(S); stuff(20, 0x81 if f else 1); e = ev(0, d, f); scene.event(n, [*e[:4], e[4] & 31, e[5]], 300); r.again = True; r.run(40); r.hold("right"); r.run(60); n.pad = 0; r.shot(E + "3_st%d_%02d" % (f, d))
        print(r.sheet(E + "sheet_b", scale=.5, cols=6))
    if "c" in part:        # 迷宮と世界の各地
        scene.boot(n); S = n.save_state()
        for k, x, y, d in ((0, 1, 1, 2), (0, 5, 3, 0), (0, 22, 16, 1), (1, 1, 1, 2), (1, 14, 8, 1), (2, 1, 1, 1), (2, 27, 5, 2)): n.load_state(S); stuff(s=k, f=k + 1); scene.maze(n, k, x, y, d, 250); r.again = True; r.run(30); r.shot(E + "4_mz%d_%d" % (k, x)); r.tap_id("tab:2"); r.run(6); r.shot(E + "4_mz%d_%d_all" % (k, x)); r.tap_id("tab:0")
        for s, f, x, y in ((0, 1, 110, 80), (1, 1, 60, 86), (1, 2, 30, 70), (2, 2, 80, 46), (2, 3, 105, 26), (3, 3, 53, 124)):
            n.load_state(S); stuff(40, 0xD1 | s, 0x5D, s, f); scene.world(n, x, y); r.again = True; r.run(30); r.tap_id("tab:1"); [r.tap_id("hint") for _ in range(4)]; r.run(6); r.shot(E + "6_w%d%d" % (s, f)); r.tap_id("tab:0"); r.run(6); r.shot(E + "6_w%d%d_now" % (s, f)); print(s, f, {k: v for k, v in r.dbg().items() if k in ("legs", "none", "len", "pos", "next")}); r.tap_id("hint")
        r.tap_id("tab:3"); r.run(6); r.shot(E + "7_goods"); print(r.sheet(E + "sheet_c", scale=.5, cols=6))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
