"""組み立てる前に，1 枚の画面として並べて見る"""
import sys; from gfx import *; import house as H, scenes as S, actor as AC, foes as FO
def lift(im, x, h, P):
    if h: im[176 - h:176, x:x + 48] = LFT(h, P)
def liftart(h):
    A = Art(48, 48, 0); A.a[:] = 2; A.a[:, 0] = A.a[:, 47] = 1; A.shima(A.R(0, 8, 48, 48), 1, 8); A.shima(A.R(0, 8, 48, 48), 1, 16, vert=False); A.a[0:8] = 3; A.a[0] = 1; A.a[7] = 1; A.a[3, 2::4] = 2; A.a[8:, 0] = 1; A.a[:, 0] = A.a[:, 47] = 1; return A.a[:h]
def LFT(h, P): return RGB[np.array(P[3])[liftart(h)]]
def spr(im, a, x, y, pal, flip=False):
    a = a[:, ::-1] if flip else a; ys, xs = np.nonzero(a); X, Y = xs + x, ys + y; k = (X >= 0) & (X < 256) & (Y >= 0) & (Y < 240); im[Y[k], X[k]] = RGB[np.array(pal)[a[ys[k], xs[k]]]]
def screen(n, back, lifts=(0, 40, 16), fr=0, sp=()):
    a, b, P = S.SCENES[n]; A = (b if back else a)(); im = np.zeros((240, 256, 3), np.uint8); im[:] = RGB[K]
    pd = np.vstack([A.a[:104], np.full((8, 256), P[0][0])]); q, at = quant(pd, P, "遠見"); im[24:128] = show(q, at, P)[:104]; q, at = quant(A.a[104:152], P, "前場"); im[128:176] = show(q, at, P)
    fr0 = np.tile(H.fringe(), (1, 8)); fr0 = np.where(fr0 == 1, P[0][0], fr0); im[16:24] = RGB[fr0]
    c0 = RGB[np.array([K, K, 0x16, 0x37])]
    for i in range(5): im[0:16, 8 + i * 9:16 + i * 9] = c0[np.vstack([H.G["LAN1"], H.G["LAN1b"]]) if i < 4 else np.vstack([H.G["LAN0"], H.G["LAN0b"]])]
    im[0:16, 64:80] = c0[H.G["FACE"]]; im[0:16, 128:144] = c0[H.G["FAN"]]; g = H.gauge()
    for k in range(5): im[6:14, 80 + k * 8:88 + k * 8] = c0[g[4 if k < 3 else 0]]; im[6:14, 144 + k * 8:152 + k * 8] = c0[g[4 if k < 4 else 0]]
    for i, h in enumerate(lifts): lift(im, S.LIFT[i], h, P)
    im[176:184] = RGB[np.tile(H.floor(), (1, 4))]; im[184:192] = 0
    au = np.tile(H.audience(fr), (1, 2)); au[:, 8:40] = H.runway(); im[192:240] = RGB[au[:48]]
    for a_, x, y, pal, fl in sp: spr(im, a_, x, y, pal, fl)
    return im
if __name__ == "__main__":
    n = int(sys.argv[2]); HP = [0, K, 0x16, 0x20]; EP = [0, K, 0x17, 0x37]; E = FO.E
    o = [screen(n, 0, sp=[(AC.F["slash1"], 70, 176 - 46, HP, 0), (E["mino2"], 122, 176 - 40 - 25, EP, 1), (E["mino0"], 200, 176 - 41, EP, 1), (E["nin0"], 150, 153, EP, 1)]), screen(n, 1, (48, 0, 0), 2, sp=[(AC.F["mie1"], 100, 130, HP, 0), (FO.MOUSE["up0"], 236, 160, EP, 0)])]
    save(np.hstack(o), sys.argv[1], 3)
