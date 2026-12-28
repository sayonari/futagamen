"""題名・物語・やり直し・結果・おわりを順に撮る：python3 test/scenes.py 出力.png [言葉 0/1]（画面を見るための呼び出し．番地を書きかえて飛ぶ）"""
from drive import *
import sys
n = Nes(rom=R + "/dist/kazemachi.nes"); sh = []; n.run(200); n.poke(0x6A9, 1 if len(sys.argv) > 2 and sys.argv[2] == "1" else 2); n.run(260); sh.append(n.frame.copy()); n.press("start", 4, 100); sh.append(n.frame.copy()); n.press("start", 4, 60)
for p in range(9):
    n.run(760); sh.append(n.frame.copy())
    if p == 0:
        n.press("start", 4, 100); n.poke(0x608, 0); n.run(260); ov = n.frame.copy(); n.press("start", 4, 120); n.poke(0x60E, 0); n.poke(SYM["wleft"], 0)
        for i in range(72): n.poke(0x640 + i, 0)
        n.poke(0x60B, 12); n.poke(0x60C, 77); n.run(280); rs = n.frame.copy(); n.press("start", 4, 60)
    elif p < 8:
        n.press("start", 4, 100); n.poke(0x60E, 0); n.poke(SYM["wleft"], 0); n.poke(SYM["bossid"], 0)
        for i in range(72): n.poke(0x640 + i, 0)
        n.run(280); n.press("start", 4, 60)
print("mode", n.ram[0x604], "page", n.ram[0x624]); n.press("start", 4, 400); sh += [ov, rs, n.frame.copy()]; print("mode", n.ram[0x604])
while len(sh) % 4: sh.append(sh[0] * 0)
Image.fromarray(np.vstack([np.hstack(sh[i:i + 4]) for i in range(0, len(sh), 4)])).resize((2048, len(sh) // 4 * 480), 0).save(sys.argv[1])
