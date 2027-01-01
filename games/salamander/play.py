"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮る（先に tools/build.py salamander）． python3 games/salamander/play.py [en] [a b c d]
a 題名・1面・カプセル・装備・ストック・やられて復活・タブ   b 6つの面（番号を書いて始め，やられない時間 $74 を書き足す）の中ほど・おわり近く・ボス   c ボスの体力と「きかない」の正しさ，脱出   d 2人用・ゲームオーバー・デモ・2周目"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "pacman")); sys.path.insert(0, H)
from rig import *
import capture_stages as cs
r = Rig("salamander", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def pos(s): return m(0x45) * (240 if s & 1 else 256) + m(0x44)
def safe(_=None): cs.inv(n)
def ai(s):
    def f(_=None): cs.inv(n); n.hold(*cs.aim(n.ram, n.frames, s))
    return f
def start(): n.lib.retro_reset(); r.run(200); r.press("start", 5, 395)
def go(s, x=0):
    """面のはじめへ．x があれば，そこまで（絵を作らずに）自動で撃ちながら進める"""
    cs.enter(n, ST, s); k = 0; cs.equip(n) if x else None
    while x and pos(s) < x and k < 22000: ai(s)(); n.run(1); k += 1
    n.pad = 0; r.again = True; r.run(12, each=safe)


if __name__ == "__main__":
    r.run(200); r.shot("01_title"); r.press("start", 5, 395); ST = n.save_state(); r.shot("02_start")
    if "a" in part:
        for _ in range(300):
            r.run(6, each=ai(0))
            if any(int(v) in (8, 9, 10) for v in n.ram[0x315:0x325]): r.shot("03_capsule"); break
        n.pad = 0; safe(); n.poke(0x68, 1); r.run(12); r.tap_id("cell:1"); r.run(12); n.poke(0x68, 2); r.run(12); r.shot("04_lit"); r.tap_id("cell:2"); r.run(12)
        for g in (5, 4, 6): n.poke(0x68, g); r.run(6); r.tap_id("cell:%d" % g); r.run(12)
        n.poke(0x68, 3); r.run(40); r.tap_id("stock"); r.run(12); r.shot("05_equip"); print("装備", [m(a) for a in (0x66, 0x68, 0x70, 0x72, 0x76, 0x7A)]); n.poke(0x72, 0); n.poke(0x74, 0)
        for _ in range(900):
            r.run(6)
            if m(0x60) in (4, 5): break
        r.run(6); r.shot("06_miss"); r.run(420); r.shot("07_revive")
        for t in (1, 2): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("st:0"); r.run(6); r.shot("13_big"); r.tap_id("st:back"); r.tap_id("st:3"); r.run(6); r.shot("14_big"); r.tap_id("tab:0"); print(r.sheet("sheet_a", cols=6, scale=.5))
    if "b" in part:
        for s in range(6):
            go(s); r.run(300, each=safe); r.shot("20_st%d" % (s + 1)); go(s, (1500, 2100, 2200, 3000, 4900, 3900)[s]); r.run(60, each=ai(s)); r.shot("21_st%d" % (s + 1)); r.tap_id("tab:1"); r.tap_id("st:%d" % s); r.run(6, each=safe); r.shot("22_st%d" % (s + 1)); r.tap_id("tab:0")
        print(r.sheet("sheet_b", cols=6, scale=.5))
    if "c" in part:
        for s in range(6):
            go(s, (5633, 6049, 5361, 11041, 7937, 5700)[s] - 120); r.shot("30_end%d" % (s + 1)); k = ok = 0; seen = set(); hp0 = 240; bad = 0
            for k in range(1100):
                r.run(6, each=ai(s)); h = m(0x506)
                if m(0x30) != s or (s == 5 and pos(5) > 6000): break
                if m(0x324) != 1 or m(0x2C) != 3: hp0 = 240; continue
                if 200 > hp0 > h: ok += 1
                if hp0 >= 240 and h < hp0 and h > 60: bad += 1
                hp0 = h
                w = "no" if h >= 240 else "hit"
                if h and w not in seen and k > 30: seen.add(w); r.run(12, each=ai(s)); r.shot("31_boss%d_%s" % (s + 1, w))
                if k > 120 and len(seen) == 2 and s == 0: break
            print("面", s + 1, "体力の減り", ok, "240 のまま減った", bad, "k", k, "次", m(0x30), "$7DF", m(0x7DF)); n.pad = 0
            if s == 5:
                r.shot("32_escape")
                for i in range(3): r.run(700, each=ai(5)); r.shot("33_escape%d" % i)
                r.run(900, each=ai(5)); r.shot("34_ending"); print("エンディング $2C", m(0x2C)); r.run(1500, each=safe); r.shot("35_loop2"); print("2周目", m(0x31), "面", m(0x30), "場面", m(0x18))
        print(r.sheet("sheet_c", cols=6, scale=.5))
    if "d" in part:
        start(); n.poke(0x74, 0); n.poke(0x34, 0)
        for _ in range(900):
            r.run(6); n.poke(0x337, 190) if m(0x60) == 3 else None; n.poke(0x34, 0)
            if m(0x60) == 6: break
        r.run(60); r.shot("40_over"); r.press("start"); r.run(300); r.shot("41_continue"); print("つづき 場面", m(0x18), m(0x60)); r.tap_id("tab:2"); r.run(6); r.shot("42_rec"); r.tap_id("tab:0")
        n.lib.retro_reset(); r.again = True; r.run(200); r.press("select"); r.press("start", 5, 395); r.run(200, each=lambda _: (n.poke(0x74, 0x60), n.poke(0x75, 0x60))); r.shot("43_2p"); print("2人 $1D", m(0x1D), "2P", m(0x35D), m(0x338)); n.lib.retro_reset(); r.again = True; r.run(900); r.shot("44_demo"); print("デモ", m(0x18)); print(r.sheet("sheet_d", cols=5, scale=.5))
    print("訳し漏れ", r.missing()); r.close()
