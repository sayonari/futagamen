"""隠し宝を1つずつ，条件どおりの動きで出してみる（その場所から始まる写しの ROM を使う）．  python3 games/akumajou/verify_treasure.py 番号…"""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bossrig import *
import romdata; D = romdata.Rom(open(os.path.join(R, "roms", "akumajou.nes"), "rb").read()[16:]); L = [(s, q[0], q[1], q[2], q[3], q[4], 0, q[5]) for s in range(19) for q in D.treasures(s)]
if len(sys.argv) < 2:
    for i in range(len(L)): subprocess.run([sys.executable, __file__, str(i)])
    sys.exit()
from nesrun import Nes
i = int(sys.argv[1]); s, room, x, y, how, loop, dx, item = L[i]
d = bytearray(open(os.path.join(R, "roms", "akumajou.nes"), "rb").read()); sc = max(0, (x - 128) // 256 if x % 256 < 128 else x // 256); sx = x - sc * 256
if sx > 239: sc += 1; sx = max(8, sx - 256)
o = 16 + 0x1C000 + 0xA02 + s * 2; d[o] = y | sc; d[o + 1] = sx & 0xFE | room; p = os.path.join(C, "tre_test.nes"); open(p, "wb").write(d)
n = Nes(rom=p); start(n); n.poke(0x2B, loop); goto(n, s); res = {}
st = n.save_state()
for name, keys in (("立つ", []), ("しゃがむ", ["down"]), ("右", ["right"]), ("左", ["left"])):
    n.load_state(st); n.run(2); hit = -1
    for t in range(260):
        r = n.ram.astype(int); q = x - (r[0x2E] + r[0x2F] * 256)
        if 0 < q < 250 and not (keys in (["right"], ["left"]) and t % 90 > 2): n.poke(0x38C, q); n.poke(0x40, x & 255); n.poke(0x41, x >> 8)
        if how == 3 or t < 3: n.poke(0x3F, y); n.poke(0x354, y)
        n.poke(0x45, 64); n.hold(*keys); n.run(1)
        if n.ram[0x144]: hit = t; break
    res[name] = hit if hit >= 0 else "x%d y%d 状態%x" % (n.ram[0x40] + n.ram[0x41] * 256.0, n.ram[0x3F], n.ram[0x46C])
    if name == "立つ": n.screenshot(os.path.join(C, "tre%d.png" % i), 1)
    if hit >= 0: n.pad = 0; n.run(70); r = n.ram.astype(int); res[name] = (hit, [(hex(r[0x568 + k]), r[0x38C + k] + r[0x2E] + r[0x2F] * 256, r[0x354 + k]) for k in range(23, 28) if r[0x434 + k]])
print(i, L[i], "出た", str(res).replace("np.int64", ""))
