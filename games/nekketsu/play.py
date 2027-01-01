"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py nekketsu）．  python3 games/nekketsu/play.py [en] [a b c d]"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
EN = "en" in sys.argv; r = Rig("nekketsu", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcde"] or list("abcd"); E = "en_" if EN else ""
def m(a): return int(n.ram[a])
def hp(_=None): n.poke(0x4BF, m(0x4C3))
def begin():
    """題名 → はじめの場面（手を加えない）"""
    n.lib.retro_reset(); r.run(200)
    for k in range(7): r.press("start", 5, 60); (k == 4 and r.run(200))
    r.run(300)
def warp(e, wait=200):
    """入口 e へ飛ぶ（やられて戻されるときの処理と同じ書き方 $F47A〜）"""
    for a, v in ((0x46, e), (0x36, 0x80), (0x37, 0x80), (0x3E, m(0x3E) & 0xFB | 0x43)): n.poke(a, v)
    r.run(wait, each=hp)
def walk(x, y, T=900):
    for _ in range(T):
        px, py = m(0x83) + 256 * m(0x8C), m(0x9E); k = []
        if abs(px - x) > 3: k = ["right" if px < x else "left"]
        elif abs(py - y) > 2: k = ["up" if py < y else "down"]
        else: break
        r.hold(*k); n.run(1); hp()
    n.pad = 0; r.feed(); return px, py
def enter(area, x):
    n.poke(0x46, area); warp(area); walk(x, 0x60); r.hold("up"); r.run(60, each=hp); n.pad = 0; r.run(500)
if __name__ == "__main__":
    if "a" in part:        # 手を加えない：題名 → はじまり → 歩いて 2 つ先の商店街まで
        r.run(200); r.shot(E + "01_title"); begin(); r.shot(E + "02_start"); r.save("p0"); k = 0
        while m(0x42) < 2 and k < 6000 and m(0x4BF): r.hold(*(["right"] if k % 60 < 48 else ["right", "a"]) if m(0x42) != 1 or m(0x83) + 256 * m(0x8C) < 455 else ["up"]); r.run(6); k += 6; (k in (600, 1500)) and r.shot(E + "03_walk%d" % k)
        n.pad = 0; r.run(200); r.shot(E + "04_area%d" % m(0x42)); print("着いた場所", m(0x42), "体力", m(0x4BF), "コマ", k); r.save("p2")
        for t in (1, 2, 3, 4): r.tap_id("tab:%d" % t); r.run(6); r.shot(E + "1%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet(E + "sheet_a", scale=.6))
    if "b" in part:
        for e in range(35):
            r.load("p0"); n.poke(0x45, 0x40 if e > 11 else 0); warp(e, 160); r.shot(E + "2_area%02d" % e)
            if e in (6, 14, 28): r.tap_id("tab:1"); r.run(6); r.shot(E + "2_area%02d_map" % e); r.tap_id("tab:0")
        print(r.sheet(E + "sheet_b", scale=.4, cols=8))
    if "c" in part:        # 店に入って買い，食べる．満タンで食べて上限がのびるか．合言葉の控え
        r.load("p0"); n.poke(0x4C8, 0x50); enter(2, 0xBD); r.shot(E + "30_shop"); print("店", r.dbg()["shop"], "お金", r.dbg()["money"]); r.press("down", 6, 20); r.press("a", 6, 200); r.press("a", 6, 200); r.shot(E + "31_bought"); print("お金", r.dbg()["money"], r.dbg()["bag"])
        for k in range(7): r.press("down", 6, 10)
        r.press("a", 6, 500); r.shot(E + "32_bag"); s0 = m(0x4AF), m(0x4BF), m(0x4C3); r.press("start", 5, 120); r.press("a", 6, 200); r.press("a", 6, 200); [r.press("a", 6, 150) for _ in range(5)]; r.run(200); print("くろわっさんの前後（すばやさ，体力，上限）", s0, (m(0x4AF), m(0x4BF), m(0x4C3))); r.shot(E + "33_ate")
        r.load("p0"); n.poke(0x64D, 0x1A); s0 = m(0x4BF), m(0x4C3); r.press("start", 5, 120); r.press("a", 6, 200); r.press("a", 6, 200); [r.press("a", 6, 150) for _ in range(5)]; print("まんたんで +80 を食べた", s0, (m(0x4BF), m(0x4C3)))
        r.load("p0"); r.run(30); r.press("start", 5, 120); r.press("right", 6, 20); r.press("a", 6, 400); r.shot(E + "34_password"); r.tap_id("tab:4"); r.run(12); r.shot(E + "35_memo"); print(r.dbg()["pw"]); r.tap_id("tab:0")
        r.load("p0"); n.poke(0x4DF, 5); n.poke(0x64D, 0xAF); n.poke(0x64E, 0xB1); n.poke(0x64F, 0x30); r.run(12); r.shot(E + "36_books"); r.tap_id("tab:4"); r.run(6); r.shot(E + "37_waza"); r.tap_id("tab:0")
        r.tap_id("tab:2"); r.tap_id("tw:7"); r.run(6); r.shot(E + "38_secret0"); r.tap_id("secret"); r.run(6); r.shot(E + "38_secret1"); r.tap_id("tw:3"); r.tap_id("sh:0"); r.run(6); r.shot(E + "38_shoes"); r.tap_id("tab:0"); r.load("p0"); enter(14, 168); r.shot(E + "39_hidden"); print("かくれた店", r.dbg()["shop"]); print(r.sheet(E + "sheet_c", scale=.5, cols=6))
    if "e" in part:        # 合言葉で再開した場面（tests は NOTES.md）
        r.load("restored"); r.press("b", 6, 60); r.press("b", 6, 200); r.shot(E + "50_restored"); print("再開", r.dbg()["money"]); r.load("pw"); r.tap_id("tab:4"); r.run(60); r.shot(E + "51_pw"); print(r.dbg()["pw"][0]["s"]); r.tap_id("tab:0")
    if "d" in part:        # やられる → 戻る．ヒントの3段階．旗ごとの行き先
        r.load("p0"); n.poke(0x4BF, 1); k = 0
        while m(0x4BF) and k < 4000: n.poke(0x4BF, 1) if k < 6 else None; r.run(12); k += 12
        for j in range(5): r.run(60); r.shot(E + "40_down%d" % j)
        r.run(500); r.shot(E + "41_back"); print("やられたあと 場所", m(0x42), "お金", r.dbg()["money"]); r.load("p0"); r.tap_id("hint:1"); r.run(6); r.shot(E + "42_hint1"); r.tap_id("hint:2"); r.run(6); r.shot(E + "42_hint2")
        for j, (a, b, e) in enumerate(((0, 0x40, 11), (0, 0xC0, 4), (0, 0xE0, 15), (0, 0xF0, 20), (4, 0xF0, 23), (0x14, 0xF0, 28), (0x1C, 0xF0, 30), (0x3C, 0xF0, 31), (0xFC, 0xF0, 32))):
            r.load("p0"); n.poke(0x44, a); n.poke(0x45, b); warp(e, 160); r.tap_id("hint:2"); r.run(6); r.shot(E + "43_goal%d" % j)
        print(r.sheet(E + "sheet_d", scale=.45, cols=6))
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
