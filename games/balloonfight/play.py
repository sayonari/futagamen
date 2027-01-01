"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py balloonfight を先に）．  python3 games/balloonfight/play.py [us] [en] [a b c d]
自動操作：いちばん近い敵の少し上へ飛び，上から当たる．水ぎわでは上へ逃げる"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("balloonfight", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def wait(c, k=3000):
    for _ in range(k // 6):
        if c(): return True
        r.run(6)
    return False
def bot(_):
    Q = n.ram; x, y = int(Q[0x91]), int(Q[0x9A]); best = None
    for i in range(6):
        if Q[0x8A + i] in (1, 2):
            ex, ey = int(Q[0x93 + i]), int(Q[0x9C + i]); d = (ex - x + 128) % 256 - 128; s = abs(d) + abs(ey - y) - (60 if Q[0x8A + i] == 1 else 0)
            if best is None or s < best[0]: best = (s, d, ey - (18 if Q[0x8A + i] == 2 else 4))
    b = []
    if best: b.append("right" if best[1] > 0 else "left"); up = y > best[2]
    else: up = y > 90
    if y > 150 and 0x30 < x < 0xC0: up = True
    if up and n.frames % 8 < 3: b.append("a")
    r.hold(*b)
def play(k, until=None):
    for _ in range(k // 6):
        if m(0x3C): n.poke(0x41, 2)
        r.run(6, each=bot)
        if until and until(): n.pad = 0; return True
    n.pad = 0; return False


if __name__ == "__main__":
    r.run(200); r.shot("01_title")
    def start(): n.lib.retro_reset(); r.run(200); r.press("start"); wait(lambda: m(0x3C) == 1); r.run(200)
    if "a" in part:
        start(); r.shot("02_start"); r.save("start"); play(6000, lambda: 1 in n.ram[0x8A:0x90] and m(0x88) == 2); r.shot("03_kick"); r.save("kick"); r.run(1); play(5000, lambda: m(0xC8) or m(0x3C) == 2); print("フェーズ", m(0x3C), "倒した", r.dbg()["save"]["x"].get("kill"))
        start(); n.poke(0xB8, 3); r.run(60); r.shot("04_cloud"); wait(lambda: m(0x530) < 128 and m(0x544) == 0xFF, 1200)
        # カミナリ玉：予想の道と本当の道を比べる
        r.run(6); p = r.dbg()["sparks"][0]; r.shot("05_spark"); r.save("spark"); real = []
        for k in range(150): n.run(1); real.append((m(0x490), m(0x4A4))) if m(0x530) < 128 else None
        def onpath(q): 
            for (a, b), (c, d) in zip(p, p[1:]):
                L = max(abs(c - a), abs(d - b), 1)
                for i in range(int(L) + 1):
                    if abs(a + (c - a) * i / L - q[0]) + abs(b + (d - b) * i / L - q[1]) < 6: return True
            return False
        print("玉の道：実際の %d コマのうち 予想の線の上 %d" % (len(real), sum(onpath(q) for q in real))); r.again = True; r.run(6)
        n.poke(0x41, 2); wait(lambda: m(0x88) == 2 and m(0xBD) == 0, 2000); n.poke(0x91, 0x70); n.poke(0x9A, 0xA8); r.run(6); r.shot("06_fish")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        start()
        def clear():
            n.poke(0x41, 3); wait(lambda: any(v < 128 for v in n.ram[0x8A:0x90]) and m(0x3D) == 0, 1200); [n.poke(0x8A + i, 0xFF) for i in range(6)]; p = m(0x3C); return wait(lambda: m(0x3C) != p or m(0xC8), 3000)
        for _ in range(5):
            if m(0xC8): break
            print("クリア", clear(), m(0x3C), m(0xC8))
        r.run(500); r.shot("20_bonus"); r.save("bonus"); print("ボーナス", m(0xC8), "割った", m(0x5CD)); wait(lambda: m(0xC8) == 0, 6000); r.run(200); r.shot("21_after"); n.poke(0x3C, 14); n.poke(0x3B, 13); clear(); r.run(300); r.shot("22_p16"); n.poke(0x3C, 40); clear(); r.run(300); r.shot("23_p42"); print(m(0x3C), r.sheet("sheet_b", scale=.6))
    if "c" in part:
        n.lib.retro_reset(); r.run(200); r.press("select"); r.press("select"); r.press("start"); r.run(240); r.shot("30_trip"); print("トリップ", m(0x16), r.dbg()["cols"][:4]); r.save("trip")
        want = r.dbg()["cols"]; seen = []
        def fly(_):
            n.poke(0x88, 2); n.poke(0x9A, 0x58); n.poke(0x91, 0x80)
            for i in range(20):
                if m(0x530 + i) < 128 and m(0x490 + i) == 8: seen.append(("火花", m(0x4A4 + i))) if (not seen or seen[-1] != ("火花", m(0x4A4 + i))) else None
            for i in range(8):
                if m(0x55D + i) < 128 and m(0x567 + i) == 8: seen.append(("風船", m(0x57B + i))) if (not seen or seen[-1] != ("風船", m(0x57B + i))) else None
        r.run(400, each=fly); print("予想", [("風船" if q[2] else "火花", q[1]) for q in want][:14]); print("実際", seen[:14]); r.shot("31_trip2"); r.run(900, each=fly); r.shot("32_trip3"); r.run(700); r.shot("33_over"); print("ランク", r.dbg()["trip"], "ゲームの $43", m(0x43)); r.run(400); r.shot("34_rank"); print("ゲームの $43", m(0x43)); print(r.sheet("sheet_c", scale=.6))
    if "d" in part:
        n.lib.retro_reset(); r.run(200); r.press("select"); r.press("start"); wait(lambda: m(0x3C) == 1); r.run(200); r.shot("40_2p"); n.lib.retro_reset(); r.run(200); wait(lambda: m(0x3A) == 1, 6000); r.run(300); r.shot("41_demo"); n.lib.retro_reset(); r.run(200); r.press("start"); wait(lambda: m(0x3C) == 1); n.poke(0x41, 0); r.run(100); n.poke(0x9A, 0xE8); wait(lambda: m(0x41) == 0xFF, 6000); r.run(60); r.shot("42_over"); print(r.sheet("sheet_d", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
