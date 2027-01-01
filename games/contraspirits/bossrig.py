"""横の面（1・3・6）を，やられないようにした自動操作で進み，画面ごとの場面を pg<面>_<画面>.st に残す．ボスは少し見てから体力を 0 にして通る．出た敵の種類と体力も数える．  python3 games/contraspirits/bossrig.py [ck] [面…]（ck＝面の半ばから）／ ride（4 面の場面 s4_<段階>.st）"""
from states import *


def foes(n):
    """[番地, 種類, 体力, x, y, しるし, 段階]"""
    b = n.peek(W + 0x280, 0x840); L = []; u = lambda o: int(b[o]) | int(b[o + 1]) << 8; sg = lambda v: v - 65536 if v > 32767 else v
    for o in range(0, 0x840, 0x40):
        if u(o + 0x10): L.append([0x280 + o, u(o + 0x10), sg(u(o + 6)), sg(u(o + 0xA)), sg(u(o + 0xE)), u(o + 0x16), u(o + 0x12)])
    return L


def drive(n, s, frames, each=None, kill=400):
    ys = [90, 130, 60, 170, 110, 150]; yi = 0; last = None; still = 0; hp = {}
    for f in range(frames):
        god(n); off, bx, by, mode = w(n, 0x13BC), w(n, 0x1380), w(n, 0x1398), w(n, 0x13BA); st = w(n, 0x212)
        if w(n, 0x32) != 9 or w(n, 0x1600) >= 3: break
        for q in foes(n):
            if 0 < q[2] < 0x900 and q[2] > hp.get(q[1], 0): hp[q[1]] = q[2]
        pos = (off, bx, by); still = still + 1 if pos == last else 0; last = pos
        if s == 1 and off >= 0xA00 and mode == 1 and st in (0, 2, 3, 4, 5, 12): pw(n, 0x212, 4); pw(n, 0x20E, 60); pw(n, 0x21E, 0); (pw(n, 0x20A, 132) if w(n, 0x20A) != 132 else None)      # 火の海は 上を飛ぶ
        if st in (2, 5) and still > 40 and mode == 1: pw(n, 0x212, 4); pw(n, 0x20A, 90); pw(n, 0x20E, 60)
        if st in (0, 3, 4, 12) and mode != 4 or still > 200 and st not in (7, 8, 14, 15):
            if mode == 3: pw(n, 0x20E, 60); pw(n, 0x21E, 0xFFFE)
            elif still > 30: pw(n, 0x20E, ys[yi]); pw(n, 0x21E, 0)
            else: pw(n, 0x21E, 0) if w(n, 0x20E) > 150 and w(n, 0x20E) < 300 and st == 4 else None
            if w(n, 0x20E) > 200 and w(n, 0x20E) < 400: pw(n, 0x20E, ys[yi])
        if still > 30 and still % 20 == 0 and w(n, 0x20A) > 180: pw(n, 0x20A, 110)
        if still > 60 and still % 50 == 0: yi = (yi + 1) % len(ys)
        if still > kill:
            for q in foes(n):
                if 0 < q[2] < 0xFFF and q[1] != 0x1D: pw(n, q[0] + 6, 0)
        if still == 300 and mode == 4: put(n, "boss%d_%d" % (s, off // 0x80 - 1))
        if still > 2400 and mode == 4 and still % 300 == 0:          # どうしても通れないボスは，消して画面を進める（地図を見るため）
            for q in foes(n):
                if q[0] >= 0x300: [n.poke(W + q[0] + i, 0) for i in range(0x40)]
            pw(n, 0x13BA, 1)
        b = ["right"] if mode != 3 else (["up"] if f % 40 < 20 else [])
        if f % 6 < 3: b.append("y")
        if f % 40 < 8: b.append("b")
        if still > kill and f % 130 < 4: pw(n, 0x1F8C, 5); b.append("a")          # ボムは，画面の的を 1 コマに 1 ずつ減らす
        n.hold(*b); n.run(1)
        if each and each(n, f): break
    n.pad = 0; return f, hp


def ride(n):
    """4 面：Y・B・ボムを押し続けて進み，仕切り役（種類 $64）の段階が変わるたびに s4_<段階>.st を残す"""
    for nm in ("st4", "ck4"):
        get(n, nm); last = None; stuck = 0; L = []
        for f in range(14000):
            god(n); F = foes(n); c = [q[6] for q in F if q[1] == 0x64]; stuck += 1
            if c and c[0] != last: last = c[0]; stuck = 0; L.append(last); put(n, "s4_%d" % last)
            if stuck > 900 and stuck % 120 == 0:
                for q in F:
                    if 0 < q[2] < 0xFFF: pw(n, q[0] + 6, 0)
            if stuck > 900 and f % 130 == 0: pw(n, 0x1F8C, 5)
            n.hold(*((["y"] if f % 6 < 3 else []) + (["b"] if f % 50 < 8 else []) + (["up"] if f // 60 % 3 == 0 else []) + (["right"] if f // 90 % 2 else ["left"]) + (["a"] if stuck > 900 and f % 130 < 4 else []))); n.run(1)
            if w(n, 0x32) != 9: break
        n.pad = 0; print(nm, "段階", L, "おわりの場面", w(n, 0x32)); sys.stdout.flush()


if __name__ == "__main__":
    from PIL import Image
    n = boot(); CK = "ck" in sys.argv
    if "ride" in sys.argv: ride(n); sys.exit()
    for s in [int(a) for a in sys.argv[1:] if a != "ck"] or (1, 3, 6):
        seen = {}; L = []
        def e(n, f):
            p = w(n, 0x13BC) // 0x80 - 1
            if p not in seen and f > 5: seen[p] = f; L.append((p, f, hex(w(n, 0x1380)), hex(w(n, 0x1398)), w(n, 0x13BA), hex(w(n, 0x13A4)))); put(n, "pg%d_%d" % (s, p))
        get(n, ("ck%d" if CK else "st%d") % s); f, hp = drive(n, s, 24000, e); print("面", s, f, "場面", w(n, 0x32), "画面", L); print("  体力", {"%02X" % k: v for k, v in sorted(hp.items())}); sys.stdout.flush()
