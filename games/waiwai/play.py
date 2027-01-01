"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮る（先に capture_*.py と tools/build.py waiwai）． python3 games/waiwai/play.py [en] [a b c]
a 題名・基地・1面・交代・ピンチ・タブ・スタート画面   b 6つの面の部屋と道あんない   c 道あんないの通りに 階段の出入り口を 1 つずつ本当に使って，カギ・ボス・牢まで行く（出入り口の前までは位置を書いて運ぶ），仲間を助ける"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "pacman")); sys.path.insert(0, H)
from rig import *
import ww
r = Rig("waiwai", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abc"] or list("abc")
def m(a): return int(n.ram[a])
def full(_=None):
    for i in range(8): n.poke(0x7D0 + i, 14)
def enter(s, k, p=0):
    import pickle; n.load_state(pickle.load(open(os.path.join(ww.CACHE, "st%d.st" % (s + 1)), "rb"))); n.run(1); full()
    for a, v in ((0x31, k), (0x32, p), (0x37, 0), (0x30, 1)): n.poke(a, v)
    for _ in range(200):
        n.run(1)
        if m(0x30) == 0x0A: break
    r.again = True; r.run(12, each=full)
def put(x, y):
    """部屋の中の x へ運ぶ．画面のまん中あたりになるように流れも書く（部屋を作り直して 絵を合わせる）"""
    s, k = m(0x36), m(0x31); p = min(x // 256, m(0x69)); got, fl = m(0x7D8), [m(0x7B0 + i) for i in range(16)]; key = m(0x7DF); n.poke(0x32, p); n.poke(0x37, 0); n.poke(0x30, 1)
    for _ in range(200):
        n.run(1)
        if m(0x30) == 0x0A: break
    for a, v in [(0x3A0, max(8, min(248, x - p * 256))), (0x360, y), (0x7DF, key)]: n.poke(a, v)
    n.run(1); full(); r.again = True


if __name__ == "__main__":
    if "a" in part:
        r.run(300); r.shot("01_title"); r.load("lab"); r.run(12); r.shot("02_base"); r.load("sel"); r.run(12); r.shot("03_select"); r.load("st1"); r.run(30); r.shot("04_start"); r.tap_id("ch:1"); r.run(20); r.shot("05_switch"); print("交代", m(0x7CA))
        r.hold("right"); r.run(400, each=full); n.pad = 0; r.shot("06_walk"); n.poke(0x7D1, 2); r.run(12); r.shot("07_pinch"); r.tap_id("best"); r.run(20); print("げんきな人へ", m(0x7CA)); n.poke(0x7D8, 0xFF); full(); n.poke(0x7B2, 0xFF); n.poke(0x7B1, 2); n.poke(0x7DD, 88); r.run(12); r.shot("08_all"); r.tap_id("ch:6"); r.run(20); r.shot("09_moai")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("go:home"); r.run(6); r.shot("14_home"); r.tap_id("wd:3"); r.run(6); r.shot("15_castle"); r.tap_id("tab:0"); r.press("start", 5, 60); r.shot("16_status"); print(r.sheet("sheet_a", cols=6, scale=.5))
    if "b" in part:
        for s in range(6):
            for k, p in (((1, 4), (4, 1)), ((3, 1), (7, 2)), ((2, 0), (7, 0)), ((4, 2), (8, 0)), ((1, 1), (7, 0)), ((1, 1), (7, 2)))[s]: enter(s, k, p); r.run(60, each=full); r.shot("2%d_r%d" % (s, k))
            r.tap_id("tab:1"); r.run(6, each=full); r.shot("2%d_map" % s); r.tap_id("tab:0")
        print(r.sheet("sheet_b", cols=6, scale=.5))
    if "c" in part:
        for s in range(6):
            enter(s, 0); n.poke(0x7D8, 3); n.poke(0x7B0, 0); n.poke(0x7DF, 0); r.run(12, each=full); used = bad = 0
            for step in range(60):
                d = r.dbg()
                if d["goal"] is None:
                    r.run(120, each=full); d = r.dbg()
                if d["goal"] is None: print("   道が 出ない", s + 1, [m(a) for a in (0x30, 0x31, 0x32, 0x37, 0x3A0, 0x360)]); break
                if not d["route"] and d["goal"] == "home": break
                if d["route"]:
                    a, x, y, t, to, tx, ty = d["route"][0]
                    for dx in (0, 3, -3, 5, -5):          # 敵に当たると はじかれるので，少しずらして やり直す
                        put(x + dx, y); n.run(2); n.hold("up" if t < 2 else "down")
                        for q in range(260):
                            full(); n.run(1)
                            if m(0x31) != a and m(0x144) not in (2, 3): break
                            if to == a and q > 150: break
                        n.pad = 0
                        if to == a or m(0x31) != a: break
                    if to == a: put(tx, ty)
                    r.again = True; r.run(30, each=full); used += 1
                    if m(0x31) != to: bad += 1; print("   違う部屋", s + 1, a, "→", to, "実際", m(0x31), (x, y, t), "場面", m(0x30)); n.poke(0x31, to); put(tx, ty); r.run(12, each=full)
                else:
                    g = d["goal"]; r.shot("3%d_%s" % (s, g[:4]))
                    if g == "jail":
                        j = r.js("WW.jail[%d]" % s); 
                        for _ in range(4):
                            put(j[1] * 256 + j[2], j[3]); n.run(20); n.hold("down"); n.run(20); n.pad = 0; n.run(60)
                            if m(0x7D8) != 3: break
                        r.again = True; r.run(300, each=full); r.shot("3%d_saved" % s)
                        if m(0x7D8) == 3: print("   助けられない"); break
                    elif g == "boss":
                        if s == 2: n.poke(0x7B0, 4); n.poke(0x7D8, 3 | 16)
                        else: n.poke(0x7B0, 1 << s); n.poke(0x7DF, 1)
                        r.run(12, each=full)
                    else: n.poke(0x7B0, 1 << s); n.poke(0x7DF, 1); r.run(12, each=full)
            print("面", s + 1, "使った階段", used, "違った", bad, "仲間 %02X" % m(0x7D8), "終わり", r.dbg()["goal"]); r.shot("3%d_end" % s)
        print(r.sheet("sheet_c", cols=6, scale=.45))
    print("訳し漏れ", r.missing()); r.close()
