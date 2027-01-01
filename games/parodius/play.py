"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮る（先に tools/build.py parodius）． python3 games/parodius/play.py [en] [a b c d]
a 題名・キャラ選び・1面・カプセル・ベル・装備・ストック・やられて復活・タブ   b 9つの面（面の番号を書いて始め，当たってもやられない印 $5B を立てる）の中ほどとボス   c かくし面の入り口に入る・ベルの色の順番と残りの弾の数   d 4人のキャラ・オート装備・2人用・ゲームオーバー・デモ・2周目"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("parodius", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcde"] or list("abcd")
def m(a): return int(n.ram[a])
def sx(): return m(0x60) * 256 + m(0x61)
def objs(): a = n.peek(0x6200, 0x600); return a
def safe(_=None): n.poke(0x5B, 1); n.poke(0x80, 3)
def menu(ch=0, manual=True, players=1):
    n.lib.retro_reset(); r.again = True; r.run(200)
    if players == 2: r.press("select")
    r.press("start", 6, 200)
    for _ in range(ch): r.press("down", 6, 18)
def go(s=0, ch=0, manual=True, players=1):
    menu(ch, manual, players); r.press("a", 6, 198)
    if manual: r.press("right", 6, 30)
    r.press("a", 6, 96); n.hold("a"); n.run(5); n.pad = 0
    for k in range(900):
        if m(0x44) < 2: n.poke(0x81, s)
        n.poke(0x5B, 1); n.run(1)
        if k > 200 and m(0x44) == 2 and m(0x60) < 0x80: break
    r.again = True; r.run(12)
def skip(x):
    """その場所まで 1 コマ 1 ドットで進める"""
    k = 0
    while sx() < x and k < 9000: safe(); n.poke(0x62, 0xFF); n.run(1); k += 1
    r.again = True; r.run(6)
def hunt(_=None):
    a = objs(); t = [i for i in range(0x1C, 0x30) if a[0x300 + i] & 127 > 7 and 50 < a[0x60 + i] < 235 and a[0xC0 + i] < 200]; it = [i for i in range(0x1C, 0x30) if 4 <= a[i] <= 10 and a[0x300 + i]]; t = it or t; b = ["b"] if n.frames % 8 < 4 else []
    if t: y, py = int(a[0xC0 + t[0]]), int(a[0xC0]); b += ["down"] if y > py + 3 else ["up"] if y < py - 3 else []
    n.hold(*b); safe()


