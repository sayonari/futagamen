"""「エリアの終わり近くでやられると次のエリアから」の実測．無敵（$EE に 0）でエリア 2 の途中まで進め，決めた行で無敵をやめて
やられ処理を始めさせ（当たったときと同じく $3B を 1 にする），復活したときのエリアを見る．
  .cache/venv/bin/python games/xevious/test_restart.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(0); ee = int(nes.ram[0xEE]); print("ふだんの $EE = %02X" % ee)
while not (nes.ram[0x90] == 1 and nes.ram[0x99] == 0x48): nes.poke(0xEE, 0); nes.hold(*(("b",) if nes.frames % 4 < 2 else ())); nes.run(1)
S = nes.save_state(); ok = True; BORDER = 0x44      # やられ演出の間もスクロールが進むので，判定（復活時に行 < $40）より少し手前が境目になる
for row in (0x48, 0x45, 0x44, 0x43, 0x42, 0x41, 0x3F, 0x20):
    nes.load_state(S)
    while nes.ram[0x99] != row: nes.poke(0xEE, 0); nes.run(1)
    nes.poke(0xEE, ee if ee else 1); nes.poke(0x3B, 1); lives = int(nes.ram[0x8D]); seq = []
    for f in range(900):
        nes.run(1); r = nes.ram
        if not seq or seq[-1] != int(r[0x90]): seq.append(int(r[0x90]))
        if r[0x8D] == lives - 1 and r[0x99] > 0xD0 and r[0x90] < 16: break
    r = nes.ram; want = 1 if row >= BORDER else 2; good = r[0x90] == want; ok &= good
    print("エリア 2 の行 $%02X（進み具合 %d%%）でやられた → 残り %d→%d，復活はエリア %d の行 $%02X（番地 $90 の動き %s）  %s" %
          (row, round((255 - row) / 2.56), lives, r[0x8D], r[0x90] + 1, r[0x99], seq, "想定どおり" if good else "!! 想定と違う"))
print("OK" if ok else "NG")
