"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮る（先に capture_*.py と tools/build.py smbusa）． python3 games/smbusa/play.py [us] [en] [a b c]
a 題名・人えらび・1-1・交代・薬を投げて裏の世界でキノコを取る・タブ・やられる・ゲームオーバー   b 20 コースの はじめと 途中の区画（行き先の表を書いて入る）・ボス   c 道あんないの 出口を 1 つずつ本当に使って ゴールの画面まで行く（出口の前までは 位置を書いて運ぶ）"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "pacman")); sys.path.insert(0, H)
from rig import *
US = "us" in sys.argv; r = Rig("smbusa", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abc"] or list("abc")
def m(a): return int(n.ram[a])
def full(_=None): n.poke(0x4C2, 0x1F + 16 * m(0x4C3)); n.poke(0x4ED, 5)
def choose(k=0, l=0):
    n.lib.retro_reset(); r.again = True; r.run(100); r.press("start", 5, 180)
    if l: n.poke(0x531, l); n.poke(0x4E7, l); n.poke(0x635, min(6, l // 3))
    for _ in range(k): r.press("right", 5, 20)
    r.press("a", 5, 480)
def enter(l, a, p=0):
    r.load("world%d" % min(6, l // 3)); full()
    for i in range(10): n.poke(0x51D + 2 * i, l); n.poke(0x51E + 2 * i, a << 4 | p)
    n.poke(0x534, 1); n.poke(0x635, min(6, l // 3)); n.poke(0x627, 1); r.run(110, each=full)
def put(x, y, hz):
    """区画の中のドットへ運ぶ．画面が 追いつくまで 空中を 少しずつ 動かす"""
    cx, cy = m(0x14) * 256 + m(0x28), (m(0x1E) if m(0x1E) < 128 else 0) * 256 + m(0x32)
    for _ in range(900):
        dx, dy = max(-5, min(5, x - cx)), max(-5, min(5, y - cy)); cx += dx; cy += dy
        for a, v in ((0x14, cx >> 8), (0x28, cx & 255), (0x1E, 0 if hz else cy // 256), (0x32, cy % 256)): n.poke(a, v)
        full(); n.run(1)
        if not dx and not dy: break
    r.again = True


if __name__ == "__main__":
    for w in range(7): choose(0, 16 if w == 5 else 3 * w) if w else choose(); r.run(20, each=full); r.save("world%d" % w)
    if "a" in part:
        n.lib.retro_reset(); r.again = True; r.run(100); r.shot("01_title"); r.press("start", 5, 180); r.shot("02_select"); r.load("world0"); r.run(12); r.shot("03_start"); enter(0, 2); r.shot("04_field"); r.tap_id("char:3"); r.run(20); r.shot("05_luigi"); print("交代", m(0x8F))
        put(5 * 256 + 120, 100, 1); r.run(60, each=full); r.shot("06_potion")
        # 1-1 の 本物の 薬と キノコ（位置は下画面の地図から）：薬をぬき，キノコの所まで運び，投げて入る
        it = r.js("USA['0_2'].it"); mu = [q for q in it if q[0] == "m1"][0]; po = min((q for q in it if q[0] == "potion"), key=lambda q: abs(q[1] - mu[1])); print("薬", po, "キノコ", mu); n.poke(0x4C3, 0); put(po[1] * 16, po[2] * 16 - 20, 1); n.run(30); r.again = True; r.press("b", 6, 60); r.run(12); r.shot("07_hold"); print("持った", m(0x9C), [hex(m(0x90 + i)) for i in range(9) if m(0x51 + i)])
        put(mu[1] * 16 - 24, mu[2] * 16 - 24, 1); r.run(20); r.shot("08_throw"); r.press("b", 6, 60)
        for k in range(200):
            d = [i for i in range(9) if m(0x51 + i) and m(0x90 + i) == 0x3C]
            if m(0x628) == 2 or not d: break
            v = m(0x29 + d[0]) + 256 * m(0x15 + d[0]) - m(0x28) - 256 * m(0x14); r.hold("right" if v > 2 else "left" if v < -2 else "up"); r.run(1)
        n.pad = 0; r.run(60); r.shot("09_sub"); print("裏", m(0x628))
        for k in range(400):
            o = [i for i in range(9) if m(0x51 + i) and m(0x90 + i) == 0x3F]
            if m(0x4C3) or not o: break
            v = m(0x29 + o[0]) - m(0x28); r.hold(*((["right"] if v > 3 else ["left"] if v < -3 else []) + (["a"] if abs(v) > 3 and k % 40 < 20 else []) + (["b"] if abs(v) <= 5 and k % 20 < 5 else []))); r.run(1)
        n.pad = 0; r.run(40); r.shot("10_mushroom"); print("ハートの枠", m(0x4C3), "印", m(0x4FB), m(0x4FC))
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("lv:+"); r.run(6); r.shot("14_next"); r.tap_id("tab:0"); r.load("world0"); enter(0, 2); n.poke(0x4C2, 0x0F); n.poke(0x4ED, 1)
        for k in range(300):
            r.hold("right"); r.run(6)
            if m(0x50) == 7: break
        n.pad = 0; r.run(6); r.shot("15_miss"); r.run(500); r.shot("16_over"); print(r.sheet("sheet_a", cols=6, scale=.5))
    if "b" in part:
        for l in range(20):
            K = r.js("Object.keys(USA).filter(k=>k.startsWith('%d_'))" % l); enter(l, 0); r.shot("20_%02d" % l); b = r.js("(()=>{for(const k of %s)if(USA[k].boss.length){const q=USA[k].boss[USA[k].boss.length-1];return [k,q]}})()" % K)
            a = int(K[len(K) // 2].split("_")[1]); enter(l, a, 1 if r.js("USA['%d_%d'].n" % (l, a)) > 2 else 0); r.shot("21_%02d" % l)
            if b and l in (0, 2, 5, 11, 14, 19): enter(l, int(b[0].split("_")[1]), b[1][3]); r.run(30, each=full); r.shot("23_%02d" % l)
            r.tap_id("tab:1"); r.run(6, each=full); r.shot("22_%02d" % l); r.tap_id("tab:0")
        print(r.sheet("sheet_b", cols=9, scale=.4))
    if "c" in part:
        for l in range(20):
            enter(l, 0); used = bad = gate = 0
            for _ in range(14):
                d = r.dbg()
                if not d["route"]: break
                k, p, x, y, t, to = d["route"][0]; hz = r.js("USA['%s'].h" % k); a0 = m(0x532); ok = False
                if t in ("gate", "lock"): enter(l, to[1], to[2]); gate += 1; continue          # 仮面の口は ボスの 玉を 取ると 開く．ここでは 書いて進める
                if not hz: enter(l, a0, p)          # 縦の区画は，遠くから運ぶと 画面が 追いつかないので，その画面に入り直す
                for dx, dy, key in {"rocket": ((0, -20, "b"), (3, -20, "b"), (-3, -20, "b")), "jar": ((0, -36, "down"), (8, -36, "down")), "up": ((0, 50, "up"), (4, 20, "up"), (0, 90, "up")), "down": ((0, -20, "down"), (4, -40, "down"), (0, -60, "")), "left": ((8, -20, "left"), (8, -60, "left")), "right": ((-8, -20, "right"), (-8, -60, "right"))}.get(t, ((0, -16, "up"), (3, -16, "up"), (-3, -16, "up"), (0, -20, "up"))):
                    put(max(0, x * 16 + dx), max(0, y * 16 + dy), hz); n.pad = 0
                    for q in range(70 if not hz else 24 if t in ("door", "dark", "cave", "rocket") else 1): full(); n.run(1)
                    n.hold(*([key] if key else []))
                    for q in range(260):
                        full(); n.run(1)
                        if q == 90 and t in ("door", "dark", "cave", "rocket"): n.pad = 0
                        if m(0x532) != a0: ok = True; break
                        if m(0x50) == 7: break
                    n.pad = 0
                    if ok: break
                    if m(0x50) == 7: break
                r.again = True; r.run(100, each=full); used += 1
                if [m(0x531), m(0x532)] != to[:2]: bad += 1; print("   違う", l, k, "頁", p, t, (x, y), "→", to, "状態", m(0x50), "実際", m(0x531), m(0x532)); enter(l, to[1], to[2])
            d = r.dbg(); print("コース", l, "使った出口", used, "仮面", gate, "違った", bad, "終わり", d["here"], d["goal"], "道なし" if d["lost"] else ""); r.shot("3_%02d" % l)
        print(r.sheet("sheet_c", cols=7, scale=.4))
    print("訳し漏れ", r.missing()); r.close()
