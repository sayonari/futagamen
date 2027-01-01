"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（忍者龍剣伝 1〜3 で同じ物．先に tools/build.py <id>）．
  python3 games/<id>/play.py [us] [en] [states] [a b c d]   a＝題名〜1面と4つのタブ，b＝後の部屋，c＝ボス全部，d＝持ち替え・やられる・ゲームオーバー"""
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); GID = os.path.basename(H); G = GID[-1]; sys.path.insert(0, os.path.join(H, "..", "pacman")); sys.path.insert(0, H)
from rig import *
US = "us" in sys.argv; r = Rig(GID, "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
A = {"1": dict(room=0x6E, lives=0x76, time=0x63, hp=0x65, boss=0x66, np=0x64, art=0xC9, px=0x86, mode=(0x10, 1), bosses=(1, 9, 12, 21, 34, 45, 46, 47), rooms=(2, 6, 10, 11, 13, 16, 18, 22, 23, 27, 35, 36, 41)),
     "2": dict(room=0x7E, lives=0xA5, time=0xB1, hp=0x80, boss=0x81, np=0xAE, art=0x7D, px=0x550, mode=(0x5B, 0), bosses=(3, 8, 15, 22, 29, 34, 45, 46, 47), rooms=(1, 4, 5, 9, 10, 16, 19, 23, 26, 30, 33, 35, 40)),
     "3": dict(room=0x5F, lives=0xC4, time=0xD0, hp=0xA7, boss=0xA8, np=0xCD, art=0x9F, px=0x516, mode=(0xB4, 0x80), bosses=(3, 9, 15, 20, 29, 35, 45, 46, 47), rooms=(1, 4, 6, 7, 10, 11, 16, 18, 22, 25, 31, 36, 42))}[G]
def m(a): return int(n.ram[a])
def on(): return m(A["mode"][0]) == A["mode"][1]
def guard(_=None): n.poke(A["hp"], 16); n.poke(A["time"], 150)
def st(k): return os.path.join(r.g["cache"], "rm%02d.st" % k)
def boot():
    """電源投入 → スタートで話を飛ばす → 1-1 で動ける所まで"""
    n.lib.retro_reset(); n.run(60)
    for i in range(40):
        n.run(100); t = m(A["time"]); n.run(130)
        if on() and 0 < m(A["time"]) < t: break
        n.hold("start"); n.run(5); n.hold(); n.run(10)
    print("始まるまで", i, "部屋", m(A["room"]), "残り時間", m(A["time"]))
def give(t):
    """アイテム t を自機の位置に出して，ゲームに取らせる"""
    if G == "1": n.poke(0xC9, {8: 0x81, 9: 0x82, 10: 0x80, 11: 0x85, 7: 0x84}.get(t, 0)); return
    if G == "2":
        X = 7
        for a, v in ((0x520 + X, 0x20 | t), (0x550 + X, m(0x550)), (0x580 + X, m(0x580)), (0x4F0 + X, m(0x4F0 + X) & 0xFB), (0x48, m(0x48) | 1 << X)): n.poke(a, v)
        return
    for a, v in ((0x3E2 + 3, t), (0x51A + 3, m(0x516)), (0x592 + 3, m(0x58E)), (0x4EA + 3, 0x81)): n.poke(a, v)
def enter(base, k):
    """部屋 k の始まり：部屋の番号を書いて時間切れにし，読み直すときにもう一度その番号にする"""
    n.load_state(base); 
    if G == "1":
        n.poke(0x6D, Rm.level(k))
    n.poke(A["room"], k); n.poke(A["lives"], 5); n.poke(A["time"], 1); n.poke({"1": 0x62, "2": 0xB0, "3": 0xCF}[G], 2 if G == "1" else 1)
    for f in range(500 if G == "1" and k == 34 else 800):
        n.run(1)
        if G == "1" and k == 34 and f > 150 and m(0x8A) > 215: n.poke(0x86, 150); n.poke(0x8A, 150)      # 話から始まる部屋なので，立つ所が無い
        if G == "2":
            if m(0x7E) != k and not m(0x48) & 1: n.poke(0x7E, k)
            if k in A["bosses"] and m(0x7E) == k and not m(0x48) & 1 and f > 150 and m(0x80) == 16 and m(0x5B) == 0:
                n.poke(0x48, m(0x48) | 9); n.run(12); break
        elif G == "3" and US and 100 < f < 260 and m(0x5F) != k: n.poke(0x5F, k)
    for _ in range(12 if G != "3" else 0):                                                 # 話の画面はスタートで進める
        if on(): break
        n.hold("start"); n.run(4); n.hold(); n.run(100)
    return m(A["room"]) == k and (on() or G == "3")
def states():
    global Rm
    import njrom; raw = open(r.g["rom_path"], "rb").read(); Rm = njrom.Rom(GID, raw[16:16 + 0x20000], None)
    boot(); r.save("t1"); base = n.save_state(); bad = []
    for k in range(48):
        if not enter(base, k): bad.append(k); continue
        r.save("rm%02d" % k)
    print("入れなかった部屋", bad)
def walk(f, d="right", up=False, each=guard):
    k = 0
    while k < f: r.hold(*([d] if d else []), *(["a"] if k % 54 < 18 else []), *(["b"] if k % 24 < 6 else []), *(["up"] if up and k % 54 > 24 else [])); r.run(6, each=each); k += 6
    n.pad = 0
if __name__ == "__main__":
    if not os.path.exists(st(0)) or "states" in sys.argv: states()
    if "a" in part:
        n.lib.retro_reset(); r.run(260); r.shot("01_title"); r.press("start"); r.run(300); r.shot("02_intro"); r.load("rm00"); r.run(30); r.shot("03_start"); walk(150); r.shot("04_walk"); give(10 if G == "1" else 2); r.run(40, each=guard)
        give(8 if G == "1" else 1); r.run(40, each=guard); r.shot("05_got"); r.save("p1"); walk(260); r.shot("06_more")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6, each=guard); r.shot("1%d_tab" % t)
        r.tap_id("tab:1"); r.tap_id("rm:1"); r.tap_id("rm:1"); r.run(6, each=guard); r.shot("14_look"); r.tap_id("tab:2"); r.tap_id("b:5"); r.run(6, each=guard); r.shot("15_boss6"); r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.5, cols=6))
    if "b" in part:
        for k in A["rooms"]:
            if not os.path.exists(st(k)): print("なし", k); continue
            r.load("rm%02d" % k); r.run(60, each=guard); walk(120, "left" if m(A["px"]) > 150 else "right"); r.shot("2_rm%02d" % k); r.tap_id("tab:1"); r.run(6, each=guard); r.shot("2_rm%02d_map" % k); r.tap_id("tab:0")
        print(r.sheet("sheet_b", scale=.36, cols=9))
    if "c" in part:
        for k in A["bosses"]:
            if not os.path.exists(st(k)): print("なし", k); continue
            r.load("rm%02d" % k); give(10 if G == "1" else 2); r.run(40, each=guard); n.poke(A["np"], 40)
            if (G, k) != ("1", 34): r.run(90, each=guard); walk(60, None)
            r.run(6); r.shot("3_boss%02d" % k); print(k, r.dbg()["best"], "体力", m(A["boss"]), "部屋", m(A["room"]))
        print(r.sheet("sheet_c", scale=.5, cols=5))
    if "d" in part:
        r.load("rm00"); give(10 if G == "1" else 2); r.run(40, each=guard); give(8 if G == "1" else 1); r.run(40, each=guard); a = m(A["art"]); r.tap_id("a:2"); r.run(70, each=guard); b = m(A["art"]); np0 = m(A["np"]); r.shot("40_swap"); n.poke(A["np"], 30); r.run(30, each=guard); r.hold("up"); r.run(6); r.hold("up", "b"); r.run(6); n.pad = 0; r.run(12); r.shot("41_use"); print("持ち替え", hex(a), "→", hex(b), "忍力", 30, "→", m(A["np"])); r.run(120, each=guard)
        r.tap_id("a:%d" % (3 if G == "1" else 4)); r.run(6); r.shot("42_notyet"); lv = m(A["lives"]); n.poke(A["time"], 1); r.run(700); r.shot("43_dead"); print("残機", lv, "→", m(A["lives"]), "記録", r.dbg()["deaths"], "ストック", r.dbg()["stock"]); r.tap_id("tab:3"); r.run(6); r.shot("44_rec"); r.tap_id("tab:0")
        n.poke(A["lives"], 0); n.poke(A["time"], 1); r.run(420); r.shot("45_over1"); r.run(300); r.shot("46_over2"); r.press("start"); r.run(500); r.shot("47_after"); print("続けた あと 記録", r.dbg()["deaths"], "残機", m(A["lives"])); r.press("start"); r.run(30); r.shot("48_pause"); r.press("start"); print(r.sheet("sheet_d", scale=.5, cols=5))
    print("訳し漏れ", r.missing(), "画面の誤り", r.errs); r.close()
