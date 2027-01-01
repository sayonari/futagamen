"""本物のゲームと下画面をつないで動かし，場面ごとの上下の写真を撮り，案内の正しさを確かめる（tools/build.py goonies を先に）． python3 games/goonies/play.py [en] [a b c d]
 a 題名・開始・面1〜6の地図・ほかのタブ   b 面1から面6まで通す（部屋の移動だけ書き込みで飛ばし，牢屋はばくだんで開け，カギを3本取り，出口を通る）→ エンディング → 2周目
 c かくし品の真下の案内・ばくだん無し・体力少ない・時間少ない・ミス・ゲームオーバー・デモ   d 下画面の言う通りに歩いてドアを通る"""
import json, os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("goonies", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
DATA = json.loads(open(os.path.join(r.g["theme_dist"], "assets", "data.js")).read()[20:-1])["areas"]
def m(a): return int(n.ram[a])
def D(): return r.dbg()
def start(): n.lib.retro_reset(); n.run(300); n.press("start", 5, 60); r.run(300); r.again = True; r.run(12)
def goto(p, x=None, y=None):
    """ゲーム自身に，そのページを描き直させる（場面の描き直し $00＝4）"""
    n.poke(0x80, p); n.poke(0x81, 0); n.poke(1, 0); n.poke(0, 4); r.run(6)
    for _ in range(60):
        if m(0) == 5: break
        r.run(6)
    r.run(12)
    if x is not None: n.poke(0x471, x); n.poke(0x461, y); r.run(6)
def safe(k=1): n.poke(0xA0, 23); n.poke(0x91, max(2, m(0x91)))


def cage(c, p, X, Y, a):
    """ばくだんで牢屋を開けて，中の物を取る（画面の端に近い牢屋は，歩いて寄れないので飛ばす）"""
    ox, oy = DATA[str(a)]["pages"][str(p)]; x = X - ox + 8; y = Y - oy + 48 + 30; before = (m(0x5DF), m(0x5D6))
    if not 30 < x < (210 if any(q[1] == p for q in DATA[str(a)]["rooms"]) else 130): return None
    for dx, away in ((16, "right"), (-16, "left")):
        goto(p, x + dx, y); n.poke(0x5F3, 1); r.run(18, each=lambda _: safe()); r.hold("down", "b"); r.run(6); r.hold(); r.run(6)
        if "bomb" not in done: done["bomb"] = 1; r.shot("2%d_bomb" % a)
        r.hold(away); r.run(42, each=lambda _: safe()); r.hold(); r.run(210, each=lambda _: safe())
        if m(0x7C0 + c) == 3: break
    for d in (("left", "right") if dx > 0 else ("right", "left")): r.hold(d); r.run(60, each=lambda _: safe())
    r.hold(); r.run(60, each=lambda _: safe()); return before, (m(0x5DF), m(0x5D6)), m(0x7C0 + c)


done = {}
if __name__ == "__main__":
    r.run(200); r.shot("01_title")
    if "a" in part:
        start(); r.shot("02_start")
        for p in (0x74, 0x2F, 0x40, 0x5F, 0x62, 0x19): goto(p); r.shot("03_%02x" % p)
        goto(0x5F); r.tap(160, 60); r.run(6); r.shot("04_near"); r.tap(160, 60)
        for g in ("goonie", "item", "exit"): r.tap_id("goal:" + g); r.run(6); r.shot("05_" + g)
        r.tap_id("tab:1"); r.run(6); r.shot("10_world"); r.tap_id("look:4"); r.run(6); r.shot("11_look"); n.poke(0x49, 0x1D); n.poke(0xA6, 5); r.tap_id("tab:2"); r.tap_id("bag:3"); r.run(6); r.shot("12_items"); r.tap_id("tab:3"); r.run(6); r.shot("13_record"); r.tap_id("tab:0"); print(r.sheet("sheet_a", cols=5, scale=.55))
    if "b" in part:
        start()
        for a in (1, 2, 4, 5, 7):
            A = DATA[str(a)]
            for c, p, X, Y in A["cages"]:
                k = 1 if p == 0x4D else m(0x7E8 + c)
                if k not in (1, 2) or p == 0x4D: continue
                q = cage(c, p, X, Y, a); done["%d-%d" % (a, c)] = k
                print("面", a, "牢屋", c, "中身", k, "（カギ，なかま）と牢屋の状態", q)
            p, X, Y = A["lock"]; ox, oy = A["pages"][str(p)]; x = X - ox; d = "left" if a in (1, 4) else "right"; goto(p); print("  カギ", m(0x5DF), "（3本に足りなければ書き足す）"); n.poke(0x5DF, 3); r.run(6); goal = D()["route"]; print("  行き先", goal and goal["goal"], goal and goal["where"])
            n.poke(0x471, min(150, x + (26 if d == "left" else -20))); n.poke(0x461, Y - oy + 48 + 46); r.hold(d)
            for _ in range(60):
                safe(); r.run(3)
                if m(0x337): break
            r.hold(); r.run(30); r.shot("3%d_exit" % a); t = 0
            while m(0xA3) == a and t < 1500: n.poke(0xA0, 23); r.run(6); t += 6
            r.run(60); print("  出口", "→ 面", m(0xA3), "記録", D()["save"]["clear"]); r.shot("4%d_next" % a)
        print(r.sheet("sheet_b", cols=5, scale=.55)); goto(0x62); r.shot("50_st6"); c = next(c for c in DATA["9"]["cages"] if m(0x7E8 + c[0]) == 1); print("面6 なかまの牢屋", c[:2], cage(c[0], c[1], c[2], c[3], 9))
        for _ in range(900):
            if m(0) == 7: break
            r.run(6, each=lambda _: safe())
        r.run(60); print("場面", m(0), "記録", D()["save"]["clear"]); r.shot("51_ending"); t = 0
        while not (m(0) == 5 and m(0xA3) == 1) and t < 6000:
            if t % 600 == 590: n.hold("start")
            r.run(10); r.hold(); t += 10
        r.run(30); print("2周目", t, "場面", m(0), "面", m(0xA3), "$92 =", m(0x92)); r.shot("52_loop2"); r.tap_id("goal:item"); r.run(6); r.shot("53_loop2_item"); r.tap_id("goal:item"); r.save("loop2")
        # 2周目のボタン（偶数周）で，かくし品が本当に出るか
        b = DATA and json.loads(open(os.path.join(r.g["theme_dist"], "assets", "data.js")).read()[20:-1])["btn"][1][1]; goto(0x6A, 0x70, 0x96); r.run(12); r.shot("54_loop2_spot"); r.hold(*[k for v, k in ((64, "b"), (8, "up"), (4, "down"), (2, "left"), (1, "right")) if b & v]); r.run(20); r.hold(); print("2周目：面1 のイヤーマスク", "出た" if m(0xA5) & 1 else "出ない", "ボタン %02X" % b); print(r.sheet("sheet_b2", cols=5, scale=.55))
    if "c" in part:
        start(); goto(0x6A, 0x70, 0x96); r.shot("60_spot"); r.hold("b"); r.run(20); r.hold(); r.run(20); r.shot("61_found"); goto(0x6B, 0x60, 0x96); n.poke(0xA0, 4); r.run(6); r.shot("62_life"); n.poke(0xA0, 23); n.poke(0x91, 0); n.poke(0x90, 0x30); r.run(6); r.shot("63_time"); n.poke(0x90, 1)
        for _ in range(200):
            r.run(6)
            if m(0) == 6: break
        r.run(12); r.shot("64_miss"); n.poke(0x46, 0)
        for _ in range(300):
            r.run(6)
            if m(0) == 5: break
        n.poke(0x90, 1); n.poke(0x91, 0); r.run(600); print("ゲームオーバー後の場面", m(0), "残り", m(0x46)); r.shot("65_over"); r.tap_id("tab:1"); r.js("DS.dbg().look(1)"); r.run(6); r.shot("66_dead"); r.tap_id("tab:0")
        for _ in range(900):
            r.run(6)
            if m(3) and m(0) == 2: break
        r.run(300); print("デモ", m(3), m(0)); r.shot("67_demo"); print(r.sheet("sheet_c", cols=5, scale=.55))
    if "d" in part:
        # 下画面の言うドア・はしごの前へ立って くぐり，目的地の部屋まで行けるか（全部の面・全部の組）
        start(); r.save("s0"); ok = bad = 0
        for a in ("2", "4", "5", "7"):
            for q in DATA[a]["ports"]:
                if q[5] != int(a): continue
                r.load("s0"); px, py = DATA[a]["pages"][str(q[1])]; x = q[2] - px
                end = any(k[1] == q[1] for k in DATA[a]["rooms"]); y = (0x5E if q[3] - py < 60 else 0xCE) if q[0] == 0 else 0xC0 if q[0] == 1 else 0x58; goto(q[1], x if end else min(158, x), y)
                if x > 158 and not end:
                    r.hold("right")
                    for _ in range(60):
                        if m(0x18) + m(0x471) >= x: break
                        n.poke(0x461, y); safe(); n.run(1)
                r.hold(); r.hold(("up", "down", "up")[q[0]])
                for _ in range(30):
                    safe(); r.run(4)
                    if m(0x80) != q[1]: break
                r.hold(); r.run(30); hit = m(0x80) == q[4]; ok += hit; bad += not hit
                if not hit: (print("  ちがう", a, q, "→", m(0x80), "x", m(0x18) + m(0x471), "y", m(0x461)), r.shot("7_%s_%d" % (a, q[1])))
        print("ドア・はしご：書いた通り", ok, "ちがう", bad)
    print("訳し漏れ", r.missing()); r.close()
