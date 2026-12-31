"""ゲーム自身に描かせて，町の全体（2560×2560）の絵を撮る．町は 512×512 の区画が 5×5．絵の部品は区画を移るたびに読みかえられるので，
電源投入 → 家族に挨拶 → 幼稚園の門まで話を進め，そこから主人公の位置を少しずつ書いて全部の区画を一筆書きで回り，区画ごとに並び（ROM $DE0000）と VRAM から組み立てる．
出力: .cache/gokinjo/town/<横>_<縦>.png（512×512），all.png（800×800）．ROM 由来の絵なので git には入れない"""
import os, sys, zlib
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import numpy as np
from PIL import Image
import retro
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "gokinjo", "town")
TOUR = [(3, 0), (4, 0), (4, 1), (4, 2), (4, 3), (4, 4), (3, 4), (3, 3), (3, 2), (3, 1), (2, 1), (2, 2), (2, 3), (2, 4), (1, 4), (1, 3), (1, 2), (0, 2), (0, 3), (0, 4), (0, 3), (0, 2), (0, 1), (0, 0), (1, 0), (1, 1)]
n = Nes(game="gokinjo")


def w(a): b = n.peek(0x7E0000 + a, 2); return int(b[0]) | int(b[1]) << 8
def mv(x, y):
    for a, v in ((0x378E, x), (0x380E, y)): n.poke(0x7E0000 + a, v & 255); n.poke(0x7E0001 + a, v >> 8)
def hold(k, t): n.hold(k); n.run(t); n.pad = 0; n.run(4)
def tap(k, times, wait):
    for i in range(times): n.press(k, 4, wait)
def to(x, y):
    for i in range(900):
        X, Y = w(0x378E), w(0x380E)
        if (X, Y) == (x, y): break
        dx = max(-4, min(4, x - X)); dy = 0 if dx else max(-4, min(4, y - Y)); mv(X + dx, Y + dy); n.run(1)
    n.run(20)
def text():      # 文の窓が出ているか
    c = 0
    for m in (0xB000, 0xB800):
        v = np.frombuffer(n.peek(0x1000000 | m, 0x700).tobytes(), "<u2"); u, k = np.unique(v, return_counts=True); c += int(len(v) - k.max())
    return c > 70
def talk(k):
    had = False; z = 0
    for i in range(k):
        n.press("a", 4, 50)
        if text(): had = True; z = 0
        else: z += 1
        if z >= (1 if had else 3): break


def story():
    n.run(2400); hold("start", 5); n.run(60); tap("a", 20, 120); n.run(60); tap("a", 1, 140); hold("start", 5); n.run(140); tap("a", 3, 120); n.run(60)
    tap("a", 1, 140); hold("start", 5); n.run(140); tap("a", 30, 50); n.run(60)
    hold("right", 40); hold("down", 12); talk(12); to(135, 240); hold("left", 8); talk(12); to(423, 224); hold("right", 10); talk(12); to(288, 251); hold("down", 30); n.run(180)
    to(351, 318); hold("left", 16); tap("a", 3, 90); talk(14); to(247, 400); hold("down", 10); talk(10); n.run(200); talk(30); tap("a", 66, 100); n.run(100); tap("a", 3, 100)


def render(ax, ay):
    W = w(0x18993) // 2; a = np.frombuffer(n.peek(0xDE0000, W * 160 * 2).tobytes(), "<u2").reshape(160, W); D = np.frombuffer(n.peek(0x7F6993, 0x2000).tobytes(), "<u2"); v = n.vram; pal = n.palette(); T = retro.tiles(v[:0x8000].tobytes(), 4); out = np.zeros((512, 512, 3), np.uint8); M = {}
    for y in range(32):
        for x in range(32):
            i = int(a[ay * 32 + y, ax * 32 + x]) & 0x1FFB
            if i not in M:
                q = np.zeros((16, 16, 3), np.uint8); q[:] = pal[0]
                for k in range(4):
                    e = int(D[(i >> 3) * 4 + k]); t = T[e & 1023]
                    if e & 0x4000: t = t[:, ::-1]
                    if e & 0x8000: t = t[::-1]
                    z = q[(k >> 1) * 8:(k >> 1) * 8 + 8, (k & 1) * 8:(k & 1) * 8 + 8]; m = t > 0; z[m] = pal[(e >> 10 & 7) * 16 + t][m]
                if i & 1: q = q[:, ::-1]
                if i & 2: q = q[::-1]
                M[i] = q
            out[y * 16:y * 16 + 16, x * 16:x * 16 + 16] = M[i]
    return out


def area(): return min(4, w(0x16957) // 512), min(4, w(0x16959) // 512)
def sig(): v = n.vram; return zlib.crc32(v[384 * 32:640 * 32].tobytes()), zlib.crc32(v[640 * 32:896 * 32].tobytes())
def walk(tx, ty, sp):
    for t in range(1500):
        X, Y = w(0x378E), w(0x380E)
        if abs(X - tx) <= sp and abs(Y - ty) <= sp: return
        dx = max(-sp, min(sp, tx - X)); dy = 0 if dx else max(-sp, min(sp, ty - Y)); mv(X + dx, Y + dy); n.run(1)


def enter(b):      # 区画のまんなかから，となりの区画へ入り，絵の読みかえが済むまで待つ
    a = area(); dx, dy = b[0] - a[0], b[1] - a[1]; walk(a[0] * 512 + 256, a[1] * 512 + 256, 3); k = 0; c = (b[0] * 512 + 256, b[1] * 512 + 256)
    while area() != b and k < 600: X, Y = w(0x378E), w(0x380E); mv(X + dx * 3, Y + dy * 3); n.run(1); k += 1
    for k in range(400):
        X, Y = w(0x378E), w(0x380E); gx, gy = (c[0] - X) * dx > 3, (c[1] - Y) * dy > 3
        if gx or gy: mv(X + dx * 3 if gx else X, Y + dy * 3 if gy else Y)
        n.run(1)
        if k > 200 and sig()[0] == sig()[1]: break
    n.run(30)


def main():
    os.makedirs(C, exist_ok=True); story(); n.press("up", 60, 4); n.press("up", 60, 4); assert w(0x1697D) & 255 == 0xDE and area() == (2, 0), "町に出られません"
    G = {(2, 0): render(2, 0)}
    for b in TOUR:
        enter(b)
        if b not in G: G[b] = render(*b)
    B = np.zeros((2560, 2560, 3), np.uint8)
    for (x, y), im in G.items(): B[y * 512:y * 512 + 512, x * 512:x * 512 + 512] = im; Image.fromarray(im).save(os.path.join(C, "%d_%d.png" % (x, y)))
    Image.fromarray(B).resize((800, 800), Image.LANCZOS).save(os.path.join(C, "all.png")); print("区画", len(G))


if __name__ == "__main__": main()
