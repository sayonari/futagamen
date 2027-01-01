"""聖剣伝説2 の確認用の状態を作る： python3 games/seiken2/states.py [名前 扉の番号（16進） [話の段階] …]
  何も付けなければ，はじめから自動で滝つぼまで進め（title・name・story・start），そこから下の状態を作る
    early（ポトス村のまわり．レベル1）／mid（上の大地のころ）／late（失われた大陸のころ）と，それぞれの町・洞窟・戦い・主・飛行・リング・全滅
  名前と扉の番号（$C83000 の表の何番目か）を付けると，その段階（early mid late）からその扉へ入った .st を作る
仕組み：ゲームの話の命令の列を，使われていない本体 RAM（$7E3820）に書き，読み取り位置（$D1〜$D3）をそこへ向ける．作った状態で，話を通した物ではない．下画面の中では使わない"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "seiken2"); os.makedirs(C, exist_ok=True); n = Nes(game="seiken2")
H = [0x7EE000, 0x7EE200, 0x7EE400]
FLOW = {"early": {}, "mid": {0x10: 11, 0x11: 14, 0x12: 10, 0x13: 7, 0x14: 15, 0x15: 7, 0x16: 2, 0x17: 7, 0x18: 9, 0x1A: 8, 0x1B: 4, 0x1E: 7, 0x04: 2, 0x0D: 1, 0x0E: 1, 0x50: 0, 0x90: 1, 0x91: 1, 0xA8: 2, 0xA9: 2, 0x20: 3, 0x5C: 1, 0xFC: 2, 0xB8: 1, 0xB9: 2, 0xBA: 1, 0xBB: 2, 0xBC: 1, 0xBD: 2, 0xBE: 1, 0xBF: 1, 0xD0: 1, 0xD7: 1, 0xD8: 2, 0xD9: 2, 0xD3: 1}}
FLOW["late"] = {**FLOW["mid"], **{0x20: 4, 0x21: 5, 0x22: 3, 0x24: 15, 0x26: 6, 0x27: 9, 0x28: 14, 0x29: 2, 0x2B: 5, 0x2C: 3, 0x2D: 7, 0x30: 5, 0x31: 1, 0x32: 3, 0x34: 14, 0x35: 7, 0x37: 6, 0x38: 5, 0x39: 1, 0x3B: 2, 0x3C: 5, 0x3F: 6, 0x3A: 3, 0x41: 2, 0x45: 3, 0x36: 2, 0x92: 2, 0x93: 2, 0x94: 2, 0x95: 2, 0x96: 2, 0x97: 2, 0x90: 2, 0x91: 2, 0xAA: 2, 0xAB: 2, 0xAC: 2, 0xAD: 2, 0xAE: 2, 0xAF: 1, 0xFC: 7, 0xB8: 5, 0xB9: 6, 0xBA: 5, 0xBB: 6, 0xBC: 5, 0xBD: 6, 0xBE: 5, 0xBF: 6, 0xD4: 1, 0xD5: 1, 0xD6: 1}}


def p8(a): return int(n.peek(a)[0])
def p16(a): return p8(a) | p8(a + 1) << 8
def w(a, *v):
    for i, x in enumerate(v): n.poke(a + i, x & 255)
def w16(a, v): w(a, v, v >> 8)
def save(k): pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb")); n.screenshot(os.path.join(C, k + ".png"), 1); print(k, "場所 %d" % p16(0x7E00DC))
def load(k): n.load_state(pickle.load(open(os.path.join(C, k + ".st"), "rb"))); n.run(1)
def event(code, wait=60): w(0x7E3820, *code, 0); w(0x7E00D1, 0x20, 0x38, 0x7E); w(0x7E00D0, 1); n.run(wait)
def door(k, wait=240): event([0x18 | k >> 8 & 3, k & 255], wait)


def name(who, codes): w(0x7ECC00 + who * 12, *codes, *[0] * (12 - len(codes)))
def first():
    n.run(500); save("title"); n.press("start", 5, 200); n.press("b", 5, 200); save("name")
    for _ in range(3): n.press("b", 5, 60)
    n.press("start", 5, 600); save("story")
    for _ in range(60):
        n.press("b", 5, 110)
        if p16(0x7E00DC) == 0x80 and p8(0x7E00D0) == 0: break
    n.run(200); name(0, [99, 176, 182, 206, 189]); save("start")


def party(flow, lv, skill, magic, gear, weapons, items, money):
    load("start")
    for f, v in FLOW[flow].items(): w(0x7ECF00 + f, v)
    event([0x30, 0, 1, 0x30, 0xC9, 1] + ([0x2B, 1, 0x2B, 2] if len(lv) > 1 else []), 200); n.run(200)
    name(1, [98, 215, 177, 170]); name(2, [98, 217, 217, 139])
    for i, L in enumerate(lv):
        b = H[i]; t = n.peek(0xD04210 + (i * 99 + L - 1) * 8, 8); w(b + 0x181, L - 1); w(b + 0x182, *t[:2], *t[:2], t[2], t[2], *t[3:8]); w(b + 0x18D, *(n.peek(0xD04B58 + (L - 2) * 3, 3) if L > 1 else (0, 0, 0))); w(b + 0x17D, *n.peek(0xD04B58 + (L - 1) * 3, 3))
        for k in range(8):
            a = b + 0x1C0 + (k >> 1); s = min(skill[i][k], 8 if weapons[k] == 255 else (weapons[k] & 15) + 1); v = p8(a); w(a, v & 15 | s << 4 if k & 1 == 0 else v & 0xF0 | s); w(b + 0x1D0 + k, (k * 37 + i * 23) % 99 if L > 1 else 0)
            a = b + 0x1C4 + (k >> 1); s = magic[i][k]; v = p8(a); w(a, v & 15 | s << 4 if k & 1 == 0 else v & 0xF0 | s); w(b + 0x1D8 + k, (k * 29 + i * 41) % 99 if s else 0)
        for k, v in enumerate(gear[i]): w(b + 0x1E0 + k, v)
    spells = [(0, 7), (0x38, 7), (0x38, 7), (0x38, 7), (0x38, 7), (0x38, 7), (0, 7), (0x38, 0)]
    for k, (g, s) in enumerate(spells):
        if flow == "late" or flow == "mid" and k < 2: w(H[1] + 0x1C8 + k, g); w(H[2] + 0x1C8 + k, s)
    for k in range(3):
        row = [gear[i][k] | (i + 1) << 6 for i in range(len(lv)) if gear[i][k] not in (0, 0x15, 0x2A)]; row += [x + (0, 0x15, 0x2A)[k] for x in ((3, 6), (4,), (1, 2))[k]] if flow == "mid" else []
        w(0x7ECC24 + k * 12, *(row + [0xFF] * 11)[:11])
    for k, v in enumerate(weapons): w(0x7ECC54 + k, v)
    w(0x7ECC48, *([i | c << 5 for i, c in items] + [0xFF] * 12)[:12]); w(0x7ECC6A, money, money >> 8, money >> 16)
    for k in range(8):
        if weapons[k] != 255: w(0x7ECFB0 + k, weapons[k] & 15); w(0x7ECFC0 + k, max(p8(0x7ECFC0 + k), p8(0x7ECFB8 + k)))
    for i in range(len(lv)):
        for k, v in enumerate(weapons):
            if v != 255 and v >> 6 == i + 1: x = k * 9 + (v & 15); w(H[i] + 0x1E3, x, k); w(H[i] + 0x1E8, x)
    event([0x24, 0x1B, 0x2F, 0x84, 0x1F, 8, 0x35], 120); n.run(200); save(flow)


def enter(flow, d, key, wait=300):
    """段階 flow から扉 d に入った状態を作る（会話が始まったら閉じる）"""
    load(flow); door(d, wait)
    for _ in range(12):
        if not p8(0x7E00D0): break
        n.press("b", 5, 60)
    save(key)


def near(key, steps=400):
    """いちばん近い敵のほうへ歩き，画面に出たら止める"""
    for _ in range(steps // 20):
        e = [k for k in range(3) if p8(0x7EE600 + k * 0x200) == 1 and p8(0x7EE780 + k * 0x200) < 128 and p16(0x7EE782 + k * 0x200)]
        if any(p16(0x7EE620 + k * 0x200) < 240 and 30 < p16(0x7EE622 + k * 0x200) < 190 for k in e): break
        n.run(20)
    save(key)


#       段階, 扉, 名前
PLAN = [("early", 0x47, "field0"), ("early", 0x4B, "village0"), ("early", 0x58, "house0"), ("early", 0x8D, "ant"),
        ("mid", 0x06, "town1"), ("mid", 0xE3, "vault1"), ("mid", 0xA9, "forest1"), ("mid", 0xB1, "castle1"), ("mid", 0x133, "earth1"), ("mid", 0x11, "ruins1"), ("mid", 0x85, "spring1"), ("mid", 0x1F0, "moogle1"), ("mid", 0x137, "cave1"), ("mid", 0x14C, "viper"),
        ("late", 0x20A, "ice2"), ("late", 0x2CA, "frost"), ("late", 0x18B, "kakkara2"), ("late", 0x232, "fire2"), ("late", 0x151, "mino"), ("late", 0x5F, "south2"), ("late", 0x14E, "vampire"), ("late", 0x346, "empire2"), ("late", 0x298, "tower2"), ("late", 0x3B0, "under2"),
        ("late", 0x37F, "dragon"), ("late", 0x123, "jehk2"), ("late", 0x91, "fort2"), ("late", 0x304, "doppel")]


def build():
    first()
    party("early", [1], [[0] * 8], [[0] * 8], [(0, 0x16, 0x2A)], [255, 0x40, 255, 255, 255, 255, 255, 255], [], 0)
    party("mid", [18, 17, 18], [[2, 4, 2, 3, 1, 0, 1, 2], [3, 1, 0, 2, 1, 3, 1, 1], [1, 0, 1, 1, 0, 2, 3, 2]], [[0] * 8, [1, 2, 0, 0, 0, 0, 0, 0], [2, 1, 0, 0, 0, 0, 0, 0]],
          [(6, 0x19, 0x2C), (5, 0x17, 0x2D), (9, 0x1A, 0x2E)], [0x81, 0x42, 1, 0x02, 0, 0x01, 0xC0, 0], [(0, 4), (1, 2), (3, 1), (4, 3), (5, 1), (6, 1), (9, 1)], 4380)
    party("late", [52, 51, 52], [[7, 7, 6, 5, 4, 3, 5, 5], [6, 4, 3, 7, 4, 6, 3, 4], [4, 2, 5, 3, 3, 5, 7, 6]], [[0] * 8, [5, 7, 6, 4, 5, 2, 0, 6], [6, 5, 7, 6, 4, 2, 5, 0]],
          [(14, 0x23, 0x35), (13, 0x24, 0x34), (15, 0x23, 0x33)], [5, 0x46, 4, 0x85, 5, 5, 0xC5, 5], [(0, 2), (1, 4), (2, 4), (3, 3), (4, 4), (5, 4), (6, 1), (7, 1), (8, 1), (9, 1), (10, 2)], 86420)
    for flow, d, key in PLAN: enter(flow, d, key)
    load("cave1"); w16(H[0] + 0x182, 38); w16(H[1] + 0x190, 0x2000); w16(H[2] + 0x182, 90); n.run(40); save("sick")
    load("late"); event([0x1C, 0x10], 700); save("fly")
    load("mid"); n.press("y", 5, 60); save("ring")
    load("field0"); w16(H[0] + 0x1F1, 200); n.run(150); save("dead"); n.run(900); save("revive")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        a = sys.argv[1:]
        for i in range(0, len(a), 3): enter(a[i + 2], int(a[i + 1], 16), a[i])
    else: build()
