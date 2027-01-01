"""聖剣伝説3 の確認用の状態を作る： python3 games/seiken3/states.py [名前 場所の番号 組（mid late pb） …]
  何も付けなければ，はじめから自動で進めて土台の記録を作り（title・names・intro・t15・debug），そこから下の PLAN の状態を作る
    mid（中盤：デュラン・アンジェラ・リース，精霊 4 つ），late（終盤：最後のクラス，神獣 3 体を倒した所），pb（ケヴィン・シャルロット・ホークアイ，レベル 20）
  名前・場所の番号（0〜1113）・組 を付けると，その場所へ入った .st を作る
仕組み：ゲームに残っている確認用の部屋（場所 1）へ，出入り口の表（本体 RAM $7E6500・$7E6600）を書きかえて入り，そこの女神像で記録させる．
  その電池 RAM の記録を書きかえて（人・レベル・品・話の印）「コンティニュー」し，確認用の部屋の出入り口から目的の場所へ行く．話を通した状態ではない．下画面の中では使わない"""
import os, pickle, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "seiken3"); os.makedirs(C, exist_ok=True); n = Nes(game="seiken3"); ROM = gamelib.rom_bytes(gamelib.game("seiken3"))


def p8(a): return int(n.peek(a)[0])
def p16(a): return p8(a) | p8(a + 1) << 8
def w8(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x & 255)
def w16(a, v): w8(a, v, v >> 8)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); n.screenshot(os.path.join(C, k + ".png"), 1); print(k, "場所 %d" % (p16(0x7E6028) & 0x7FF), pos())
def load(k): n.run(2); n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(2)
def go(s):
    for op in s.split():
        k, _, v = op.partition(":"); v = int(v or 5)
        if k == "w": n.run(v)
        else: n.hold(*k.split("+")); n.run(v); n.pad = 0; n.run(3)


def pos(slot=0):
    sid = p8(0x7E2010 + slot); k = 0
    if not 0 < p16(0x7F0354) < 0x200: return None
    while k < p16(0x7F0354):
        a = p16(0x7F042E + k); k += 2
        if a >= 0x400 and p8(0x7F0000 + a + 0xAE) == sid: return p16(0x7F0000 + a + 0x83), p16(0x7F0000 + a + 0x87)


def exit_to(loc):
    for i in range(0x7F8):
        if (ROM[0xB49DC + i * 4 + 2] | ROM[0xB49DC + i * 4 + 3] << 8) & 0x7FF == loc: return i
    raise SystemExit("場所 %d へ行く出入り口が無い" % loc)


def first():
    """題名から，剣術大会に勝って自由に歩ける所まで → 確認用の部屋 → 記録"""
    n.run(600); n.press("start", 5, 120); n.press("start", 5, 900); save("title")
    n.press("a", 5, 200)
    for i in range(3):
        n.press("a", 5, 80)
        if i == 0: save("names")
        n.press("start", 5, 140)
    n.run(60)
    for _ in range(23): n.press("a", 5, 120)
    go("w:400")
    for i in range(60):
        n.run(20)
        if i % 4 == 0: n.press("a", 4)
    save("intro")
    for _ in range(400):
        if p16(0x7FC6F2) > 1: w16(0x7FC6F2, 1)      # 相手の体力
        w16(0x7FEDF2, 88); n.press("a", 4, 20)
        if p16(0x7FC6F2) == 0: break
    go("w:3850")
    for _ in range(12): go("a:4 w:150")
    go("up:25 right:20 up:30 a:4 w:100 a:4 w:100 down:10 left:30 down:60 down:120 right:120 up:40 right:100 left:200 w:60")
    for _ in range(160):
        go("a:4 w:130")
        if p16(0x7E6028) >> 12 == 5: break
    for _ in range(25): go("a:4 w:130")
    save("t15"); warp(1); go("down:5 a:5 w:100")      # 「位置の表示」を断ると，つづけて記録するか聞かれる
    for _ in range(4): go("a:5 w:180")
    s = n.sram[:0x800].copy(); assert bytes(s[:5]) == b"exist", "記録できていない"; np.save(os.path.join(C, "base.npy"), s); print("記録", len(s))


