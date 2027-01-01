"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮り，予報の正しさを確かめる（先に tools/build.py gradius）．  python3 games/gradius/play.py [us] [en] [a b c d]
a＝題名・1面・カプセル・装備・やられて復活・タブ／b＝7 面それぞれの地形と敵（面の番号を書いて，やられて入り直す）／c＝かくし 5000 点と 1UP を本当に取る，予報の照合／d＝2周目・2人用・ゲームオーバー"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
US = "us" in sys.argv; r = Rig("gradius", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def pos(): return m(0x3F) * 256 + m(0x3E)
def score(): b = lambda v: (v >> 4) * 10 + (v & 15); return (b(m(0x7E6)) * 10000 + b(m(0x7E5)) * 100 + b(m(0x7E4))) * 10
def start(): n.lib.retro_reset(); r.run(330); r.press("start"); r.run(180)
def safe(_=None): n.poke(0x46, 5); n.poke(0x100, 1)
def enter(s, loop=0, p=0):
    r.load("start0"); n.poke(0x20, 5); n.poke(0x19, s); n.poke(0x1A, loop); n.poke(0x3F, p); n.poke(0x100, 2); n.poke(0x120, 0)
    for i in range(500):
        n.poke(0x19, s); n.poke(0x1A, loop)
        if i < 150: n.poke(0x3F, p)
        n.run(1)
        if i > 150 and m(0x100) == 1: break
    r.again = True; r.run(12)
if __name__ == "__main__":
    r.run(330); r.shot("01_title"); r.press("start"); r.run(180); r.save("start0"); r.shot("02_start")
    if "a" in part:
        for k in range(200):
            f = [j for j in range(10) if m(0x30C + j) == 0x85]; y = m(0x320); t = m(0x32C + f[0]) if f else 100; r.hold(*(["a"] if k % 2 else []), *(["down"] if t > y + 6 else ["up"] if t < y - 6 else [])); r.run(6, each=safe)
            if 4 in list(n.ram[0x30C:0x316]): r.shot("03_capsule"); break
        n.pad = 0; n.poke(0x46, 0); n.poke(0x42, 2); r.run(12); r.shot("04_gauge2"); r.tap_id("cell:2"); r.run(12); r.shot("05_missile"); n.poke(0x42, 4); r.run(6); r.tap_id("cell:4"); r.run(12); n.poke(0x42, 5); r.run(6); r.tap_id("cell:5"); r.run(12); n.poke(0x42, 1); r.run(6); r.tap_id("cell:1"); r.run(60); n.poke(0x42, 3); r.run(40); r.tap_id("stock"); r.run(12); r.shot("06_stock"); print("装備", [m(a) for a in (0x40, 0x41, 0x42, 0x44, 0x45, 0x46)])
        n.poke(0x100, 2); n.poke(0x120, 0); r.run(30); r.shot("07_miss"); r.run(400); r.shot("08_revive")
        for t in (1, 2): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("st:0"); r.run(6); r.shot("13_big"); r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.5, cols=6))
    if "b" in part:
        for s in range(7):
            enter(s); r.run(900 if s != 4 else 500, each=safe); r.shot("20_st%d" % (s + 1)); r.run(1600, each=safe); r.shot("21_st%d" % (s + 1)); r.tap_id("tab:1"); r.tap_id("st:%d" % s); r.run(6, each=safe); r.shot("22_map%d" % (s + 1)); r.tap_id("tab:0")
        print(r.sheet("sheet_b", scale=.4, cols=7))
    if "c" in part:
        enter(0); W = r.js("GR_ROM.wave[0]"); seen = {}; got = []
        def look(_):
            safe(); p = pos(); L = n.ram[0x30C:0x316]
            for j in range(10):
                t = int(L[j])
                if t and seen.get(j) != t: got.append((p, t))
                seen[j] = t
                if t in (0x29, 0x27) and m(0x36C + j) < 170: n.poke(0x360, m(0x36C + j)); n.poke(0x320, m(0x32C + j))
        s0 = (score(), m(0x20)); shot = 0
        while pos() < 0xB00 and m(0x19) == 0:
            r.run(12, each=look); q = (score(), m(0x20))
            if q[0] - s0[0] >= 5000 or q[1] > s0[1]: print("かくし物", hex(pos()), s0, "→", q); r.shot("30_secret%d" % shot); shot += 1
            s0 = q
            if shot == 0 and pos() > 0x608 and pos() < 0x620: r.shot("31_secret_mark")
        ok = sum(any(abs(p - w[0]) < 6 and t & 0x7F == int(w[1], 16) & 0x7F for p, t in got) for w in W if w[1] not in ("5000", "1up", "ring") and w[0] < 0xAC0); print("予報どおりに出た敵", ok, "/", sum(w[1] not in ("5000", "1up") and w[0] < 0xAC0 for w in W)); print(r.sheet("sheet_c", scale=.5, cols=4))
    if "d" in part:
        enter(1, 1); r.run(300, each=safe); r.shot("40_loop2"); r.load("start0"); n.poke(0x3F, 13); n.poke(0x3E, 0x20); r.run(600, each=safe); r.shot("41_boss"); r.load("start0"); n.poke(0x20, 0); n.poke(0x100, 2); n.poke(0x120, 0); r.run(260); r.shot("42_over"); r.run(600); r.shot("43_after"); r.tap_id("tab:2"); r.run(6); r.shot("44_rec"); r.tap_id("tab:0")
        n.lib.retro_reset(); r.run(330); r.press("select"); r.press("start"); r.run(300); r.shot("45_2p"); n.lib.retro_reset(); r.run(1500); r.shot("46_demo"); print(r.sheet("sheet_d", scale=.5, cols=4))
    print("訳し漏れ", r.missing()); r.close()
