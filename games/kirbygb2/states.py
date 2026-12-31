"""確認用の状態を作り，地図を照合する：
  python3 games/kirbygb2/states.py door              … .cache/kirbygb2/door.st（レベル 1 の広場，1 の扉の前）
  python3 games/kirbygb2/states.py 部屋[:x,y] …      … 1 の扉の行き先だけを書きかえた ROM の写しで部屋に入り，r<番号>.st を作って照合する（all で全部）
ROM の写しは .cache/kirbygb2/ に作り，使ったらすぐ消す（確認用だけ）"""
import os, pickle, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "..", "tools")); sys.path.insert(0, H)
from nesrun import Nes, ROOT
import k2
C = os.path.join(ROOT, ".cache", "kirbygb2"); os.makedirs(C, exist_ok=True); P = lambda n, a, v: n.poke(0x04000000 + a - 0xA000, v)


def door():
    n = Nes(game="kirbygb2"); n.run(300)
    for b, w in (("start", 100), ("start", 100), ("a", 100), ("a", 100), ("start", 100), ("a", 200), ("a", 200), ("a", 200)): n.press(b, 5, w)
    for b, t, w in (("left", 46, 60), ("right", 22, 60)): n.hold(b); n.run(t); n.pad = 0; n.run(w)
    P(n, 0xA004, 0xA8); n.run(30); pickle.dump(n.save_state(), open(os.path.join(C, "door.st"), "wb"))


def one(i, xy=None):
    rom = open(os.path.join(ROOT, "roms", "gb", "星のカービィ２ [S].gb"), "rb").read(); R = k2.Rom(rom); d = R.room(i); x, y = xy or (d["x"] + 3, d["y"] + 5); r = bytearray(rom); o = R.ptr(8 * 0x4000 + 0x10BB + 33) + 12; o = R.ptr(o)
    while not (r[o] == 10 and r[o + 1] == 11): o += 1
    r[o + 4:o + 7] = bytes([i, x, y]); p = os.path.join(C, "tmp%d.gb" % i); open(p, "wb").write(r)
    try: n = Nes(rom=p)
    finally: os.remove(p)
    n.load_state(pickle.load(open(os.path.join(C, "door.st"), "rb"))); n.hold("up"); n.run(3); n.pad = 0; n.run(60); G = lambda a, k: bytes(int(v) for v in n.peek(a, k)); w, h = G(0xDB3D, 2); hi = G(0xCD2D, h); m = b"".join(G((hi[y] + x) << 8, 256) for y in range(h) for x in range(w)); W = w * 16
    ok = sum(m[((y >> 4) * w + (x >> 4)) * 256 + (y & 15) * 16 + (x & 15)] == d["full"][y * W + x] for y in range(h * 16) for x in range(W)); g, q = R.tiles(d["set"]); nq = len(q) // 4; t = [G(0xC500 + 256 * k, nq) for k in range(4)]; okq = sum(t[k][j] == q[j * 4 + k] for j in range(nq) for k in range(4))
    vr = n.vram.tobytes(); used = {q[c * 4 + k] for c in set(m) if c < nq for k in range(4)}; okt = sum(vr[(0x1000 + ((v ^ 128) - 128) * 16):][:16] == g[v * 16:v * 16 + 16] for v in used); n.run(60); pickle.dump(n.save_state(), open(os.path.join(C, "r%d.st" % i), "wb"))
    print("部屋 %3d（入れた %d）：地図 %d/%d　マスの表 %d/%d　絵 %d/%d" % (i, n.peek(0xDB57)[0], ok, len(m), okq, nq * 4, okt, len(used)), "" if (ok, okq, okt) == (len(m), nq * 4, len(used)) else "★", flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a == ["door"]: door()
    elif len(a) == 1 and a[0] != "all": q = a[0].split(":"); one(int(q[0]), tuple(int(v) for v in q[1].split(",")) if len(q) > 1 else None)
    else:
        for i in (range(178) if a == ["all"] else a): subprocess.run([sys.executable, __file__, str(i)], stderr=subprocess.DEVNULL)
