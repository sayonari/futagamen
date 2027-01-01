"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py contraspirits，states.py，bossrig.py）．  python3 games/contraspirits/play.py [en] [a b c d]
  a 手を加えない通し（題名 → 1面 → たおれる）  b 横の面の途中  c 見下ろしの面（自動で道案内どおりに歩く）  d ボス  e 練習の設定"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "pacman")); sys.path.insert(0, HERE)
from rig import *
import states, bossrig
from states import w, pw, god
EN = "en" in sys.argv; part = [a for a in sys.argv[1:] if a in "abcde"] or list("abcde"); E = "en_" if EN else ""
def safe(r): god(r.n)
def tabs(r, name):
    for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot(name + "_t%d" % t)
    r.tap_id("tab:0")
if __name__ == "__main__":
    r = Rig("contraspirits", "lang=en" if EN else ""); n = r.n
    if "a" in part:
        r.run(900); r.shot(E + "a0_open"); states.get(n, "title"); r.again = True; r.run(12); r.shot(E + "a1_title"); r.press("start", 5, 60); k = 0; r.shot(E + "a2_go")
        while w(n, 0x32) != 9 and k < 1500: r.run(30); k += 30
        r.run(400); r.shot(E + "a3_start"); tabs(r, E + "a4"); r.hold("right", "y"); k = 0
        while w(n, 0x212) not in (7, 8) and k < 3000: r.run(6); k += 6
        r.run(18); r.shot(E + "a5_dead"); print(r.dbg()["d"]); n.pad = 0; r.run(260); r.shot(E + "a6_again"); print(r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:
        for nm in ("pg1_4", "pg1_9", "pg1_14", "ck1", "pg3_2", "pg3_10", "pg3_17", "pg3_21", "pg6_1", "pg6_5", "pg6_13", "s4_4", "s4_10", "s4_12", "s4_19", "s4_24"):
            if not os.path.exists(states.path(nm)): print("場面が無い", nm); continue
            r.load(nm); r.hold("right", "y"); r.run(40, each=safe); n.pad = 0; r.shot(E + "b_" + nm); r.tap_id("tab:1"); r.run(6, each=safe); r.shot(E + "b_" + nm + "_map"); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_b", scale=.5, cols=8))
    if "c" in part:          # 道案内どおりに歩かせて，目標まで行けるかを見る
        for s in (2, 5):
            r.load("st%d" % s); r.run(30); r.shot(E + "c%d_0" % s); k = 0
            while (w(n, 0x1E42) != 3 or w(n, 0xED2) == 0) and k < 1500: r.press("y", 4, 26); k += 30
            r.run(60, each=safe); r.shot(E + "c%d_1" % s); hit = []; f = 0; still = 0
            while f < 9000 and w(n, 0x1E42) == 3:
                q = r.dbg()["r"]; left = sum(w(n, 0xAC6 + i * 64) < 1000 and w(n, 0xAD0 + i * 64) > 0 for i in range(5))
                if not hit or hit[-1][1] != left: hit.append((f, left)); r.shot(E + "c%d_t%d" % (s, left))
                b = []
                if q:
                    a = q["a"]; b = ["y"]; near = q["d"] < 3; off = (a + 128) % 256 - 128
                    if abs(off) > 10: b.append("r" if off > 0 else "l")
                    if abs(off) < 40 and not near: b.append("up")
                r.hold(*b); r.run(6, each=safe); f += 6
            n.pad = 0; print("面", s, "目標の残り（コマ, 数）", hit, "段階", w(n, 0x1E42)); r.run(30, each=safe); r.shot(E + "c%d_end" % s)
        print(r.sheet(E + "sheet_c", scale=.5, cols=8))
    if "d" in part:
        for nm in ("boss1_8", "boss1_17", "boss1_27", "ck2", "boss3_8", "boss3_11", "boss3_15", "boss3_25", "s4_14", "s4_21", "s4_26", "ck5", "boss6_3", "boss6_9", "boss6_11", "boss6_13", "boss6_15"):
            if not os.path.exists(states.path(nm)): print("場面が無い", nm); continue
            r.load(nm); r.run(150 if nm[0] == "c" else 40, each=safe); r.shot(E + "d_" + nm); q = r.dbg(); print(nm, q["coach"], q["boss"] and (q["boss"]["k"], [(t["n"], t["h"], t["shut"]) for t in q["boss"]["T"]])); r.tap_id("tab:2"); r.run(6, each=safe); r.shot(E + "d_" + nm + "_b"); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_d", scale=.5, cols=8))
    if "e" in part:
        r.load("st1"); r.run(30, each=safe); r.tap_id("tab:3"); r.tap_id("w:2"); r.tap_id("eq:0"); r.run(6); r.tap_id("w:5"); r.tap_id("eq:1"); r.run(30); print("持ちかえ", w(n, 0x1F84), w(n, 0x1F86)); r.shot(E + "e0_equip"); r.tap_id("tab:4"); r.tap_id("tg:keep"); r.tap_id("tg:life"); [r.tap_id("from:1") for _ in range(3)]; r.shot(E + "e1_set"); r.tap_id("tab:0"); pw(n, 0x1F88, 0); pw(n, 0x1F8A, 3); r.hold("right", "y"); k = 0
        while w(n, 0x212) not in (7, 8) and k < 3000: r.run(6); k += 6
        n.pad = 0; L = []
        for _ in range(70): r.run(6); L.append((w(n, 0x212), w(n, 0x1F84), w(n, 0x1F86), w(n, 0x1F8A)))
        print("たおれたあと", L[0], L[20], L[-1]); r.shot(E + "e2_back"); print(r.log[-6:]); states.get(n, "title"); r.again = True; r.run(12); r.press("start", 5, 100); r.shot(E + "e3_select"); print("場面", w(n, 0x32), "面", w(n, 0x86)); r.press("start", 5, 60); k = 0
        while w(n, 0x32) != 9 and k < 1500: r.run(30); k += 30
        r.run(300); r.shot(E + "e4_from"); print("はじまった面", w(n, 0x86)); print(r.sheet(E + "sheet_e", scale=.5, cols=6))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
