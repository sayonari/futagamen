"""調査用：面の番号の番地を探す．難しさを選んだ直後（1 面を読み込む前）に，値が 0 の番地を 1 つずつ 1 に書き換えて開始させ，
1 面のふつうの開始画面と背景が違うものを拾う．  .cache/venv/bin/python games/parodius/probe_stage.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
nes = boot(0, True, 4); S = nes.save_state(); r0 = nes.ram
nes.run(500); base = nes.frame.copy(); print("場面 $20=%d $21=%d" % (nes.ram[0x20], nes.ram[0x21]))
hits = []; fr = [base]
for a in list(range(0x22, 0x100)) + list(range(0x700, 0x800)):
    if r0[a] != 0: continue
    nes.load_state(S); nes.poke(a, 1); nes.run(500)
    d = int((nes.frame[40:200].astype(int) - base[40:200].astype(int) != 0).any(2).sum())
    if d > 8000: hits.append((a, d)); fr.append(nes.frame.copy())
print(["%03X:%d" % h for h in hits])
montage(fr[:16], "stage_probe.png", 4)