if __name__ == "__main__":
    if "a" in part:
        r.run(200); r.shot("01_title"); menu(); r.shot("02_select"); go(); r.shot("03_start"); cap = bell = 0
        for _ in range(900):
            r.run(6, each=hunt); a = objs(); c = [int(a[i]) for i in range(0x1C, 0x30) if a[0x300 + i]]
            if 4 in c and not cap: cap = 1; r.shot("04_capsule")
            if 6 in c and not bell: bell = 1; r.shot("05_bell")
            if bell and any(v in (7, 8, 9, 10) for v in c): r.shot("06_bell_color"); break
        n.pad = 0; safe(); n.poke(0x78, 2); r.run(12); r.shot("07_lit"); r.tap_id("cell:2"); r.run(12); n.poke(0x78, 8); r.run(6); r.tap_id("cell:4"); r.run(12); n.poke(0x78, 16); r.run(6); r.tap_id("cell:5"); r.run(12); n.poke(0x78, 4); r.run(40); r.tap_id("stock"); r.run(12); r.shot("08_equip"); print("装備 %02X %02X %02X %02X" % tuple(m(a) for a in (0x76, 0x78, 0x79, 0x7A)))
        n.poke(0x5B, 0)
        for _ in range(900):
            n.hold(); r.run(6)
            if m(0x44) != 2 or objs()[0x300] & 0x10: break
        r.run(6); r.shot("09_miss"); r.run(500); r.shot("10_revive")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("st:4"); r.run(6); r.shot("14_big"); r.tap_id("st:back"); r.tap_id("st:5"); r.run(6); r.shot("15_big"); r.tap_id("tab:0"); print(r.sheet("sheet_a", cols=5, scale=.55))
    if "b" in part:
        for s in range(9):
            go(s); skip((0x300, 0x600, 0x700, 0x900, 0x331, 0xA00, 0x680, 0x90, 0x80)[s]); r.run(180 if s != 4 else 200, each=safe); r.shot("20_st%d" % (s + 1)); k = 0
            while m(0x56) == 0 and m(0x81) == s and k < 9000: safe(); n.poke(0x62, 0xFF); n.run(1); k += 1
            r.again = True; r.run(700, each=safe); r.shot("21_st%d" % (s + 1)); r.tap_id("tab:1"); r.tap_id("st:%d" % s); r.run(6, each=safe); r.shot("22_st%d" % (s + 1)); r.tap_id("tab:0"); print("面", s, "ボスの印", m(0x56), hex(sx()), flush=True)
        print(r.sheet("sheet_b", cols=9, scale=.38))
    if "c" in part:
        for s, x, t, dy in ((4, 0x300, 99, 0), (5, 0xF10, 84, 0)):
            go(s); skip(x); k = 0; ok = 0
            for k in range(3000):
                a = objs(); i = next((i for i in range(0x1C, 0x30) if a[0x300 + i] & 127 == t), None); n.poke(0x80, 3)
                if s == 4: n.poke(0x5B, 1)
                if i is not None: X, Y, px, py = int(a[0x60 + i]), int(a[0xC0 + i]), int(a[0x60]), int(a[0xC0]); n.hold(*((["down"] if Y > py + 2 else ["up"] if Y < py - 2 else []) + (["right"] if X > px + 2 and abs(Y - py) < 6 else [])))
                r.run(3)
                if k == 130: r.shot("30_gate%d" % s)
                if m(0x81) != s: ok = 1; break
            n.pad = 0; r.run(400, each=safe); print("かくし面", s + 1, "→", m(0x81) + 1, "やられない印", "あり" if s == 4 else "なし", "残り", m(0x80)); r.shot("31_gate%d" % s)
        go(0); seen = []; last = 0
        for _ in range(9000):
            hunt(); r.run(3); a = objs(); i = next((i for i in range(0x1C, 0x30) if 6 <= a[i] <= 10 and a[0x300 + i]), None)
            if i is None: last = 0; continue
            if int(a[0x60 + i]) > 170 or int(a[0x60 + i]) < 80: n.wpoke(0x6260 + i, 130)
            c = int(a[i])
            if c != last: seen.append(c); last = c
            if c in (8, 9, 10) and ("c%d" % c) not in seen and a[0x60 + i] < 175: seen.append("c%d" % c); r.run(3); r.shot("32_bell%d" % c)
            if len(seen) > 16: break
        print("ベルの色の順", seen); print(r.sheet("sheet_c", cols=4, scale=.5))
    if "d" in part:
        for c in (1, 2, 3): go(0, c); n.poke(0x76, 0x22); n.poke(0x78, 4); r.run(200, each=safe); r.shot("40_char%d" % c)
        go(0, 0, False); r.run(300, each=safe); r.shot("41_auto"); go(0, 0, True, 2); n.poke(0x5B, 0); r.run(300); r.shot("42_2p"); print("2人用 $44 $2D $2E", m(0x44), m(0x2D), m(0x2E))
        for _ in range(900):
            r.run(6)
            if m(0x2D) == 2: break
        r.run(300); print("2人目の番", m(0x2D), "残り", m(0x80)); r.shot("43_2p_second")
        go(0); n.poke(0x5B, 0); n.poke(0x80, 1); n.pad = 0
        for _ in range(1500):
            r.run(6)
            if m(0x20) != 4 or m(0x44) not in (2, 3): break
        print("ゲームオーバー後", m(0x20), m(0x44)); r.shot("44_over"); r.run(300); r.shot("45_after"); r.tap_id("tab:3"); r.run(6); r.shot("46_rec"); r.tap_id("tab:0"); n.lib.retro_reset(); r.run(5000); r.shot("47_demo"); print("デモ", m(0x20), m(0x44), m(0x8E)); print(r.sheet("sheet_d", cols=6, scale=.45))
    if "e" in part:          # 番地を書いてエンディングへ（7面のクリア後と同じ値）→ 2周目
        go(6); n.poke(0x5B, 0); n.poke(0x81, 0xFF); n.poke(0x93, 0); n.poke(0x9F, 1); n.poke(0x21, 0); n.poke(0x22, 0); n.poke(0x44, 7); last = None; k = 0
        for _ in range(4000):
            r.run(6); c = (m(0x44), m(0x81))
            if c != last: print("エンディングから", c, "$9F", m(0x9F), "場面", m(0x20)); last = c; k += 1; r.shot("48_end%d" % k) if k < 6 else 0
            if k > 1 and c == (2, 0): break
        r.run(300); r.shot("49_loop2"); print(r.sheet("sheet_e", cols=6, scale=.45))
    print("訳し漏れ", r.missing()); r.close()
