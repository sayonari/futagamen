"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py akumajou と bossrig.py）．  python3 games/akumajou/play.py [en] [a b c]"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
from bossrig import goto, patched
if "c" in sys.argv:        # ボスの場面は，ボスの部屋の近くから始まる写しの ROM で作ってある
    sys.path.insert(0, os.path.join(R, "tools")); import nesrun; nesrun.default_rom = lambda g: patched()
EN = "en" in sys.argv; r = Rig("akumajou", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcde"] or list("ab"); E = "en_" if EN else ""
def m(a): return int(n.ram[a])
def safe(_=None): n.poke(0x45, 64)
def begin(easy=False):
    n.lib.retro_reset(); r.run(300); (easy and r.press("select", 6, 30)); r.press("start"); r.run(900)
if __name__ == "__main__":
    if "a" in part:
        r.run(300); r.shot(E + "01_title"); r.press("start"); r.run(300); r.shot(E + "02_open"); r.run(620); r.shot(E + "03_start"); r.hold("right"); r.run(40); n.pad = 0; r.press("b", 4, 20); r.shot(E + "04_candle"); r.save("p1")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "1%d_tab" % t)
        print(r.sheet(E + "sheet_a", scale=.6))
    if "b" in part:
        r.load("p1"); base = n.save_state()
        for s in range(1, 19):
            n.load_state(base); goto(n, s); n.poke(0x70, s % 3); n.poke(0x15B, (8, 9, 11, 13, 15, 0)[s % 6]); n.poke(0x71, s * 2); n.poke(0x79, s % 11); r.run(40, each=safe); r.shot(E + "2_st%02d" % s); r.tap_id("tab:1"); r.run(6, each=safe); r.shot(E + "2_st%02d_map" % s); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_b", scale=.5, cols=6))
    if "c" in part:
        for s in (3, 6, 9, 12, 15, 18, 19):
            r.load("boss%d" % s + ("e" if s == 9 else "")); n.poke(0x15B, 11); r.run(20, each=safe); r.shot(E + "3_boss%02d" % s)
        r.tap_id("tab:2"); r.run(6); r.shot(E + "3_bosstab"); r.tap_id("tab:0"); print(r.sheet(E + "sheet_c", scale=.5, cols=4))
    if "d" in part:        # 通し（手を加えない）：はじめから歩いて城に入り，やられて，ゲームオーバー，続きから．デモ
        begin(); k = 0
        while m(0x28) == 0 and k < 1500: r.hold("right"); r.run(30); r.hold("right", "b"); r.run(6); k += 36
        r.run(200); r.shot(E + "40_walk_in"); print("城に入った 面", m(0x28), "むち", m(0x70), "ハート", m(0x71)); seen = set(); k = 0
        while m(0x18) != 13 and k < 20000:
            r.hold(*(["right"] if k % 600 < 400 else [])); r.run(12); k += 12
            if (m(0x18), m(0x2A)) not in seen: seen.add((m(0x18), m(0x2A))); r.run(12); r.shot(E + "41_mode%02d_%d" % (m(0x18), m(0x2A)))
        n.pad = 0; r.run(30); r.shot(E + "42_over"); r.press("start"); r.run(500); r.shot(E + "43_continue"); n.lib.retro_reset(); r.run(2300); r.shot(E + "44_demo"); begin(True); r.shot(E + "45_easy"); print("やさしい", m(0x1C) & 1, r.sheet(E + "sheet_d", scale=.5, cols=6))
    if "e" in part:        # サブウェポンを戻す：拾ったことのある物だけ．そのあと実際に投げる
        r.load("p1"); r.tap_id("w:3"); r.run(6); print("まだ拾っていない聖水 →", m(0x15B)); ng = 0; N = 0
        for w, i in ((8, 0), (9, 1), (13, 2), (11, 3), (15, 4)):
            r.load("p1"); n.poke(0x15B, w); n.poke(0x71, 50); r.run(12); o = 11 if w != 11 else 8; n.poke(0x15B, o); r.run(12 + N % 5); k0 = len(r.log); r.tap_id("w:%d" % i); r.run(6); r.shot(E + "50_back%d" % w); h = m(0x71)
            n.hold("up", "b"); r.run(6); n.pad = 0; r.run(6); t = [(hex(m(0x434 + j) & 127), m(0x584 + j)) for j in range(20, 23) if m(0x434 + j)]; r.run(200); ok = m(0x15B) == w and m(0x18) == 5 and m(0x71) < h; ng += not ok; N += 1; print(w, "書いた物", r.log[k0:], "投げた", t, "ハート", h, "→", m(0x71), "よし" if ok else "だめ")
        import random; random.seed(1)
        for j in range(80):        # いろいろな瞬間（投げている最中，ジャンプ，当たった直後，やられる所）
            r.load("p1"); n.poke(0x15B, 8); n.poke(0x71, 50); n.poke(0x45, 8 if j % 3 == 0 else 64); r.run(12); n.poke(0x15B, 11); r.hold("right", *random.choice([["b"], ["a"], ["up", "b"], ["down"]])); r.run(random.randrange(60)); n.pad = 0; r.tap_id("w:0"); r.run(6); r.hold("up", "b"); r.run(20); n.pad = 0; r.run(300); bad = m(0x18) not in (5, 6, 12, 13, 10, 8, 9) or m(0x15B) not in (0, 8, 11); ng += bad
        print("80 通り・5種のうち だめ", ng); print(r.sheet(E + "sheet_e", scale=.5, cols=5))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
