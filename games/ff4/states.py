"""FF4 の確認用の状態を作る（作った状態．話を通した物ではない）： python3 games/ff4/states.py [名前 …]
  何も付けなければ全部．first だけは，はじめから自動で進めて inj.st（始まりの演出の途中）と start.st（はじめて歩ける所）を置く
  ほかは inj.st から作る．名前は下の STATES．「w0,横,縦,段」「m地図番号,横,縦,段」「b戦い番号,段」でも作れる（段＝early・mid・late・moon）
仕組み：演出の台本の読み取り位置（$09D3）を，使われていない本体 RAM（$1C00．$13 番のバンクからも見える）に書いた命令の列へ向ける．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "ff4"); os.makedirs(C, exist_ok=True); n = Nes(game="ff4")
# 段：仲間の番号，レベル，HP の基準，立てる話の印，持ち物
FLAG = {"early": [0, 3, 4], "kaipo": [0, 3, 4, 0xD, 0xE, 0xF, 0x17]}
FLAG["mid"] = FLAG["kaipo"] + [0x13, 0x12, 0x27, 0x11, 0x14, 0x15, 0x16, 0x1B, 0x2C, 0x18, 1, 0x1C, 0x1D, 0x1E, 0x1F, 0x20, 0xB, 0x21, 5, 9, 6]
FLAG["late"] = FLAG["mid"] + [0x25, 0x24, 0x2E, 0x23, 0x31, 0x26, 0x2A, 0x2F, 0xC, 0x2B, 0x30, 0x32, 7, 0x3E]
FLAG["moon"] = FLAG["late"] + [0x33, 0x19, 0xA, 0x53, 0x34, 0x35, 0x36, 0x38, 0x39, 0x3A, 0x3B, 0x3C, 0x3D, 0x3F, 0x40, 0x41, 0x42, 0x43, 0x47, 0x54, 0x44, 0x4A, 0x4B, 0x4C, 0x48]
FLAG["moon"] = [f for f in FLAG["moon"] if f not in (0x42,)]
PARTY = {"early": ([1, 2], 10, 200), "kaipo": ([1, 3, 4], 12, 240), "mid": ([0xB, 0xC, 0xD, 0xE], 27, 900), "late": ([0xB, 0xF, 0xD, 0x10, 0x11], 36, 1500), "moon": ([0xB, 0x14, 0x12, 0x10, 0x11], 54, 3400)}
CALL = {"early": [], "kaipo": [0x35], "mid": [0x35], "late": [0x31, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A], "moon": [0x31, 0x32, 0x33, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x3B, 0x3E]}
STATES = {"early_mist": ("m", 108, 4, 20, "early"), "early_world": ("w", 0, 104, 154, "early"), "early_town": ("m", 0, 16, 25, "early"), "kaipo_cave": ("m", 111, 20, 20, "kaipo"),
          "mid_world": ("w", 0, 40, 84, "mid"), "mid_town": ("m", 5, 15, 20, "mid"), "mid_castle": ("m", 42, 8, 12, "mid"), "mid_cave": ("m", 140, 10, 10, "mid"),
          "late_under": ("w", 1, 100, 86, "late"), "late_babil": ("m", 291, 16, 16, "late"), "moon_world": ("w", 2, 28, 28, "moon"), "moon_cave": ("m", 363, 20, 28, "moon"), "moon_core": ("m", 366, 17, 15, "moon"), "moon_home": ("m", 352, 16, 18, "moon"),
          "b_mist": ("b", 222, "early", 108), "b_goblin": ("b", 0, "early", 108), "b_octo": ("b", 223, "kaipo", 118), "b_magus": ("b", 232, "mid", 158), "b_mid": ("b", 100, "mid", 140), "b_kainazzo": ("b", 229, "mid", 44), "b_golbez": ("b", 438, "late", 269), "b_late": ("b", 300, "late", 291), "b_moon": ("b", 420, "moon", 363), "b_rubi": ("b", 509, "moon", 363)}


def w(a): return int(n.peek(a)[0])
def w16(a, v): n.poke(a, v & 255); n.poke(a + 1, v >> 8)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)


def first():
    n.run(600); got = False; free = 0
    for i in range(1800):
        n.press("a", 4, 12)
        if not got and w(0x6B1) and w(0x1702) == 192 and w(0x1700) == 3 and w(0x6D5) and w(0x680) == 15: save("inj"); got = True
        free = free + 1 if got and not w(0x6B1) and w(0x1700) == 3 and w(0x6D5) and w(0x680) == 15 else 0
        if free > 4: break
    print("始めて歩ける所", w(0x1702), w(0x1706), w(0x1707), "コマ", i); save("start")


def inject(one, two, fix, wait):
    """台本 one →（止まっている間に fix で強さを書く）→ 台本 two"""
    code = one + [0xE9, 0x10] * 3; at = 0x9A00 + len(one)
    for i, b in enumerate(code + two + [0xFF]): n.poke(0x1C00 + i, b)
    done = False
    for i in range(400):
        p = w(0x9D3) | w(0x9D4) << 8
        if p < 0x9A00 and not done: w16(0x9D3, 0x9A00)
        if p < 0x9A00: n.press("a", 4, 4)
        else: n.run(1)
        if p > at and not done: fix(); done = True; break
    assert done, "台本が走らない"
    n.run(wait)


def party(st):
    who, lv, hp = PARTY[st]; c = []
    for p in who:      # 大人のリディア・2度目のカインとローザは，先に子ども・1度目を入れて外す（控えから戻すため）
        pre = {0xF: 2, 0x10: 6, 0x11: 3, 0xD: 7, 0xA: 4, 0xC: 4, 0x14: 2}.get(p)
        if pre: c += [0xE7, pre, 0xE8, pre]
        if p == 0x14: c += [0xE7, 0xF, 0xE8, 0xF]
        if p != 1: c += [0xE7, p]
    return ([0xE8, 1] if who[0] != 1 else []) + c


def polish(st):
    who, lv, hp = PARTY[st]
    for i in range(5):
        a = 0x1000 + i * 64; c = w(a) & 31
        if not c: continue
        n.poke(a + 2, lv + i % 3); h = hp + i * 37; m = 20 + lv * 4; w16(a + 7, h - i * 11); w16(a + 9, h); w16(a + 11, m); w16(a + 13, m)
        x = lv * lv * lv * 7
        for o, v in ((0x3D, x), (0x37, x + lv * lv * (3 + i * 4))): n.poke(a + o, v & 255); n.poke(a + o + 1, v >> 8 & 255); n.poke(a + o + 2, v >> 16)
    for f in FLAG[st]: a = 0x1280 + (f >> 3); n.poke(a, w(a) | 1 << (f & 7))
    for i, s in enumerate(CALL[st]): n.poke(0x15C0 + i, s)
    if st != "early":
        for i, s in enumerate([0xE, 0x15, 0x13] + ([0x10, 0xB] if st in ("late", "moon") else [])): n.poke(0x1608 + i, s)
    R = n.peek(0x0FC700, 0xBB).tobytes(); rows = [r for r in R.split(b"\xff")]
    for k, c in enumerate((0xB, 0, 3, 0x11, 0, 0, 0, 0x10, 8, 9)):      # レベルで覚えるはずの魔法を足す
        v = next((i for i in range(5) if w(0x1000 + i * 64) & 31 == c and c), None)
        if v is None: continue
        got = [w(0x1560 + k * 24 + i) for i in range(24)]; got = [s for s in got if s] + [rows[k][i + 1] for i in range(0, len(rows[k]) - 1, 2) if rows[k][i] <= w(0x1002 + v * 64)]; got = list(dict.fromkeys(got))[:24]
        for i, s in enumerate(got): n.poke(0x1560 + k * 24 + i, s)
    top = {"early": 0, "kaipo": 10, "mid": 190, "late": 300, "moon": 420}[st]      # 宝：とびとびに 取ったことにする
    for i in range(top):
        if i % 7 not in (3, 5) and not 201 <= i < 256: a = 0x12A0 + (i >> 3); n.poke(a, w(a) | 1 << (i & 7))
    w16(0x16A0, 12345)
    for i, (k, q) in enumerate(((0xCE, 12), (0xCF, 5), (0xD4, 6), (0xE2, 3))): n.poke(0x1440 + i * 2, k); n.poke(0x1441 + i * 2, q)


def mapcmd(m, x, y): return [0xFE, m & 255, x, y, 0x80 if m > 255 else 0]


def make(name, spec):
    load("inj"); k = spec[0]; st = spec[2] if k == "b" else spec[4]
    if k == "w": code = [0xFE, 0xFB + spec[1], spec[2], spec[3], 0]
    elif k == "m": code = mapcmd(*spec[1:4])
    else: m = spec[3]; code = mapcmd(m, 16, 16) + [0xEC, spec[1] & 255]
    inject(party(st), code, lambda: polish(st), 700 if k != "b" else 900); save(name)
    print(name, "地図", w(0x1700), w(0x1701), w(0x1702), w(0x1706), w(0x1707), "割り込み %02x" % w(0x203), "出来事", w(0x6B1), [w(0x1000 + i * 64) & 31 for i in range(5)], flush=True)
    return n.frame[:, :, :3].copy()


def dying():
    """記録してから 戦いに負けるところ：dying.st（全滅の直前）"""
    load("early_world")
    for b, t in (("x", 200), ("up", 30), ("a", 120), ("a", 60), ("a", 60), ("a", 200)): n.press(b, 5, t)
    n.screenshot(os.path.join(C, "save.png"), 1); print("記録の印", n.peek(0x7007FC, 4))
    for _ in range(3): n.press("b", 5, 120)
    for i in range(5): w16(0x1007 + i * 64, 1 if w(0x1000 + i * 64) else 0)
    for i in range(4000):
        n.hold(("left", "up", "right", "down")[i // 2 % 4]); n.run(16); n.pad = 0
        if w(0x203) == 2: break
    n.run(200); save("dying"); n.screenshot(os.path.join(C, "dying.png"), 1); print("戦い", w(0x203), i)


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or "first" in a: first()
    if not a or "dying" in a: (make("early_world", STATES["early_world"]) if not a else 0); dying()
    pics = []
    for k, s in STATES.items():
        if not a or k in a: pics.append(make(k, s))
    for q in a:
        if "," in q:
            p = q[1:].split(",")
            pics.append(make(q.replace(",", "_"), (q[0], *map(int, p[:-1]), p[-1]) if q[0] != "b" else ("b", int(p[0]), p[1], 290 if int(p[0]) > 255 else 108)))
    if pics:      # できた状態の画面を並べて見る
        import numpy as np; h = max(x.shape[0] for x in pics); pics = [np.pad(x, ((0, h - x.shape[0]), (0, 0), (0, 0))) for x in pics]; pics += [pics[0] * 0] * (-len(pics) % 5)
        from PIL import Image; Image.fromarray(np.concatenate([np.concatenate(pics[i:i + 5], 1) for i in range(0, len(pics), 5)])).save(os.path.join(C, "states.png"))