def warp(loc):
    """となりのマスを，行きたい場所への出入り口に見せかけて踏む"""
    i = exit_to(loc); was = p16(0x7E6028); x, y = (v >> 4 for v in pos()); s = n.peek(0x7E8700, 0x500).copy(); m = [n.peek(b, 0x100).copy() for b in (0x7E6500, 0x7E6600)]
    for k in range(1, 0x500, 2): n.poke(0x7E8700 + k, int(s[k]) | 0x80)
    e = [(x + a, y + b) for b in range(-3, 4) for a in range(-4, 5) if (a, b) != (0, 0)]
    for b in (0x7E6500, 0x7E6600):
        for k, (ex, ey) in enumerate(e): w8(b + k * 4, ex, ey, i, 0xF0 | i >> 8)
        w8(b + len(e) * 4, 255, 255)
    n.hold("down")
    for _ in range(60):
        n.run(1); q = pos()
        if q and (q[0] >> 4, q[1] >> 4) != (x, y): n.run(2); break
    n.pad = 0
    for k in range(1, 0x500, 2): n.poke(0x7E8700 + k, int(s[k]))
    for b, v in zip((0x7E6500, 0x7E6600), m):
        for k, c in enumerate(v): n.poke(b + k, int(c))
    for _ in range(600):
        n.run(1)
        if p16(0x7E6028) != was: break
    n.run(400)


# ---- 記録を作りかえる ----
def sw(s, o, v): s[o] = v & 255; s[o + 1] = v >> 8
def flag(s, v, lo=None, hi=None): a = 0x70 + v; x = int(s[a]); s[a] = (x & 15 if lo is None else lo) | (x >> 4 if hi is None else hi) << 4
KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょぁぃぅぇぉッャュョァィゥェォアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンがぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボヴ"
NAME = ["デュラン", "ケヴィン", "ホークアイ", "アンジェラ", "シャルロット", "リース"]
def learn(c, tier, d):
    p, k = (0x11BCC0 + 24 * c, 6) if tier == 0 else (0x11BD50 + 44 * (c * 2 + (d & 1)), 11) if tier == 1 else (0x11BF60 + 48 * (c * 4 + (d & 1) * 2 + (d >> 1)), 12)
    return [(ROM[p + i * 4 + 3], ROM[p + i * 4 + 1] >> 5, ROM[p + i * 4 + 1] & 31, ROM[p + i * 4]) for i in range(k) if ROM[p + i * 4 + 3] and ROM[p + i * 4] != 255]
def member(s, i, c, lv, tier, d, hp, mhp, mp, mmp, st, gear):
    B = 0x170 + i * 0xFF; s[B] = 0x80 | c; sw(s, B + 2, hp); sw(s, B + 4, mp); s[B + 6:B + 12] = st
    for o in (0x11, 0x8D): sw(s, B + o, mhp); sw(s, B + o + 2, mmp)
    s[B + 0x15] = (4, 7, 9)[tier]; sw(s, B + 0x18, 300); s[B + 0x1A] = lv - 1; s[B + 0x1C:B + 0x1F] = [c, tier, d]; s[B + 0x1F:B + 0x24] = gear; s[B + 0x9A] = c * 7
    sp = [x for x in learn(c, tier, d) if st[x[1] - 1] >= x[2]] + [(0, 0, 0, 0)] * 12
    for k in range(12): s[B + 0x75 + k] = sp[k][0]; s[B + 0x81 + k] = sp[k][3]
    nm = [0x7D if x == "ー" else 0x7F + KANA.index(x) for x in NAME[c]] + [0] * 6
    for k in range(6): sw(s, 0x46D + i * 12 + k * 2, nm[k])
    s[0x160 + i] = c; s[0x163 + c] = 2
def base(items, money):
    s = np.load(os.path.join(C, "base.npy")); s[0x163:0x169] = 0; s[0x754] = s[0x755] = s[0x78A] = s[0x78B] = 0; sw(s, 0x491, money)
    for k in range(10): s[0x756 + k], s[0x760 + k] = items[k] if k < len(items) else (0, 0)
    return s
def mid():
    s = base([(83, 9), (84, 4), (85, 3), (87, 5), (89, 2), (90, 1), (94, 1), (80, 7)], 8420); member(s, 0, 0, 34, 1, 0, 388, 520, 31, 44, (13, 11, 13, 9, 10, 9), (8, 4, 0x84, 0x4C, 0xF7)); member(s, 1, 3, 33, 1, 1, 120, 402, 52, 96, (8, 9, 8, 12, 11, 10), (0x8A, 0x28, 0xBF, 0x66, 0)); member(s, 2, 5, 33, 1, 0, 450, 470, 38, 58, (12, 12, 11, 10, 10, 9), (0xD9, 0x43, 0xE8, 0x79, 0))
    s[0x6A5 + 83], s[0x6A5 + 84], s[0x6A5 + 87], s[0x6A5 + 25] = 12, 6, 8, 3; flag(s, 0xEA, 3, 3); flag(s, 0x32, 14, 0); flag(s, 0x3C, 15, 0); return s
