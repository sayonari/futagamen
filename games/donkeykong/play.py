"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py donkeykong を先に）．  python3 games/donkeykong/play.py [us] [en] [a b c d]
樽をよけて走る自動操作つき．面の終わりだけは，頂上に着いた印（$5A・$59）を書いて起こし，そのあとの進み方はゲームに任せる"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("donkeykong", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def mario(x, y): [(n.poke(0x200 + 4 * i, y + dy), n.poke(0x203 + 4 * i, x + dx)) for i, (dx, dy) in enumerate(((0, 0), (8, 0), (0, 8), (8, 8)))]
def wait(c, k=3000):
    for _ in range(k // 6):
        if c(): return True
        r.run(6)
    return False
def ready(z=None): return wait(lambda: m(0x4F) == 1 and m(0x96) == 1 and (z is None or m(0x53) == z))
def clear(): n.poke(0x5A, 1); n.poke(0x59, 7)
def keep(k=3): n.poke(0x55, k); n.poke(0x404 + m(0x52), k)


if __name__ == "__main__":
    r.run(200); r.shot("01_title"); r.press("start"); ready(); r.run(20); r.shot("02_start"); r.save("s25")
    if "a" in part:
        r.hold("right"); r.run(90); r.n.pad = 0; r.shot("03_wild")
        # 5階で樽を待って，下画面の「いま とべ！」に合わせてとぶ
        mario(150, 75); got = 0
        for k in range(500):
            keep(); r.run(3); d = r.dbg()["threat"]
            if d is not None and 34 < d < 60 and got == 0: r.shot("04_coming"); r.save("coming"); got = 1
            if d is not None and 14 <= d <= 28 and m(0x96) == 1:
                if got == 1: r.shot("05_jump"); got = 2
                r.press("a", 6, 30); s = r.dbg()["sess"]["x"].get("jump", 0)
                if got == 2 and s: r.shot("06_over"); print("とびこえた", s, "得点", r.dbg()["score"]); got = 3
                if s >= 3: break
            if m(0x96) == 0xFF: print("やられた", k); ready(); mario(150, 75)
        # ハンマー：絵の真下へ置いてとぶ
        mario(36, 90); r.run(6); r.press("a", 6, 30); r.run(30); r.shot("07_hammer"); print("ハンマー", hex(m(0x96)), hex(m(0x3F)))
        for k in range(60): r.hold("right" if k % 2 else "left"); r.run(12); keep()
        r.n.pad = 0; r.shot("08_smash"); print(r.dbg()["sess"]["x"]); wait(lambda: m(0x96) != 0x0A, 1500)
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("st:3"); r.shot("14_how75"); r.tap_id("st:4"); r.shot("15_how100"); r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        ready(); keep(); clear(); r.run(30); r.shot("20_clear"); print("75mへ", ready(3)); r.run(120); r.shot("21_75"); r.save("s75"); mario(84, 95); r.run(100); r.shot("22_75mid"); mario(160, 47); r.run(60); r.shot("23_75top"); keep(); ready(3); clear(); print("100mへ", ready(4)); r.run(60); r.shot("24_100"); r.save("s100")
        for y, a in ((167, (3, 4)), (127, (5, 6)), (87, (7, 8)), (47, (9, 10))):
            for x in (48, 168):
                mario(x, y); n.poke(0x59, a[0] // 2); keep()
                for _ in range(8): r.hold("right"); r.run(6)
                r.n.pad = 0
                if m(0x96) == 0xFF: ready(4)
                if (x, y) in ((168, 167), (168, 87)): r.shot("25_rivet%d" % y); print("ボルト", r.dbg()["rivets"])
        r.run(120); r.shot("26_fall"); print("2周目へ", ready(1), m(0x54)); r.run(60); r.shot("27_loop2"); n.poke(0x2E, 0x09); r.run(12); r.shot("28_low"); print(r.sheet("sheet_b", scale=.6)); print(r.dbg()["save"]["st"])
    if "c" in part:
        n.poke(0x55, 1); n.poke(0x404, 1); wait(lambda: m(0x96) == 0xFF, 6000); r.run(20); r.shot("30_dead"); wait(lambda: m(0x4E) == 1, 6000); r.run(60); r.shot("31_over"); r.run(600); r.shot("32_title"); wait(lambda: m(0x58) == 1 and m(0x4F) == 1, 6000); r.run(200); r.shot("33_demo"); print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        n.lib.retro_reset(); r.run(200); r.press("select"); r.press("select"); r.run(20); r.press("start"); ready(); r.run(60); r.shot("40_2p1"); wait(lambda: m(0x96) == 0xFF, 6000); wait(lambda: m(0x52) == 1); ready(); r.run(60); r.shot("41_2p2"); print("いま", m(0x52), r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
