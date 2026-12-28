"""電池の RAM：書いている途中のどこで電源が切れても，前か後の正しい記録が残ることを確かめる"""
from drive import *
n = Nes(rom=R + "/dist/kazemachi.nes"); S = (0x7E00, 0x7F00); LEN = 42
REC, SKY = 0x6B0, SYM["sv_sky"]
n.run(120); assert n.ram[0x628] == 0, "まっさらなのに記録がある"
def slots(): return [bytes(int(x) for x in n.peek(a, LEN)) for a in S]
def save(diff):          # 下画面の口から難しさを変えると，そのたびに書く
    n.poke(0x6AA, diff + 1); n.run(6); assert n.ram[0x627] == diff
def boot(img):
    for a, z in zip(S, img):
        for k, v in enumerate(z): n.wpoke(a + k, v)
    n.lib.retro_reset(); n.run(40); r = n.ram; return int(r[0x628]), int(r[0x627]), [int(x) for x in r[REC:REC + 32]]
recA = [(7 * k + 3) & 255 for k in range(32)]; recB = [(11 * k + 5) & 255 for k in range(32)]
for k, v in enumerate(recA): n.poke(REC + k, v)
save(0); a = slots()
for k, v in enumerate(recB): n.poke(REC + k, v)
save(2); b = slots(); ch = [i for i in (0, 1) if a[i] != b[i]]; assert len(ch) == 1, "2 か所を同時に書きかえている"; i = ch[0]
order = [(0, 0)] + [(k, b[i][k]) for k in range(1, LEN)] + [(0, b[i][0])]; old = new = 0
for k in range(len(order) + 1):
    img = [bytearray(x) for x in a]
    for p, v in order[:k]: img[i][p] = v
    ok, d, rec = boot(img); assert ok and (d, rec) in ((0, recA), (2, recB)), (k, ok, d); old += d == 0; new += d == 2
assert new == 1, new
for z in (bytes(LEN), b"\xFF" * LEN, bytes((i * 37) & 255 for i in range(LEN))): ok, d, rec = boot([z, z]); assert not ok and d == 1 and rec == [0] * 32, "こわれた記録を読んだ"
# 通し番号が一周しても新しいほうを選ぶ
boot(b); 
for k in range(300): save(k % 2); c = slots()
ok, d, rec = boot(c); assert ok and d == 1 and rec == recB
print("電池：切れ目 %d か所すべて正しい記録に戻った（前の記録 %d，新しい記録 %d）．まっさら・こわれた記録・300 回の上書きも合格" % (len(order) + 1, old, new))