def late():
    s = base([(83, 2), (84, 9), (85, 9), (86, 9), (87, 9), (88, 3), (89, 9), (95, 1), (94, 1), (90, 3)], 65000); member(s, 0, 0, 52, 2, 0, 812, 880, 64, 90, (20, 16, 20, 14, 16, 15), (0x18, 9, 0x8D, 0x50, 0xFC)); member(s, 1, 3, 51, 2, 1, 402, 610, 99, 142, (15, 15, 18, 18, 19, 16), (0x9B, 0x2E, 0xCC, 0x6F, 0)); member(s, 2, 5, 51, 2, 2, 733, 760, 70, 96, (18, 18, 17, 17, 17, 17), (0xEE, 0x47, 0xF4, 0x7D, 0))
    s[0x6A5 + 84], s[0x6A5 + 86] = 40, 22
    for a in ((0xEA, 15, 15), (0x32, 14, 0), (0x3C, 15, 0), (0xE0, 1, 4), (0xC6, 3, 0), (0xB8, 15), (0xB6, 15), (0xB1, 15), (0xFB, 9, 0), (0xFA, 3, 0)): flag(s, *a)
    return s
def pb():
    s = base([(83, 5), (87, 1), (81, 4)], 1005); member(s, 0, 1, 20, 0, 0, 210, 290, 12, 22, (9, 7, 10, 7, 6, 7), (0x2D, 14, 0x95, 0x53, 0)); member(s, 1, 4, 19, 0, 0, 180, 215, 30, 38, (6, 6, 7, 8, 8, 8), (0xAB, 0x33, 0xD2, 0x6D, 0)); member(s, 2, 2, 20, 0, 0, 240, 262, 18, 28, (8, 9, 8, 8, 8, 9), (0x57, 0x1B, 0xA9, 0x5C, 0))
    for a in ((0xEA, 1, 2), (0x32, 14, 0), (0x3C, 7, 0), (0xFB, 5, 0), (0xFA, 1, 0)): flag(s, *a)
    return s


def start(s, key):
    c = int(s[0x70:0x7FE].astype(int).sum()) & 0xFFFF; sw(s, 0x7FE, c); load("title")
    for i, v in enumerate(s): n.poke(0x04000000 + i, int(v))
    go("a:5 w:500 a:5 w:250"); n.hold("a")
    for i in range(400):      # 仲間 3 人を呼び出す（$7E2EB8＝いる人の印）
        if i == 5: n.pad = 0
        n.run(1); w8(0x7E2EB8, 7)
    go("w:300 down:5 a:5 w:60 down:60"); save(key)


def enter(key, loc, flow, wait=600):
    """確認用の部屋の，左上の出入り口（4, 7）から loc へ"""
    load(flow); i = exit_to(loc)
    for b in (0x7E6500, 0x7E6600):
        for k in range(64):
            if p8(b + k * 4) == 255: break
            w8(b + k * 4 + 2, i, 0xF0 | i >> 8)
    go("down:8")
    for _ in range(200):
        if p16(0x7E6028) != 1: break
        x, y = pos(); n.hold(("left" if x > 72 else "right") if abs(x - 72) > 3 else "down" if y < 120 else "up"); n.run(1)
    n.pad = 0; n.run(wait); save(key)


#       名前, 場所, 組
PLAN = [("m_forest", 18, "mid"), ("m_desert", 527, "mid"), ("m_snow", 544, "mid"), ("m_jad", 53, "mid"), ("b_hagger", 525, "mid"), ("b_gild", 504, "mid"), ("b_moon", 907, "mid"), ("p_wend", 44, "pb"), ("p_rift", 561, "pb"), ("p_gem", 219, "pb"),
        ("l_light", 29, "late"), ("l_fire", 162, "late"), ("l_glass", 941, "late"), ("l_jung", 865, "late"), ("l_end", 1014, "late")]


def build():
    first(); start(mid(), "mid"); start(late(), "late"); start(pb(), "pb")
    for k, l, f in PLAN: enter(k, l, f)
    load("p_wend"); go("y:5 w:260"); save("menu")
    load("m_desert")
    for i in range(3): w16((0x7F0000 | p16(0x7E2040 + 2 * i)) + 0x92, 0)
    n.run(300); save("dead0"); n.run(900); save("dead1"); go("a:5 w:600"); save("dead2")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a:
        for i in range(0, len(a), 3): enter(a[i], int(a[i + 1]), a[i + 2])
    else: build()
