"""文を全部，本物の画面に出して並べる（板 10 枚と，下の文字の板ぜんぶ）：python3 test/texts.py 出力の頭 0|1（1=英語）"""
from bot import *
import acts as AT
out, en = sys.argv[1], int(sys.argv[2]); n = boot()
while rd(n, "curt") or not rd(n, "io_cap"): n.run(1)
if en: n.press("select", 4, 30)
C = []; n.press("start", 4, 60)
while rd(n, "io_mode") != 2: n.press("a", 3, 20)
n.run(200); n.press("start", 4, 20); assert rd(n, "io_pause")
for i in range(1, len(AT.TX)):      # ひとやすみの間に，文の番号だけ書いて出す（検査のため）
    n.poke(SYM["capq"], i); n.run(12); C.append(n.frame[182:192].copy()) if rd(n, "capid") == i else C.append(n.frame[182:192] * 0)
while len(C) % 3: C.append(C[0] * 0)
k = len(C) // 3; im = np.hstack([np.vstack(C[i * k:(i + 1) * k]) for i in range(3)]); Image.fromarray(im).resize((im.shape[1] * 2, im.shape[0] * 2), 0).save(out + "_caps.png")
P = []
for a in range(6):
    n.lib.retro_reset(); n.run(20)
    while rd(n, "io_mode") != 0 or rd(n, "curt") or not rd(n, "io_cap"): n.run(1)
    if rd(n, "lang") != en: n.press("select", 4, 10)
    for _ in range(a): n.press("right", 4, 8)
    n.press("start", 4, 150); P.append(n.frame[32:200].copy())
sheet(P, out + "_story.png", 3, 2)
