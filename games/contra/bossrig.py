"""面のはじめ（lv1.st〜）から，やられないようにした自動操作で ボスの前まで進み，場面を boss<面>.st に残す．途中で出た敵の種類と体力も数える．  python3 games/contra/bossrig.py [面…]"""
from scene import *
STOP = {1: 11, 3: 7, 5: 19, 6: 11, 7: 13, 8: 9}


def foes(n):
    r = n.ram; return [(i, int(r[0x528 + i]), int(r[0x578 + i]), int(r[0x33E + i]), int(r[0x324 + i]), int(r[0x4B8 + i])) for i in range(16) if r[0x4B8 + i]]


def indoor(n, f):
    r = n.ram; T = [q for q in foes(n) if q[1] in (0x14, 0x0A, 0x10, 0x1C, 0x1D) and 0 < q[2] < 0xF0]; b = []
    if r[0x37] in (1, 0x80) or not T: return ["up"] + (["b"] if f % 6 < 3 else []) + ([] if T or r[0x40] == 1 else [("left", "right")[f // 90 % 2]])
    for q in T:          # 部屋を早く抜けるため，的は 1 発で壊れるようにする（体力は先に数えてある）
        if 1 < q[2] < 0xF0 and r[0x40] == 1: n.poke(0x578 + q[0], 1)
    t = T[f // 120 % len(T)]; d = 128 + (t[3] - 128) * 2.5 - int(r[0x334])      # 壁に届く所は，立つ所の左右のずれの 0.4 倍
    if abs(d) > 4: b.append("right" if d > 0 else "left")
    elif t[4] >= 110: b.append("down")          # 低い的は ふせて，高い的は とんで 当てる（NOTES.md）
    if t[4] < 96 and f % 40 < 3: b.append("a")
    if f % 6 < 3: b.append("b")
    return b


def drive(n, lv, limit=12000, each=None):
    ys = [40, 176, 72, 104, 136, 56, 160, 88, 120, 190, 24]; yi = 0; last = (0, 0); still = 0; hp = {}; boss = False
    n.poke(0xAA, 0x13)
    for f in range(limit):
        r = n.ram; god(n)
        for q in foes(n):
            if q[1] not in hp or hp[q[1]] < q[2] < 0xF0: hp[q[1]] = q[2]
        loc, v = r[0x40], r[0x41]; pos = (int(r[0x64]), int(r[0x65]))
        if r[0x3B]: break
        if lv in (2, 4):
            n.hold(*indoor(n, f))
            if loc == 0x80 and r[0x64] >= (5 if lv == 2 else 8) and not r[0x73] and len(foes(n)) > 3: break
        elif v:
            n.hold("up")
            n.poke(0x31A, 72); n.poke(0xC6, 255); n.poke(0xA0, 1); n.poke(0xC4, 0)
            if r[0x84]: break
        else:
            n.hold("right", *(["b"] if f % 6 < 3 else [])); n.poke(0xC6, 0); n.poke(0xC4, 0); n.poke(0x31A, ys[yi])
            if pos == last: still += 1
            else: still = 0
            if still > 50: yi = (yi + 1) % len(ys); still = 0
            if r[0x84] or r[0x58] == 255 and still > 40: break
        last = pos; n.run(1)
        if each: each(n, f)
    n.pad = 0; return f, hp


if __name__ == "__main__":
    n = boot()
    for lv in [int(a) for a in sys.argv[1:]] or range(1, 9):
        stage(n, lv); f, hp = drive(n, lv); r = n.ram
        for _ in range(100): god(n); n.run(1)
        print("面", lv, "コマ", f, "画面", r[0x64], r[0x65], "体力の最大", {"%02X" % k: v for k, v in sorted(hp.items())}, "chr", bytes(n.ram[0x7F0:0x7F8]).hex(" ")); print("   ", ["%d:%02X hp%d @%d,%d r%d" % q for q in foes(n)]); put(n, "boss%d" % lv); n.screenshot(os.path.join(G["cache"], "boss%d.png" % lv), 1); sys.stdout.flush()
