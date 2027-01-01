"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py galaga を先に）．  python3 games/galaga/play.py [us] [en] [a b c]
自動操作：敵の先を読んで撃ち，弾をよける．ビームには わざと入り，捕虜つきのボスが飛んできた時に撃って デュアルを作る"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("galaga", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
last = {}; want = {"capture": False, "shoot": True}
def m(a): return int(n.ram[a])


def bot(_):
    R = n.ram; x = int(R[0x203]); go = 0; best = None
    for i in range(8):                                                  # 弾をよける
        a = 0x90 + 4 * i
        if R[a] < 24:
            d = [0, 10, 20, 28, 35, 39, 40, 39, 35, 28, 20, 10, 0, -10, -20, -28, -35, -39, -40, -39, -35, -28, -20, -10][int(R[a])] / 16; y = int(R[a + 1]); t = (0xC7 - y) / 2.5
            if 0 <= t < 34 and abs(int(R[a + 2]) + d * t - x) < 13: go = 1 if int(R[a + 2]) + d * t < x and x < 172 or x < 14 else -1
    for i in range(2, 14):
        a = 0x200 + 16 * i
        if R[a] >= 0x20: last.pop(i, None); continue
        ex, ey = int(R[a + 3]), int(R[a + 2]); vx = ex - last.get(i, (ex, ey))[0]; last[i] = (ex, ey)
        if ey > 0xB0:
            if abs(ex - x) < 18 and not go: go = 1 if ex < x and x < 172 or x < 14 else -1
            continue
        cap = R[0x7C] == 1 and int(R[a + 11]) == int(R[0x7D]); tx = ex + vx * (0xC7 - ey) / 5; sc = abs(tx - x) + (0 if R[a] in (2, 3) else 20) - (300 if cap else 0)
        if want["capture"] and R[a] in (2, 3) or R[0x7C] == 1 and not cap: continue
        if 4 < tx < 184 and (best is None or sc < best[0]): best = (sc, tx)
    if best is None and R[0x464] < 2 and not want["capture"] and R[0x7C] != 1:
        for s in range(0x400, 0x450):
            if s & 15 > 9 or not R[s] or s < 0x410 and (R[0x7C] == 1): continue
            tx = 16 * (s & 15) + 16 if s >= 0x410 else 72 + 16 * ((s & 15) - 3); sc = abs(tx - x) + 5
            if best is None or sc < best[0]: best = (sc, tx)
    if want["capture"] and R[0x54] and R[0x54] < 5: best = (0, int(R[0x58])); go = 0
    fire = False
    if best:
        fire = abs(best[1] - x) < 7 and not (want["capture"] and R[0x54])
        if not go and abs(best[1] - x) > 2: go = 1 if best[1] > x else -1
    if not want["shoot"]: fire = False
    r.hold(*(["right"] if go > 0 else ["left"] if go < 0 else []), *(["a"] if fire and n.frames % 6 < 3 else []))


def play(frames, until=None):
    for _ in range(frames // 6):
        r.run(6, each=bot)
        if until and until(): n.pad = 0; return True
    n.pad = 0; return False
def lives(k=3): n.poke(0x487, k); n.poke(0x485, k)
def skip(st):
    """いまの面を終わらせて，次を st 面にする（敵を片づけ，面番号を書く）"""
    play(900, lambda: m(0x464) == 0 and m(0x79) < 2 and m(0x200) < 128)
    n.poke(0x483, st - 1); [n.poke(0x480 + i, int(c)) for i, c in enumerate("%03d" % (st - 1))]
    for a in range(0x400, 0x450):
        if a & 15 < 10: n.poke(a, 0)
    for o in range(2, 14): n.poke(0x200 + 16 * o, 0x80)
    for a in range(0x90, 0xB0, 4): n.poke(a, 0xFF)
    for a in (0x494, 0x495, 0x477, 0x490, 0x491, 0x492, 0x493): n.poke(a, 0)


if __name__ == "__main__":
    r.run(330); r.shot("01_title")
    if "a" in part:
        r.press("start"); r.run(300); r.shot("02_start"); play(1500, lambda: m(0x464) == 2 and m(0x71) == 2 and m(0x72) > 20); r.shot("03_wave2"); play(1500, lambda: m(0x464) == 2 and m(0x71) == 6 and m(0x495) > 3); r.shot("04_wave4")
        want["capture"] = True; play(3000, lambda: m(0x464) == 0 and m(0x495) > 1); r.shot("05_attack"); r.save("attack"); lives()
        ok = play(9000, lambda: m(0x54) in (1, 2, 3)); r.shot("06_beam"); print("ビーム", ok); r.save("beam"); play(600, lambda: m(0x79) in (2, 3)); r.run(20); r.shot("07_caught"); play(900, lambda: m(0x7C) == 1); r.run(60); r.shot("08_captive"); r.save("captive")
        want["capture"] = False; ok = play(6000, lambda: any(m(0x200 + 16 * i) < 32 and m(0x20B + 16 * i) == m(0x7D) for i in range(2, 14)) and m(0x7C) == 1); r.shot("09_shoot"); print("捕虜つきボスが来た", ok); r.save("shoot")
        ok = play(900, lambda: m(0x79) in (5, 6)); r.shot("10_rescue"); print("救出", ok); ok = play(1200, lambda: m(0x79) == 1); play(60); r.shot("11_dual"); print("デュアル", ok, r.dbg()["duals"]); r.save("dual")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); play(30); r.shot("1%d_tab" % (t + 1))
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        if "a" not in part: r.press("start"); r.run(300)
        skip(3); play(1200, lambda: m(0x464) == 3); r.shot("20_ch3"); play(400); r.shot("21_ch3"); r.tap_id("tab:1"); play(300); r.shot("22_ch3tab"); r.tap_id("tab:0"); play(3000, lambda: m(0x464) != 3); r.run(200); r.shot("23_result"); c4 = r.dbg()["ch"]; r.run(500); print(r.dbg()["ch"]); r.shot("24_next")
        for st in (7, 11, 31): lives(); skip(st); play(1500, lambda: m(0x464) == 3 and m(0x71) == 2); r.shot("25_ch%d" % st); play(3000, lambda: m(0x464) != 3)
        lives(); skip(26); play(1500, lambda: m(0x464) == 2 and m(0x71) == 4); r.shot("26_st26"); play(3000, lambda: m(0x464) < 2); play(300); r.shot("27_st26"); print(r.sheet("sheet_b", scale=.6))
    if "c" in part:
        if part == ["c"]: r.press("start"); r.run(300)
        n.poke(0x487, 0); n.poke(0x485, 0); want["shoot"] = False
        for _ in range(4000):
            r.run(6)
            if m(0x62) == 0: break
        r.shot("30_over"); r.run(700); r.shot("31_result"); r.run(400); r.press("start"); r.run(300); r.shot("32_title"); r.tap_id("tab:3"); r.run(6); r.shot("33_rec"); r.tap_id("tab:0"); print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        want["shoot"] = True
        if part != ["d"]: n.lib.retro_reset(); r.run(330)
        r.press("select"); r.run(20); r.press("start"); r.run(300); r.shot("40_2p"); play(400); r.shot("41_2p1"); want["shoot"] = False
        for _ in range(3000):
            r.run(6)
            if m(0x61) == 2: break
        want["shoot"] = True; r.run(300); play(400); r.shot("42_2p2"); n.poke(0x487, 0); n.poke(0x485, 0); print(r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
