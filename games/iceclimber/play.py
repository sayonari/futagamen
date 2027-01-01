"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py iceclimber を先に）．  python3 games/iceclimber/play.py [us] [en] [a b c d]
上の階・ボーナスは，ポポの縦の位置（$66）を書いて押し上げ，画面の送りはゲームに任せる"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("iceclimber", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def wait(c, k=3000):
    for _ in range(k // 6):
        if c(): return True
        r.run(6)
    return False
def up(f):
    """f 階へ．床のある所に立たせる"""
    for _ in range(300):
        fl = m(0x90) - 3 + round((0xC0 - min(m(0x66), 0xC0)) / 48)
        if fl >= f: return True
        if m(0x6A) == 1:
            t = m(0x90) - 3 + (0xC0 - m(0x66)) // 48; row = n.ram[0x400 + 24 * min(8, t):][:24]; c = [i for i in range(3, 20) if row[i] < 128 and row[i + 1] < 128] or [11]; n.poke(0x64, 32 + 8 * c[len(c) // 2]); n.poke(0x66, max(0x20, m(0x66) - 0x31)); n.poke(0x6A, 1)
        r.run(12)
    return False


if __name__ == "__main__":
    r.run(200); r.shot("01_title")
    if "a" in part:
        r.press("start"); r.run(60); r.shot("02_go"); wait(lambda: m(0x55) == 1); r.run(30); r.shot("03_start"); r.save("start")
        r.hold("up"); r.press("a up", 20, 40); [r.press("a", 14, 40) for _ in range(6)]; r.shot("04_brick"); print("ブロック", m(0x364), r.dbg()["hole"])
        wait(lambda: m(0x91) < 128 or m(0x94) < 128, 900); r.run(200); r.shot("05_birds"); print("5階へ", up(4)); r.run(20); r.shot("06_f4"); r.save("f4"); print("8階へ", up(7)); r.run(12); r.shot("07_f7")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("mt:20"); r.shot("14_pick21"); r.tap_id("go"); r.shot("15_no"); r.tap_id("tab:0"); print("ゲーム中の書き込み", r.log); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        if "a" not in part: r.press("start"); wait(lambda: m(0x55) == 1); r.run(60)
        print("8階の上", up(9)); r.run(20); r.shot("20_top")
        for k in range(60):      # ハンマーの通じない所を こえて ボーナス面へ
            if m(0x55) != 1: break
            if m(0x6A) == 1: n.poke(0x64, [80, 110, 150, 190][k // 3 % 4]); n.poke(0x66, max(4, m(0x66) - 0x30))
            r.run(10)
        r.run(100); r.shot("21_bonus"); r.save("bonus"); print("ボーナス面", m(0x55), "残り %X 秒" % m(0x7FA)); r.run(1500); r.shot("22_bonus2"); wait(lambda: m(0x55) == 4, 9000); r.run(120); r.shot("23_tally"); print("つぎの山", wait(lambda: m(0x55) == 1 and m(0x59) == 1, 6000)); r.run(60); r.shot("24_mt2"); r.save("mt2"); print(r.dbg()["save"]["st"], r.dbg()["save"]["x"])
        n.poke(0x3D, 40); n.poke(0x2C, 0); r.run(300); r.shot("25_bear"); print("シロクマまで", r.dbg()["bear"], m(0x7C)); r.run(300); r.shot("26_bear2"); print(r.sheet("sheet_b", scale=.6))
    if "c" in part:
        n.poke(0x20, 0); r.hold("right"); [r.run(6) for _ in range(2500) if m(0x20) != 0x80]; n.pad = 0; r.run(60); r.shot("30_over"); wait(lambda: m(0x55) == 0, 6000); r.run(60); r.shot("31_title"); r.tap_id("tab:1"); r.tap_id("mt:8"); r.tap_id("go"); r.run(12); r.shot("32_pick9"); print("書き込み", r.log, "山", m(0x59)); r.tap_id("tab:0"); r.press("start"); wait(lambda: m(0x55) == 1); r.run(60); r.shot("33_mt9"); up(5); r.run(20); r.shot("34_mt9f5"); r.save("mt9")
        print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        n.lib.retro_reset(); r.run(200); wait(lambda: m(0x53) == 1, 6000); r.run(600); r.shot("40_demo"); n.lib.retro_reset(); r.run(200); r.press("select"); r.tap_id("tab:1"); r.tap_id("mt:20"); r.tap_id("go"); r.tap_id("tab:0"); r.run(12); r.press("start"); wait(lambda: m(0x55) == 1); r.run(30); r.hold2("right"); r.run(40); r.hold2(); r.shot("41_2p"); print("2人用", m(0x58), m(0x21)); print(r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
