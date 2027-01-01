"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮り，案内の正しさを確かめる（tools/build.py spartanx を先に）．  python3 games/spartanx/play.py [us] [en] [a b c d]
自動操作：進む向きへ歩きながら打つ．ボスには，下画面の「ボス」に書いたわざを使う．体力は書いて減らないようにする（場面作り）"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("spartanx", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
BEST = [("down", "a"), ("b",), ("down", "a"), ("down", "a"), ("down", "b")]
def m(a): return int(n.ram[a])
def wait(c, k=3000):
    for _ in range(k // 6):
        if c(): return True
        r.run(6)
    return False
def bot(_):
    Q = n.ram
    if Q[0x51] != 2: return r.hold()
    n.poke(0x4A6, 0x30); f = n.frames; bx, hx, fl = int(Q[0x93]), int(Q[0x94]), int(Q[0x58]); on = Q[0xA4] == 1 and Q[0x85] and abs(bx - hx) < 120
    if Q[0x373] | Q[0x374]: p = ["left" if f % 4 < 2 else "right"]
    elif on: b = BEST[fl]; p = ["right" if bx > hx else "left"] if abs(bx - hx) > (20 if fl == 4 else 17) else b if f % 16 < 4 else b[:-1]
    else: p = ["right" if fl & 1 else "left"] if f % 16 >= 4 else ["b" if f % 32 < 16 else "a"]
    r.hold(*p)
def play(k, until=None):
    for _ in range(k // 6):
        r.run(6, each=bot)
        if until and until(): n.pad = 0; return True
    n.pad = 0; return False
def start(): n.lib.retro_reset(); r.run(120); r.press("start"); wait(lambda: m(0x51) == 2); r.run(12)
def D(): return r.dbg()


if __name__ == "__main__":
    r.run(120); r.shot("01_title")
    if "a" in part:
        start(); r.shot("02_start"); play(900, lambda: len(D()["foes"]) >= 3); r.shot("03_foes"); wait(lambda: (n.poke(0x4A6, 0x30) or m(0x373) + m(0x374) > 1), 1200); r.shot("04_held"); r.save("held"); play(9000, lambda: D()["bossOn"]); r.save("boss1")
        # ナイフ：下画面の言う通りに よけると 当たらないか
        for mode in ("棒立ち", "下画面の通り"):
            r.load("boss1"); hit = 0; seen = set(); r.run(6)
            for k in range(900):
                S = [s for s in D()["shots"] if abs(s["x"]) < 60]; Q = n.ram
                r.hold(*(([] if mode == "棒立ち" else ["down"] if S[0]["y"] < 160 else ["up"]) if S else [])); h = m(0x4A6); r.run(1); 
                if k % 3 == 0: r.run(0)
                if h - m(0x4A6) == 12: hit += 1
                if m(0x4A6) < 48: n.poke(0x4A6, 48)
                if S and S[0]["y"] not in seen: seen.add(S[0]["y"]); r.again = True; r.shot("05_knife%d" % S[0]["y"])
            print("ナイフ", mode, "当たった数", hit, "高さ", seen)
        n.pad = 0; r.load("boss1"); r.run(12); r.shot("06_boss1"); play(4000, lambda: m(0x51) == 3); r.run(30); r.shot("07_clear")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        r.load("b5" if "5" in sys.argv else "boss1"); r.run(6)
        for fl in range(5 if "5" in sys.argv else 1, 6):
            if fl > 1: print("階", fl, wait(lambda: m(0x51) == 2 and m(0x58) == fl - 1, 6000)); r.run(200); r.shot("2%d_floor" % fl)
            t0 = n.frames; print(" ボスまで", play(14000, lambda: D()["bossOn"])); r.run(12, each=bot); r.shot("3%d_boss" % fl); r.save("b%d" % fl); print(" たおした", play(9000, lambda: m(0x51) != 2), "場面", m(0x51), "ボス", m(0x4A5)); r.run(20)
        r.shot("36_end"); print("2周目", wait(lambda: m(0x51) == 2, 9000), "周", m(0x56), "階", m(0x58)); r.run(300, each=bot); r.shot("37_loop2"); r.save("loop2"); print(r.sheet("sheet_b", scale=.6))
    if "c" in part:
        start(); n.poke(0x390, 0); n.poke(0x391, 2); r.run(12); r.shot("40_time"); n.poke(0x4A6, 0); wait(lambda: m(0x4A6) > 0x80, 3000); r.run(20); r.shot("41_miss"); n.poke(0x5C, 1); wait(lambda: m(0x51) == 2); n.poke(0x4A6, 0); wait(lambda: m(0x51) in (4, 0), 6000); r.run(30); r.shot("42_over"); r.run(600); r.shot("43_after"); r.tap_id("tab:3"); r.run(6); r.shot("44_rec"); r.tap_id("tab:0"); print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        n.lib.retro_reset(); r.run(120); r.press("select"); r.press("select"); r.press("start"); r.run(500); r.shot("50_2p"); n.poke(0x59, 2); n.poke(0x4A6, 0); print("2人用：2人目の番", wait(lambda: m(0x55) == 1 and m(0x51) == 2, 6000), "残り", m(0x5C), m(0x5D), "階", m(0x59) + 1); r.run(60); r.shot("52_2p_second"); n.lib.retro_reset(); r.run(200); print("デモ", wait(lambda: m(0x6B) == 1, 6000)); r.run(300); r.shot("51_demo"); print(r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
