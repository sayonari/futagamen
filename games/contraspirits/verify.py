"""地図の位置の決め方が本物と合うかを，bossrig.py が残した画面ごとの場面で数える．  python3 games/contraspirits/verify.py"""
import dis, inspect, glob, re          # dis は tools/dis.py に隠される前に
from states import *
import numpy as np, romdata


def cam(off, bx, by):
    """画面の左上にある画面の番号と，その中の位置"""
    p = off // 0x80 - 1; x, y = bx & 255, by & 255
    return (p + 1, x, y) if y > 15 else (p - 1, x, y) if x >= 0xF0 else (p, x, y)


if __name__ == "__main__":
    R = romdata.Rom(gamelib.rom_bytes(G)); n = boot()
    for s in (1, 3, 6):
        b1, _ = R.side(s); P = romdata.places(s); w0 = max(c for c, r in P.values()) + 2; h0 = max(r for c, r in P.values()) + 2; A = np.zeros((h0 * 256, w0 * 256, 4), np.uint8); o = []
        for p, (c, r) in P.items(): A[r * 256:r * 256 + 256, c * 256:c * 256 + 256] = b1[p]
        for f in sorted(glob.glob(path("pg%d_*" % s)), key=lambda f: int(re.findall(r"_(\d+)", f)[0])):
            get(n, os.path.basename(f)[:-3]); best = None
            for k in range(8):          # 少し進めながら，いちばん合うコマを見る（ゆれ・爆発をさける）
                n.hold("right"); n.run(6); p, x, y = cam(w(n, 0x13BC), w(n, 0x1380), w(n, 0x1398)); F = n.frame[:224, :256].astype(int)
                if p not in P: continue
                X, Y = P[p][0] * 256 + x, P[p][1] * 256 + y; q = A[Y:Y + 224, X:X + 256]; m = q[..., 3] > 0; m[:32] = 0
                if q.shape[:2] == (224, 256) and m.sum() > 1500: best = max([best or 0] + [float((np.abs(np.roll(F, d, a) - q[..., :3]).sum(2) < 40)[m].mean()) for a in (0, 1) for d in range(-6, 2)])      # 描くのは 1 コマ後
            n.pad = 0; o.append("%s:%s" % (re.findall(r"_(\d+)", f)[0], "%.2f" % best if best is not None else "-"))
        print("面", s, " ".join(o))
