"""画面の読みこみが，いつ始まっても正しく終わるか：ボス戦へ移る時刻と音の具合を少しずつ変えて何百回も読みこませ，
画面の並び（ネームテーブル）を ROM のデータと比べる．python3 test/loads.py 面 回数 [ROM 番地の表]"""
import zd
from zd import *
import numpy as np
if len(sys.argv) > 3: zd.SYM.clear(); zd.SYM.update(json.load(open(sys.argv[4]))); ROM = sys.argv[3]; N = zd.Nes; zd.Nes = lambda rom: N(rom=ROM)
else: ROM = R + "/dist/zanzo.nes"
def unrle(d):
    o = bytearray(); i = 0
    while len(o) < 960:
        n = d[i]
        if n < 128: o += d[i + 1:i + 2 + n]; i += n + 2
        else: o += bytes([d[i + 1]]) * (n - 126); i += 2
    return np.frombuffer(bytes(o[:960]), np.uint8)
rom = open(ROM, "rb").read()[16:]; st, cnt = int(sys.argv[1]), int(sys.argv[2]); g = Game(1, st)
while not (g.rd("gstate") == 3 and g.rd("gt") == 60): g.step()
f = lambda n: int(g.n.peek(SYM[n] + 2 + 2 * st, 1)[0]); b = f("sc_bank") & 31; o = b * 0x2000 + (f("sc_nt_lo") | f("sc_nt_hi") << 8) - 0x8000; e = unrle(rom[o:o + 2000]); s0 = g.n.save_state(); bad = []
rows = np.r_[96:160, 192:224, 256:960]
for k in range(cnt):
    g.n.load_state(s0); g.wr("gt", 2 + k % 50); g.wr("snd_req_sfx", 1 + k // 50 % 12); g.n.pad = [0, 256, 256 + 16, 256 + 32][k // 7 % 4]; g.n.run(3); g.wr("rng", k & 255)
    for _ in range(80):
        g.n.run(1)
        if g.n.ram[SYM["gstate"]] == 4: break
    g.n.run(3); nt = g.n.vpeek(0x2000, 960); d = [int(i) for i in rows if nt[i] != e[i]]
    if d: bad.append(k); print("回", k, "違うマス", len(d), "はじめ", (d[0] // 32, d[0] % 32), "本来", int(e[d[0]]), "実際", int(nt[d[0]]), flush=True)
print("面", st, "読みこみ", cnt, "回のうち化けた", len(bad), "回")
sys.exit(bool(bad))
