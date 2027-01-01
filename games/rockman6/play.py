"""本物のゲームと下画面をつなぎ，場面ごとの上下の写真を撮る（ロックマン3〜6 で同じ物を置く．先に capture.py と tools/build.py）．
  python3 games/rockman3/play.py [us] [en] [a b c d]     a＝題名・面選択・面・タブ・持ち替え・E缶／b＝8 面の頭と 8 体のボス（面の番号を書きかえて，やられて入り直す）／c＝終わりの方の面／d＝やられ・ゲームオーバー"""
import os, sys; GID = os.path.basename(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig(GID, "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd"); G = GID[-1]
# 番地：面，再開の位置（書く値：ボス前），体力，残機，自分の Y，武器の始まりと数，E缶，はじめの面の場面
C = {"3": dict(st=0x22, cp=(0x6F, 0x7F), hp=0xA2, lv=0xAE, y=0x3C0, y2=0x3E0, en=0xA3, ne=11, et=0xAF, s0="snake", full=0x9C), "4": dict(st=0x22, cp=(0x1F, 2), hp=0xB0, lv=0xA1, y=0x378, y2=0, en=0xB1, ne=13, et=0xA2, s0="toad", full=0x9C),
     "5": dict(st=0x6C, cp=(0x69, 0xFF), hp=0xB0, lv=0xBF, y=0x378, y2=0, en=0xB1, ne=12, et=0xBD, s0="stone", full=0x9C), "6": dict(st=0x51, cp=(0x684, None), hp=0x3E5, lv=0xA9, y=0x4CB, y2=0, en=0x689, ne=9, et=0x6A1, s0="bliz", full=0x1B)}[G]
def m(a): return int(n.ram[a])
def D(): return r.dbg()
def enter(s, boss=False, scr=None):
    """面 s に入り直す（やられて再開するときに，面の番号と再開の位置を書く）"""
    r.load(C["s0"]); n.poke(C["lv"], 3)
    for i in range(800):
        if s is not None: n.poke(C["st"], s)
        if boss and C["cp"][1] is not None: n.poke(*C["cp"])
        elif scr is not None: n.poke(C["cp"][0], scr)
        if i < 40:
            n.poke(C["y"], 0xF4 if G != "3" else 0xF0)
            if C["y2"]: n.poke(C["y2"], 1)
        n.run(1)
    if boss: n.poke(C["cp"][0], 0)
    r.again = True; r.run(12)
def toboss(k=2400):
    for i in range(k // 6):
        B = D()["boss"]
        if B and D()["play"]:
            n.pad = 0
            for _ in range(80):
                r.run(6); B = D()["boss"]
                if B and B["hp"] >= 27 and B["weak"]: break
            r.run(24); return True
        n.poke(C["hp"], C["full"]); r.hold(*(("right", "a") if i % 9 < 3 else ("right",))); r.run(6)
    n.pad = 0; return False
def allw():
    for i in range(C["ne"]): n.poke(C["en"] + i, C["full"])
if __name__ == "__main__":
    if "a" in part:
        r.run(260 if G == "3" else 700); r.shot("01_title"); r.load("sel"); r.run(12); r.shot("02_select"); r.load(C["s0"]); r.run(12); r.shot("03_start"); r.hold("right"); r.run(200); n.pad = 0; r.shot("04_walk")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("zoom"); r.run(6); r.shot("14_zoom"); r.tap_id("tab:0"); allw(); n.poke(C["et"], m(C["et"]) & 0xF0 | 3); n.poke(C["hp"], C["full"] & 0x80 | 5); r.run(30); r.shot("05_all"); r.tap_id("tank:E"); r.run(6); r.shot("06_tank1"); r.tap_id("tank:E"); r.run(12); r.shot("07_tank2"); print("E缶", m(C["et"]), "体力", hex(m(C["hp"])))
        for w in (4, 6, 9):
            r.tap_id("w:%d" % w); r.run(24); r.press("b"); r.run(6); r.shot("08_w%d" % w); r.run(100)
        print(r.sheet("sheet_a", scale=.5, cols=6))
    if "b" in part:
        for s in range(8):
            enter(s); r.shot("20_st%d" % s); r.tap_id("tab:1"); r.run(6); r.shot("21_map%d" % s); r.tap_id("tab:0"); enter(s, True, None if G != "6" else r.js("RM_MAP.st[%d].e-1" % s)); allw(); ok = toboss(); r.shot("22_boss%d" % s); r.save("boss_s%d" % s); print(s, "ボス", ok, "画面", D()["pos"][0], D()["boss"])
        print(r.sheet("sheet_b", scale=.4, cols=6))
    if "c" in part:
        for s in range(8, 18 if G == "3" else 16):
            enter(s); r.shot("30_st%d" % s); r.tap_id("tab:1"); r.run(6); r.shot("31_map%d" % s); r.tap_id("tab:0"); print(s, D())
        print(r.sheet("sheet_c", scale=.4, cols=8))
    if "d" in part:
        r.load(C["s0"]); n.poke(C["lv"], 0)
        for i in range(5):
            n.poke(C["y"], 0xF4 if G != "3" else 0xF0)
            if C["y2"]: n.poke(C["y2"], 1)
            r.run(6)
        r.run(120); r.shot("40_miss"); r.run(700); r.shot("41_over"); r.run(400); r.shot("42_after"); r.tap_id("tab:3"); r.run(6); r.shot("43_pass"); print(r.sheet("sheet_d", scale=.5, cols=4))
    print("訳し漏れ", r.missing()); r.close()
