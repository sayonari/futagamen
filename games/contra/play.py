"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py contra，scene.py，bossrig.py）．  python3 games/contra/play.py [en] [a b c d]
  a 手を加えない通し（題名 → 話 → 1面 → たおれる → ゲームオーバー）  b 8 つの面の はじめと 途中  c ボス  d 練習の設定"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "pacman")); sys.path.insert(0, HERE)
from rig import *
import scene, bossrig
EN = "en" in sys.argv; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd"); E = "en_" if EN else ""
def safe(r): scene.god(r.n)
if __name__ == "__main__":
    r = Rig("contra", "lang=en" if EN else ""); n = r.n
    if "a" in part:
        r.run(260); r.shot(E + "a1_title"); r.press("start", 5, 200); r.shot(E + "a2_story"); k = 0
        while n.ram[0x2C] != 4 and k < 40: r.press("start", 5, 55); k += 1
        r.run(100); r.shot(E + "a3_start")
        for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "a4_tab%d" % t)
        r.tap_id("tab:0"); r.hold("right", "b"); k = 0
        while n.ram[0x90] == 1 and k < 2000: r.run(6); k += 6
        r.run(30); r.shot(E + "a5_dead"); print(r.dbg()["d"]); r.n.pad = 0; r.run(200); r.shot(E + "a6_again"); n.poke(0x32, 0); r.hold("right"); k = 0
        while n.ram[0x2C] == 4 and k < 2000: r.run(30); k += 30
        n.pad = 0; r.run(160); r.shot(E + "a7_over"); r.press("start", 5, 40); r.shot(E + "a8_map"); print(r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:
        if not n.frames: n.run(3)
        for lv in range(1, 9):
            scene.stage(n, lv); r.again = True; r.run(60, each=safe); r.shot(E + "b%d_0" % lv)
            def e(m, f):
                if f % 6 == 0: r.feed(1)
            bossrig.drive(n, lv, 700 if lv not in (2, 4) else 420, e); r.run(6, each=safe); r.shot(E + "b%d_1" % lv); r.tap_id("tab:1"); r.run(6, each=safe); r.shot(E + "b%d_2" % lv); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_b", scale=.5, cols=6))
    if "c" in part:
        for lv in range(1, 9):
            r.load("boss%d" % lv); r.run(60, each=safe); r.shot(E + "c%d_0" % lv); r.tap_id("tab:2"); r.run(6, each=safe); r.shot(E + "c%d_1" % lv); [r.tap_id("hint") for _ in range(lv % 3 + 1)]; r.shot(E + "c%d_2" % lv); r.tap_id("tab:0"); print(lv, r.dbg()["coach"], [(q["n"], q["h"]) for q in (r.dbg()["boss"] or {"T": []})["T"]])
        print(r.sheet(E + "sheet_c", scale=.5, cols=6))
    if "d" in part:          # 練習の設定と，基地のボスの 2 段目
        r.load("lv1"); r.run(30, each=safe); r.tap_id("tab:3"); r.tap_id("w:3"); r.tap_id("eq:3"); r.run(6); print("持ちかえ", hex(n.ram[0xAA])); r.tap_id("rap"); r.run(6); print("R", hex(n.ram[0xAA])); r.shot(E + "d0_equip")
        r.tap_id("tab:4"); r.tap_id("tg:keep"); r.tap_id("tg:life"); [r.tap_id("from:1") for _ in range(3)]; r.shot(E + "d1_set"); r.tap_id("tab:0"); n.poke(0x32, 1); n.poke(0xB0, 0); n.poke(0xAE, 0); r.hold("right"); k = 0
        while n.ram[0x90] == 1 and k < 2000: r.run(6); k += 6
        n.pad = 0; r.run(30); r.shot(E + "d2_dead"); L = []
        for _ in range(60):
            r.run(6); L.append((int(n.ram[0x90]), hex(n.ram[0xAA]), int(n.ram[0x32])))
        print("たおれたあと", L[0], L[-1]); r.shot(E + "d3_back"); print([a for a in r.log][-6:])
        n.lib.retro_reset(); r.again = True; r.run(260); r.press("start", 5, 180); r.shot(E + "d4_from"); k = 0
        while n.ram[0x2C] != 4 and k < 40: r.press("start", 5, 55); k += 1
        r.run(60); r.shot(E + "d5_lv4"); print("はじまった面", n.ram[0x30] + 1)
        for lv in (2, 4):
            r.load("boss%d" % lv); k = 0; n.poke(0xAA, 0x13)
            def e(q):
                m = q.n.ram; safe(q)
                for i, t, h, x, y, _ in bossrig.foes(q.n):
                    if t in (8, 0x0A) and 1 < h < 0xF0: q.n.poke(0x578 + i, 1)
                f = n.frames; T = [a for a in bossrig.foes(q.n) if a[1] in (8, 0x0A, 0x10, 0x1C)]; d = (T[f // 90 % len(T)][3] if T else 128) - int(m[0x334]); q.n.hold(*((["b"] if f % 6 < 3 else []) + (["up"] if f // 20 % 2 else []) + (["right"] if d > 6 else ["left"] if d < -6 else [])))
            while k < 3000 and not (any(q[1] == (0x10 if lv == 2 else 0x1C) for q in bossrig.foes(n)) and not any(q[1] == 0x0A and q[2] for q in bossrig.foes(n))): r.run(6, each=e); k += 6
            H = [];
            for j in range(70):
                r.run(12, each=e); b = r.dbg()["boss"]; H.append([q["h"] for q in b["T"]] if b else None)
                if j == 6: r.shot(E + "d6_boss%d" % lv); r.tap_id("tab:2"); r.shot(E + "d6_boss%d_b" % lv); r.tap_id("tab:0")
            n.pad = 0; print("面", lv, k, H); r.shot(E + "d7_boss%d" % lv)
        print(r.sheet(E + "sheet_d", scale=.5, cols=6))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
