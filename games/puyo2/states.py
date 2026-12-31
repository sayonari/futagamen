"""すーぱーぷよぷよ通リミックスの確認用の状態を作る： python3 games/puyo2/states.py → .cache/puyo2/ に p0（ひとり用の 1 戦めの頭），chain（右から 2 列めに落とすと 5 れんさ），lose（やられる手前）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "puyo2"); os.makedirs(C, exist_ok=True); n = Nes(game="puyo2"); b = lambda x: int(n.peek(0x7E0000 + x)[0]); w = lambda x: b(x) | b(x + 1) << 8; sv = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
CODE = {"R": 0x8180, "Y": 0x8190, "G": 0x81A0, "P": 0x81B0, "B": 0x81C0, "O": 0x80E0, ".": 0x8000}
def field(rows, base=0x1718, high=0x1700):      # 盤面を書く（確認用の状態づくりだけ．下画面では書かない）
    rows = ["......"] * (12 - len(rows)) + rows
    for i in range(72): v = CODE[rows[i // 6][i % 6]]; n.poke(0x7E0000 + base + i * 2, v & 255); n.poke(0x7E0001 + base + i * 2, v >> 8)
    for x in range(6): n.poke(0x7E0000 + high + x * 2, 0); n.poke(0x7E0001 + high + x * 2, sum(r[x] == "." for r in rows))
if __name__ == "__main__":
    n.run(800)
    for k, f in (("start", 120), ("start", 120), ("start", 120), ("a", 120), ("a", 120), ("a", 150), ("a", 150)): n.press(k, 5, f)
    for i in range(3000):
        if i % 60 == 0: n.press("a", 3, 0)
        n.run(1)
        if w(0x840) == 0x80F1 and w(0x842) == 0x90D7: break
    n.run(12); sv("p0"); print("軸のぷよ", w(0x850), "場面 %X" % w(0x20))
    field(["YRG...", "BRGO.B", "BGRR.Y", "RGBGGR", "RBROGO"]); n.poke(0x7E0848, 2); n.poke(0x7E0888, 0); sv("chain")
    field(["......", "OO....", "OOYO..", "OORYBO", "RYGRYB", "BGYBGR", "YRBYRG", "GBRGBY", "RYGRYB", "BGYBGR", "YRBYRG"]); field(["RRR.O.", "YGYBGR", "BBRYGG", "GGYRBB"], 0x1938, 0x1920); sv("lose")
