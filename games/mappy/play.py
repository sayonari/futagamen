"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py mappy を先に）．  python3 games/mappy/play.py [en] [a b c]
自動で遊ばせるのはむずかしいので，マッピーや敵の居場所を書いて場面を作り，そこから先（取る・さらう・面が終わる）はゲームに任せて，本当に起きることを見る"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("mappy", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def put(o, x, y, st=2): [n.poke(0x400 + 16 * o + k, v) for k, v in ((0, 0), (1, x), (2, 0), (3, y), (4, 2), (15, st))]
def away():
    """敵を上の階のはしへ（つかまらないように）"""
    for o in range(2, 6): put(o, 3 + o, 0x0A)
def items(): return [(i, m(0x261 + 8 * i), m(0x264 + 8 * i), m(0x265 + 8 * i)) for i in range(10) if m(0x260 + 8 * i) == 2 and m(0x77)]
def go(x, y):
    n.poke(0x4B, 0); put(0, x, y); a = max(0, min(0x1C, x - 0x0F)); n.poke(0x29, a); n.poke(0x28, 0)
def take(i): away(); go(m(0x264 + 8 * i), m(0x265 + 8 * i)); r.run(12)
def clear(k=12):
    """盗品をぜんぶ，本当に取る（敵はいったん いない事にする）"""
    for q in items():
        for o in range(1, 6): n.poke(0x40F + 16 * o, 0); n.poke(0x404 + 16 * o, 0)
        n.poke(0x4B, 0); go(q[2], q[3]); r.run(k)
def wait(cond, k=3000):
    for _ in range(k // 6):
        if cond(): return True
        r.run(6)
    return False


if __name__ == "__main__":
    r.run(200); r.shot("01_title"); r.press("start"); wait(lambda: m(0x42) == 1); r.run(60); r.shot("02_ready"); wait(lambda: m(0x40F) == 2); r.run(60); r.shot("03_start"); r.save("start")
    if "a" in part:
        for k in range(14): away() if k % 5 == 0 else None; r.hold("right"); r.run(6)
        r.n.pad = 0; r.shot("04_play"); take(0); r.shot("05_radio1"); r.save("item"); away(); r.run(20); take(1); r.shot("06_radio2"); r.run(40); print("得点", r.dbg()["score"], "倍率", m(0x31))
        r.save("two"); take(6); r.run(30); r.shot("07_comp")
        # ニャームコがかくれる（$E773 と同じ書きこみ）→ 取ると 1000 点
        i = 7; x, y = m(0x264 + 8 * i), m(0x265 + 8 * i); away(); put(2, x, y, 0x1E); n.poke(0x420, 0); n.poke(0x424, 0x13); n.poke(0x427, 0x78); go(x + 7 if x < 0x28 else x - 7, y); s0 = r.dbg()["score"]; r.run(12); r.shot("08_hidden"); r.save("hidden"); go(x, y); r.run(12); r.shot("09_found"); r.run(30); print("発見の得点", r.dbg()["score"] - s0, r.dbg()["save"]["hide"])
        # マイクロウェーブ：1階（$1A）か同じ階に敵をならべ，ドアのそばで開ける
        for d in range(10):
            t, dx, dy = m(0x2B1 + 8 * d), m(0x2B4 + 8 * d), m(0x2B5 + 8 * d)
            if t & 8 and not t & 2: break
        left = t & 4; away(); s = -1 if left else 1
        for k, o in enumerate((2, 3, 4)): put(o, dx + s * (5 + 2 * k), dy + 1); n.poke(0x406 + 16 * o, 1 if not left else 0xFF); n.poke(0x40F + 16 * o, 0x12); n.poke(0x404 + 16 * o, 0x0E); n.poke(0x407 + 16 * o, 0xF0)
        go(dx - s * 3 if not left else dx + 3, dy + 1); n.poke(0x406, 0xFF if left else 1); print("ドア", hex(t), dx, dy); r.run(6); r.shot("10_door"); r.save("door"); print(r.dbg()["doors"]); s0 = r.dbg()["score"]; r.press("a", 6, 20); r.shot("11_wave"); r.run(80); r.shot("12_wave2"); r.run(150); print("さらった得点", r.dbg()["score"] - s0, r.dbg()["save"]["combo"], r.dbg()["save"]["wave"])
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(12); r.shot("1%d_tab" % (t + 2))
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        r.load("start"); away(); r.run(6); n.poke(0x62, m(0x66) - 1); r.run(66); r.shot("20_hurry"); away(); n.poke(0x4B, 0); wait(lambda: m(0x60) == 2, 900); n.poke(0x62, m(0x67) - 1); r.run(66); r.shot("21_goro")
        r.load("start"); clear(); r.shot("23_clear"); print("次の面", wait(lambda: m(0x77) == 2)); wait(lambda: m(0x40F) == 2); r.run(60); r.shot("24_r2"); clear(); print("3面", wait(lambda: m(0x77) == 3)); print("ボーナス", wait(lambda: m(0x7C) and m(0x40F) != 0)); r.run(60); r.shot("25_bonus")
        for k in range(14): r.hold("left"); r.run(12)
        r.n.pad = 0; r.shot("26_bonus2"); print("4面", wait(lambda: m(0x77) == 4, 4000)); wait(lambda: m(0x40F) == 2 and not m(0x7C)); r.run(60); r.shot("27_r4")
        for lay, rd in ((7, 8), (9, 10), (14, 31)): n.poke(0x7A, lay - 1); n.poke(0x77, rd - 1); n.poke(0x7D, min(28, rd - 2)); clear(); wait(lambda: m(0x7A) == lay); wait(lambda: m(0x40F) == 2); r.run(100); r.shot("28_lay%d" % lay)
        print(r.sheet("sheet_b", scale=.6)); print(r.dbg()["save"])
    if "c" in part:
        r.load("start"); x = m(0x401); [put(o, x + 1 + o // 3, m(0x403)) for o in (3, 4)]; wait(lambda: m(0x4B), 600); r.run(20); r.shot("30_dead"); n.poke(0x70, 0); r.run(500); r.shot("31_over"); r.run(600); r.shot("32_title"); r.run(1500); r.shot("33_demo"); print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        n.lib.retro_reset(); r.run(200); r.press("select"); r.run(20); r.press("start"); wait(lambda: m(0x42) == 1 and m(0x40F) == 2); r.run(60); r.shot("40_2p1"); x = m(0x401); [put(o, x + 1, m(0x403)) for o in (3, 4)]; wait(lambda: m(0x4B), 600); wait(lambda: m(0x41) == 1); wait(lambda: m(0x40F) == 2); r.run(60); r.shot("41_2p2"); print(r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
