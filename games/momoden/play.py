"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（先に tools/build.py momoden）．  python3 games/momoden/play.py [en] [a b c d e]
  a＝手を加えない通し（起動 → 題名 → はじめの家 → 世界 → 村 → 店）  b＝村と店  c＝洞窟と世界の各地・道あんない  d＝戦い  e＝天の声（神社で聞く → 題名 → 入れる → つづきから）・手帳・術"""
import os, sys; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, "..", "pacman"))
from rig import *
EN = "en" in sys.argv; r = Rig("momoden", "lang=en" if EN else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcdefgh"]; E = "en_" if EN else ""
def m(a): return int(n.ram[a])
def put(*q): [n.poke(a, v & 255) for a, v in q]
def hero(dan, hp=None, items=(), eq=(0,) * 8, art=0, pet=0, tr=0, ev=0, gold=100, vis=()):
    """段・品・術・印を書く．あとの計算（攻・守・速）はゲームの表のとおり"""
    import romdata, gamelib; R = romdata.Rom(gamelib.prg(n.romdata)); L = R.at(15, 0xF904 + (dan - 1) * 5, 5); k = R.w(15, 0xF9EA + (dan - 1) * 2) + 3; st = [L[i] + sum(R.at(15, 0xFA43 + e * 4, 3)[i - 1] for e in eq if e) for i in (1, 2, 3)]; P = ((15, 5), (5, 15), (10, 10)); [st.__setitem__(j, st[j] + P[i][j]) for i in range(3) if pet >> i & 1 for j in (0, 1)]
    put((0x4E, dan), (0x48, k), (0x49, k >> 8), (0x4C, L[4]), (0x4D, hp or L[0]), (0x4F, min(255, st[0])), (0x50, min(255, st[1])), (0x51, min(255, st[2])), (0x53, pet), (0x52, tr), (0xC6, ev), (0xAF, art), (0x4A, gold), (0x4B, gold >> 8), (0xB6, len(items)))
    for i in range(8): put((0x4D4 + i, items[i] if i < len(items) else 0), (0x4DC + i, eq[i]))
    for v in vis: put((0x4C8 + v, 1))
def boot(): n.lib.retro_reset(); r.run(1310)
def begin():
    """題名 → はじめて → お話をとばす → はじめの家 → 外"""
    boot(); r.press("start", 5, 150); r.press("start", 5, 200); r.press("start", 5, 60); r.press("up", 5, 30); r.press("start", 5, 80)
    for _ in range(70):
        r.press("a", 5, 55)
        if m(0x7F) == 0x23 and m(0x91) >= 3 and _ > 30: break
    [r.press("a", 5, 60) for _ in range(5)]
def warp(mp, v=0, w=220): r.load("field"); put((0x6A, mp)); r.run(w); put((0x92, v))
def spot(x, y, w=120):
    """世界の (x, y) へ．はごろもと同じ仕組み（重ねた控え）は使わず，家へ入って出る所を書きかえる"""
    r.load("field"); put((0x6A, 35)); r.run(160); k = m(0x91); put((0x3EA + k - 2, x), (0x3EA + k - 1, y), (0x6A, 0x80)); r.run(160 + w)
def fight(i): r.load("field") if not isinstance(i, str) else None; put((0xD7, i)); r.hold("down"); r.run(18); n.pad = 0; r.run(330)
def tabs(name): [(r.tap_id("tab:%d" % t), r.run(6), r.shot(E + name + "_t%d" % t)) for t in range(5)]; r.tap_id("tab:0")
if __name__ == "__main__":
    sys.path.insert(0, HERE)
    if "a" in part:
        r.run(700); r.shot(E + "00_logo"); r.run(700); r.shot(E + "01_title"); r.press("start", 5, 150); r.press("start", 5, 260); r.shot(E + "01_speed"); r.press("start", 5, 60); r.press("up", 5, 30); r.press("start", 5, 260); r.shot(E + "01_story"); begin(); r.shot(E + "02_home"); r.hold("down"); r.run(40); n.pad = 0; r.run(20); r.shot(E + "03_out"); print("世界", m(0x7F), m(0x38), m(0x39)); r.save("field"); tabs("06")
        r.hold("right"); r.run(40); n.pad = 0; r.run(200); r.shot(E + "07_village"); print("村", m(0x7F), r.dbg()["view"]); tabs("08"); print(r.sheet(E + "sheet_a", scale=.5, cols=6))
    if "b" in part:
        for v in range(1, 16): warp(v); r.shot(E + "1_v%02d" % v)
        r.load("field"); hero(9, items=(2, 3, 5), eq=(14, 31, 18, 26, 0, 0, 0, 0), gold=1200); r.save("rich")
        for b, v in ((16, 2), (17, 2), (18, 3), (19, 3), (20, 13), (21, 3), (22, 3), (23, 3), (24, 7), (25, 7), (28, 9), (29, 0), (33, 0), (35, 0), (36, 0), (37, 4), (38, 7)): r.load("rich"); put((0x6A, b)); r.run(220); put((0x92, v)); r.run(12); r.shot(E + "2_r%02d" % b)
        print(r.sheet(E + "sheet_b", scale=.45, cols=7))
    if "c" in part:
        for c in (40, 42, 44, 45, 47, 48, 50, 52, 53, 55, 56, 58, 61, 64, 65, 70, 72): warp(c); r.shot(E + "3_c%02d" % c)
        for i, (x, y) in enumerate(((60, 85), (100, 140), (47, 62), (150, 180), (205, 100), (130, 214), (21, 130))): spot(x, y); hero(4 + i * 5, art=0xFF if i > 3 else 7, pet=7, gold=5000); r.run(12); r.shot(E + "3_w%d" % i); print("世界", m(0x7F), m(0x38), m(0x39), r.dbg()["view"])
        print(r.sheet(E + "sheet_c", scale=.45, cols=6))
    if "d" in part:
        for i, (f, d, eq, it, art, pet) in enumerate(((1, 1, (0,) * 8, (), 0, 0), (10, 5, (14, 30, 17, 26, 0, 0, 0, 0), (2,), 1, 0), (27, 10, (14, 31, 19, 26, 0, 0, 0, 16), (2, 5), 7, 1), (51, 20, (15, 34, 22, 27, 9, 47, 13, 16), (40, 42), 0x1F, 3), (45, 19, (15, 34, 22, 27, 9, 47, 13, 16), (40, 49), 0x1F, 3), (68, 30, (15, 36, 24, 28, 10, 47, 13, 16), (42, 54), 0x3F, 3), (81, 38, (15, 36, 25, 28, 10, 47, 13, 16), (42, 54), 0xFF, 7), (83, 40, (15, 41, 25, 28, 10, 47, 13, 16), (42, 54), 0xFF, 7), (34, 12, (0,) * 8, (), 3, 1))):
            r.load("field"); hero(d, items=it, eq=eq, art=art, pet=pet); put((0xD7, f)); r.hold("down"); r.run(18); n.pad = 0; r.run(330); r.shot(E + "4_f%02d" % f); print(f, r.dbg()["foe"])
        print(r.sheet(E + "sheet_d", scale=.5, cols=5))
    if "e" in part:        # 神社で 天の声を聞く → 写る → リセット →「つづき」で 下画面のとおりに打つ → 同じ所から
        import romdata, gamelib; R = romdata.Rom(gamelib.prg(n.romdata)); kb = list(R.at(11, 0xB76D, 65))
        r.load("field"); hero(12, items=(2, 2, 5, 40), eq=(14, 31, 19, 27, 0, 0, 13, 16), art=7, pet=3, tr=4, ev=3, gold=4321, vis=(0, 1, 2)); put((0xC4, 2), (0x6A, 1)); r.run(220); put((0x6A, 22)); r.run(220); r.hold("up"); r.run(60); n.pad = 0; r.run(10); r.shot(E + "5_shrine")
        for _ in range(20):
            r.press("a", 5, 70)
            if r.dbg()["voices"]: break
        r.run(60); r.shot(E + "5_heard"); c = r.dbg()["v0"]; old = {a: m(a) for a in (0x4E, 0x48, 0x49, 0x4A, 0x4B, 0x16, 0xAF, 0x53, 0x52, 0xC6, 0xC4, 0xB6)}; print("写した数", r.dbg()["voices"], "字", len(c)); [r.press("a", 5, 70) for _ in range(3)]; r.tap_id("tab:3"); r.run(6); r.shot(E + "5_voice"); r.tap_id("tab:0")
        boot(); r.again = True; r.run(6); r.shot(E + "5_title"); r.run(60); r.press("down", 5, 30); r.press("start", 5, 260)
        if r.dbg()["view"] != "enter": r.press("start", 5, 260)
        r.shot(E + "5_enter"); print("入れる画面", r.dbg()["entry"])
        r.run(120); r.tap_id("vo:0")
        ln = lambda: next((i for i in range(38) if m(0x51E + i) == 255), 38)
        def key(v):
            k = kb.index(v); x, y = k % 13, k // 13; l = ln()
            while m(0x519) != x: r.press("right", 4, 9)
            while m(0x51A) != y: r.press("down" if m(0x51A) < y else "up", 4, 9)
            for _ in range(1):
                r.press("a", 5, 14)
        def menu(k):
            while m(0x519) != 11: r.press("right", 4, 9)
            while m(0x51A) != 4: r.press("down", 4, 9)
            r.press("down", 4, 10); [r.press("down", 4, 10) for _ in range(k)]; r.press("a", 5, 14)
        for i, v in enumerate(c):
            if i == 6: key((v + 1) & 31); r.shot(E + "5_wrong"); menu(1); r.press("up", 4, 10); r.press("up", 4, 10); print("もどったあと", m(0x54A), m(0x519), m(0x51A))
            if i == 20: r.shot(E + "5_mid")
            key(v)
        r.run(12); r.shot(E + "5_full"); print("打った字", r.dbg()["typed"] == c)
        menu(4)
        r.run(400); [r.press("a", 5, 60) for _ in range(3)]; r.shot(E + "5_again"); print("もどった値", all(m(a) == v for a, v in old.items()), {hex(a): (v, m(a)) for a, v in old.items() if m(a) != v}, r.dbg()["view"]); print(r.sheet(E + "sheet_e", scale=.5, cols=5))
    if "f" in part:        # 道あんない・手帳・術のヒント・鬼ずかん
        spot(60, 120); hero(8, items=(2, 2, 3), eq=(14, 31, 18, 26, 0, 0, 0, 0), art=1, pet=1, ev=1, gold=900, vis=(0, 1)); r.run(12); r.tap_id("tab:1"); r.run(4); r.tap_id("ws:p33"); r.run(4); r.shot(E + "6_sel"); r.tap_id("go"); r.run(8); r.shot(E + "6_go"); print("道", {k: r.dbg()[k] for k in ("route", "next", "none")})
        r.tap_id("tab:1"); r.run(4); r.shot(E + "6_line"); r.tap_id("wz"); r.run(4); r.shot(E + "6_zoom"); r.tap_id("wz"); r.tap_id("tab:2"); r.run(4); r.shot(E + "6_momo"); r.tap_id("art:2"); [r.tap_id("ahint:2") for _ in range(3)]; r.run(4); r.shot(E + "6_art"); r.tap_id("close"); r.tap_id("it:31"); r.run(4); r.shot(E + "6_item"); r.tap_id("tab:4"); r.run(4); r.shot(E + "6_note"); g = r.dbg()["goals"][0]; [r.tap_id("hint:" + g) for _ in range(3)]; r.run(4); r.shot(E + "6_hint"); r.tap_id("side:1"); r.run(4); r.shot(E + "6_yori"); r.tap_id("y:4"); r.run(4); r.shot(E + "6_yori1"); r.tap_id("side:2"); r.run(4); r.shot(E + "6_zukan"); r.tap_id("tab:0"); r.run(6); i = int(r.js("K.hits.filter(h=>h[0].startsWith('mon:'))[0][0].slice(4)")); r.tap_id("mon:%d" % i); r.run(4); r.shot(E + "6_mon"); print(r.sheet(E + "sheet_f", scale=.5, cols=5))
    if "h" in part:        # 村の建物をさわる・終わり近くの桃太郎・おじいさん・全滅
        for v in (3, 4, 7, 9): 
            r.load("field"); hero(12, items=(2, 5, 52), eq=(14, 31, 19, 27, 0, 0, 13, 16), art=7, pet=3, tr=4, ev=3, gold=2500); put((0x6A, v)); r.run(220); ks = [h for h in r.js("K.hits.map(h=>h[0])") if h.startswith("d:")]; sn = set()
            for h in ks:
                i = int(h[2:]); d = r.js("MD.map[%d].d[%d]" % (v, i)); q = d[2] if d[2] != 25 else "h%d" % d[3]
                if q in sn or (d[2] == 25 and d[3] not in (27, 35, 40, 42)): continue
                sn.add(q); r.js("window.__n=1"); r.tap_id(h); r.run(3); (v == 7 or q in (16, 17, 18, 19, 21, 22, 23, 37, 28)) and (v in (4, 7) or q in (17, 28)) and r.shot(E + "9_v%d_%s" % (v, q)); "close" in r.js("K.hits.map(h=>h[0])") and r.tap_id("close"); r.run(2)
            r.tap_id("big"); r.run(3); r.shot(E + "9_big%d" % v)
        r.load("field"); hero(44, items=(38, 42, 51, 54, 40, 41, 49, 2), eq=(15, 41, 25, 28, 10, 47, 13, 16), art=0xFF, pet=7, tr=0x1F, ev=0xBF, gold=65000, vis=range(10)); put((0xC4, 50)); r.run(12); [(r.tap_id("tab:%d" % t), r.run(5), r.shot(E + "9_end%d" % t)) for t in (2, 3, 4)]; print("字数", len(r.dbg()["code"])); r.tap_id("tab:0")
        put((0xC8, 12), (0x16, 75), (0x4D, 1)); r.run(12); r.tap_id("tab:2"); r.run(5); r.shot(E + "9_old"); r.tap_id("tab:0")
        r.load("field"); hero(2, hp=1, gold=77); put((0xD7, 27)); r.hold("down"); r.run(18); n.pad = 0; r.run(200)
        for _ in range(30):
            r.press("a", 5, 40)
            if not m(0x86) and m(0x7F) == 22: break
        r.shot(E + "9_dead"); [r.press("a", 5, 60) for _ in range(6)]; r.shot(E + "9_dead2"); print("たおれた後", m(0x7F), m(0x4D), m(0x4A), r.dbg()["view"]); print(r.sheet(E + "sheet_h", scale=.5, cols=7))
    if "g" in part:        # 道あんないの とおりに 歩いて 着くか（鬼は 出ないようにする）
        for (x, y), tg, art in (((60, 120), "p33", 4), ((38, 198), "v2", 0), ((38, 198), "p30", 0), ((186, 120), "v15", 4)):
            spot(x, y); hero(30, art=art, ev=0xFF); r.run(12); r.tap_id("tab:1"); r.js("window.__t=1"); [r.tap_id("wp") for _ in range(3) if not any(h == "ws:" + tg for h in r.js("K.hits.map(h=>h[0])"))]; r.tap_id("ws:" + tg); r.run(2); r.tap_id("go"); r.run(6); d0 = r.dbg()["route"]; k = 0; st = 0; pos = None
            while k < 900 and m(0x7F) in (0, *range(40, 73)):
                put((0xD6, 0x70)); r.run(2); q = r.dbg()["next"]; k += 1
                if not q or len(q) < 2: break
                a, b = q[0], q[1]
                if a[0] != b[0]: r.run(60); continue
                dx, dy = b[1] - a[1], b[2] - a[2]; r.hold("right" if dx > 0 else "left" if dx < 0 else "down" if dy > 0 else "up"); r.run(10); n.pad = 0; r.run(8); z = (m(0x7F), m(0x38), m(0x39)); st = st + 1 if z == pos else 0; pos = z
                if st > 12: break
            r.run(120); print(tg, "はじめの歩数", d0, "着いた所", m(0x7F), m(0x38), m(0x39), "くり返し", k); r.shot(E + "7_" + tg)
    print("訳し漏れ", r.missing(), "誤り", r.errs); r.close()
