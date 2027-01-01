"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py makaimura と capture_items.py）．  python3 games/makaimura/play.py [us] [en] [a b c d]"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("makaimura", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def guard(_=None): n.poke(0x4F0, m(0x4F0) & ~0x28 | 0x80); n.poke(0x6F6, 1)
def place(t, dx, c=0, dy=0):
    x = m(0x583) * 256 + m(0x5AF) + dx; s = 6
    for a, v in ((0x631, t), (0x5AF, x & 255), (0x583, x >> 8), (0x599, m(0x599) + dy), (0x56D, m(0x56D)), (0x522, 0), (0x53B, 0), (0x647, 0), (0x607, 0), (0x61D, c), (0x4F0, 0xC0)): n.poke(a + s, v)
def states():
    """再開エリア $AC を書いて時間切れにし，各エリアの始まりの場面 area1〜13.st を作る"""
    n.lib.retro_reset(); r.run(200); r.press("start"); r.run(260); r.press("start"); r.run(900); r.save("t1"); LV = 0x715 if US else 0x719
    for k in range(1, 14):
        r.load("t1"); n.poke(0xAC, k); n.poke(LV, 9); n.poke(0x6F6, 0); n.poke(0x6FA, 0); n.poke(0x6FC, 1); r.run(400)
        for _ in range(400):
            r.run(6)
            if m(0xCD) == 3 and m(0x53A) and m(0xC2) == k: break
        print("エリア", k, m(0xC2), "場面", m(0xCD), end=" ／ "); r.run(30); r.save("area%d" % k)
    print()
if __name__ == "__main__":
    if not os.path.exists(os.path.join(r.g["cache"], "area13.st")) or "states" in sys.argv: states()
    if "a" in part:
        r.run(200); r.shot("01_title"); n.lib.retro_reset(); r.run(200); r.press("start"); r.run(260); r.press("start"); r.run(400); r.shot("02_intro"); r.run(400); r.hold("right"); r.run(150); r.shot("03_stage1"); r.save("p1")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:0"); r.tap_id("w:3"); r.run(6); r.shot("04_axe"); r.run(40); print("武器 %02x 控え %02x" % (m(0x53A), m(0xC5))); n.pad = 0; print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        for k in (2, 3, 5, 7, 8, 10, 11, 12, 13):
            r.load("area%d" % k); r.hold("right"); r.run(120, each=guard); r.shot("2_area%02d" % k); r.tap_id("tab:1"); r.run(12, each=guard); r.shot("2_area%02d_map" % k); r.tap_id("tab:0")
        n.pad = 0; print(r.sheet("sheet_b", scale=.5, cols=6))
    if "c" in part:
        r.load("p1"); n.pad = 0; place(0x11, 40, 9); r.run(18, each=guard); r.shot("30_pot"); r.hold("right"); r.run(90, each=guard); n.pad = 0; r.run(30, each=guard); r.shot("31_pot_out")
        r.load("p1"); place(5, 70); r.run(24, each=guard); r.shot("32_uni"); r.tap_id("w:4"); r.run(12, each=guard); r.shot("33_uni_cross"); print("一角獣に十字架", r.dbg()["strong"])
        r.load("area9"); r.run(40, each=guard); place(0x15, 70); r.run(30, each=guard); r.shot("34_dragon")
        # はだか：本当に当たって ヨロイが取れる
        r.load("p1"); r.hold("right"); k = 0
        while r.dbg()["armor"] and k < 900: r.run(6); k += 6
        r.run(30); r.shot("35_naked"); n.pad = 0; print("ヨロイ", r.dbg()["armor"]); place(0x11, 60, 5); r.run(12); r.shot("36_armor_pot"); s0 = n.save_state()
        k = 0
        while m(0x522 + 6) != 0x48 and k < 400: n.poke(0x4F0 + 2, 0); n.poke(0x4F0 + 4, 0); n.poke(0x4F0 + 5, 0); r.hold(*(["right"] if k % 60 < 36 else []), *(["b"] if k % 12 < 6 else [])); r.run(6); k += 6
        r.run(12); r.shot("37_armor_out"); print("ヨロイの絵が 出た", hex(m(0x528)), "種類", hex(m(0x637)), k); n.pad = 0
        r.load("area13"); k = 0; r.tap_id("w:0")
        while m(0xCD) == 3 and k < 4000: bx = m(0x5AF + 2) if m(0x631 + 2) == 0x1F else 180; px = m(0x5AF); r.hold(*(["right"] if bx > px else ["left"]) if abs(bx - px) > 50 or k % 48 < 6 else [], *(["b"] if k % 12 < 6 else []), *(["a"] if k % 48 < 6 else [])); r.run(6, each=guard); k += 6; (k == 300) and r.shot("38_maou"); 
        n.pad = 0; r.run(60); r.shot("39_after"); print("大魔王のあと", k, "周", m(0xAA), "面", m(0xCF)); 
        for i in range(8): r.run(400); r.press("start"); r.shot("4%d_end" % i)
        print("周", m(0xAA), "面", m(0xCF)); print(r.sheet("sheet_c", scale=.5, cols=6))
    if "d" in part:
        n.lib.retro_reset(); r.run(200); r.press("select"); r.press("start"); r.run(260); r.press("start"); r.run(900); r.shot("50_2p1"); n.poke(0x6F6, 0); n.poke(0x6FA, 0); n.poke(0x6FC, 3); r.run(1500); r.shot("51_2p2"); print("いまの人", m(0xBA)); r.run(200)
        n.poke(0x719, 1); n.poke(0x71A, 1)
        for k in range(2):
            n.poke(0x6F6, 0); n.poke(0x6FA, 0); n.poke(0x6FC, 2); r.run(700); r.shot("52_over%d" % k); r.run(500); r.shot("53_after%d" % k)
        n.lib.retro_reset(); r.run(1300); r.shot("54_demo"); r.tap_id("tab:3"); r.run(6); r.shot("55_rec"); print(r.sheet("sheet_d", scale=.5, cols=4))
    print("訳し漏れ", r.missing()); r.close()
