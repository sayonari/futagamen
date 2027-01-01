"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py ff3）．  python3 games/ff3/play.py [en] [a b c d]
  a＝手を加えない（起動 → 名前 → はじめの洞窟 → 戦い → 宝箱）  b＝いろいろな町と洞窟（$0700 の行き先を書き，入口を踏んだことにする）  c＝世界の地図と，話の印ごとの目当て  d＝戦い・全滅・ジョブ"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
EN = "en" in sys.argv; r = Rig("ff3", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcde"] or list("abcd"); E = "en_" if EN else ""
def m(a): return int(n.ram[a])
def warp(mm, w=0, wait=300):
    n.poke(0x78, w)
    for a in range(0x700, 0x710): n.poke(a, mm)
    n.poke(0x45, 0); n.poke(0xAB, 0x80); r.run(wait)
def out(e=3): n.poke(0x730, e); n.poke(0xAB, 0xC0); r.run(300)
def begin():
    """起動 → ニューゲーム → 4人の名前（ちがう字を1つずつ）→ はじめの場面"""
    n.lib.retro_reset(); r.run(200)
    for _ in range(40):
        r.press("a", 4, 34)
        if m(0x2D) == 0 and int(n.frame[60:110, 60:200].mean()) > 40 and _ > 24: break
    for i in range(12):
        r.press("right", 4, 14); r.press("a", 4, 20); r.press("start", 5, 80)
        if m(0x2D) == 1 and m(0x37) == 0: break
if __name__ == "__main__":
    if "a" in part:
        r.run(300); r.shot(E + "01_boot"); begin(); r.shot(E + "02_first"); k = 0
        while m(0x101) != 0x57 and k < 90: r.press("a", 5, 60); k += 1; (k == 12) and r.shot(E + "02_talk")
        r.run(200); r.shot(E + "03_battle"); k = 0
        while m(0x101) == 0x57 and k < 200: r.press("a", 5, 30); k += 1; (k == 30) and r.shot(E + "04_battle2")
        r.run(200); [r.press("a", 5, 60) for _ in range(4)]; r.run(60); r.shot(E + "05_cave"); r.save("play"); print("場面", r.dbg()["map"], r.dbg()["pos"], r.dbg()["chest"])
        for d, f in (("up", 200), ("left", 60), ("up", 60)): r.hold(d); r.run(f)
        n.pad = 0; r.run(20); r.shot(E + "06_walk")
        r.tap_id("peek"); r.run(6); r.shot(E + "07_peek"); r.tap_id("zoom"); r.run(6); r.shot(E + "07_zoom"); r.tap_id("zoom"); r.tap_id("peek")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "1%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:
        for mm, w in ((0x72, 0), (0x12, 0), (0x0A, 0), (0x67, 0), (0x2B, 0), (0x7C, 0), (0x33, 0), (0x55, 0), (0x4E, 0), (0x6B, 0), (0x43, 2), (0x00, 3), (0x16, 3), (0x39, 3), (0x7A, 4), (0x89, 3), (0xBB, 3), (0xCD, 3)):
            r.load("play"); warp(mm, w); r.run(120); r.shot(E + "2_m%d%02x" % (w, mm))
        print(r.sheet(E + "sheet_b", scale=.45, cols=6))
    if "c" in part:
        for i, (b, w, c) in enumerate(((None, 0, 0), (0x08, 0, 1), (0x13, 0, 1), (0x18, 0, 1), (0x04, 0, 2), (0x0A, 3, 3), (0x41, 3, 3), (0x2B, 3, 3), (0x07, 4, 3), (0x44, 3, 3), (0x0B, 3, 4), (0x46, 3, 5))):
            r.load("play"); n.poke(0x78, w)
            if b is not None: a = 0x6020 + (b >> 3); n.wpoke(a, int(n.peek(a)[0]) | 1 << (b & 7)); [n.wpoke(0x6021, int(n.peek(0x6021)[0]) | 1 << k) for k in range(c)]
            out(); r.run(60); r.shot(E + "3_w%02d" % i); r.tap_id("tab:3"); r.run(6); print(i, "目当て", r.dbg()["goal"])
            for q in range(1, 4): r.tap_id("hint:%d" % q); r.run(3)
            r.shot(E + "3_g%02d" % i); r.tap_id("tab:0"); r.run(6); r.shot(E + "3_h%02d" % i); (i % 4 == 1) and (r.tap_id("zoom"), r.run(6), r.shot(E + "3_z%02da" % i), r.tap_id("zoom"), r.run(6), r.shot(E + "3_z%02db" % i), r.tap_id("zoom"))
        print(r.sheet(E + "sheet_c", scale=.45, cols=6))
    if "d" in part:        # 敵の弱点（戦いの敵の番号を変えて），全滅 → 題名，ジョブ
        for i, (b, w) in enumerate(((0x01, 0), (0x30, 0), (0x55, 0), (0x57, 0), (0x69, 0), (0x80, 1), (0x91, 1), (0x73, 1))):
            r.load("play"); n.poke(0x6A, b); n.poke(0x78, w); n.poke(0xAB, 0x20); r.run(420); [r.press("a", 5, 30) for _ in range(4)]; r.shot(E + "4_b%02x" % b); print("%02x" % b, [(q["id"], q["hp"], "%02x" % q["weak"], "%02x" % q["abs"]) for q in r.dbg()["foes"]])
        r.load("play"); n.wpoke(0x6021, 0x1F); n.wpoke(0x601B, 40); n.wpoke(0x6101, 20); [n.wpoke(0x6100 + 64 * k, j) for k, j in enumerate((7, 3, 4, 11))]; [n.wpoke(0x6110 + 64 * k, 9 * k + 3) for k in range(4)]; [n.wpoke(0x6111 + 64 * k, 23 * k + 8) for k in range(4)]; r.run(12); r.tap_id("tab:2"); r.run(6); r.shot(E + "4_job0"); r.tap_id("who:1"); r.tap_id("job:19"); r.run(6); r.shot(E + "4_job1"); r.tap_id("tab:0")
        r.load("play"); [n.wpoke(0x610C + 64 * k, 1) for k in range(4)]; n.poke(0x6A, 0x69); n.poke(0xAB, 0x20); r.run(400); k = 0
        while m(0x101) == 0x57 and k < 300: r.press("a", 5, 30); k += 1; (k == 20) and r.shot(E + "4_dying")
        r.run(300); r.shot(E + "4_over"); print("全滅のあと", hex(m(0x101)), m(0x37), k); print(r.sheet(E + "sheet_d", scale=.5, cols=6))
    if "e" in part:        # 世界の地図でセーブ → リセット → つづきから．弱点の札と，戦いの途中の HP
        r.load("play"); out(); r.press("start", 5, 90)
        for _ in range(6): r.press("down", 5, 20)
        r.press("a", 5, 90); r.press("a", 5, 90); r.press("a", 5, 120); r.shot(E + "5_save"); n.lib.retro_reset(); r.run(300); r.shot(E + "5_title"); r.press("down", 5, 30); r.press("a", 5, 30); r.run(200); r.shot(E + "5_cont"); print("つづきから", r.dbg()["field"], r.dbg()["pos"])
        for b in (0x05, 0x0A, 0x1F, 0x28, 0x50, 0x52, 0x53):
            r.load("play"); n.poke(0x6A, b); n.poke(0xAB, 0x20); r.run(420); [r.press("a", 5, 30) for _ in range(10)]; print("%02x" % b, [(q["id"], q["hp"], q["mx"], "弱%02x" % q["weak"], "強%02x" % q["abs"], q["eat"]) for q in r.dbg()["foes"]]); r.shot(E + "5_b%02x" % b)
        print(r.sheet(E + "sheet_e", scale=.5, cols=5))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
