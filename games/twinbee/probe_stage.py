"""調査用：バリアを書き続けて（確認用）撃ちながら進み，面の番地の候補（$62・$D0・$D7）がいつ変わるかを記録する．
  .cache/venv/bin/python games/twinbee/probe_stage.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(); nes.run(200); prev = nes.ram; fr = []
for f in range(26000):
    pad = (("b",) if f % 6 < 3 else ()) + (("a",) if f % 6 >= 3 else ()) + (("left",) if f % 160 < 50 else ("right",) if 80 <= f % 160 < 130 else ())
    nes.poke(0x90, 1); nes.poke(0x91, 0); nes.poke(0x92, 0); nes.poke(0x7C7, 1); nes.poke(0x82, 3)
    nes.hold(*pad); nes.run(1); r = nes.ram
    for a in (0x62, 0xD0, 0xD7, 0x80, 0x00):
        if r[a] != prev[a]: print("f%d $%02X: %d→%d   （$62=%d $D0=%d $D7=%d 残機 %d 場面 %d）" % (f, a, prev[a], r[a], r[0x62], r[0xD0], r[0xD7], r[0x80], r[0]))
    if r[0x62] != prev[0x62]: nes.run(200); fr.append(nes.frame.copy())
    prev = nes.ram
    if r[0x62] >= 3 or r[0] != 5 and f > 500 and r[0] in (0, 6): break
if fr: montage(fr, "tb_stage.png", 4)
save(nes, "stage_end")
