"""場面（レベル）の番号の番地さがし：やられて場面を読み直す直前に，0 だった番地へ 1 を書いて，別の場面が出るかを見る"""
from probe import *
nes = Nes(game=GID); nes.run(5); load(nes, "start")
while nes.ram[0x5CA] == 0xFB: nes.hold("right"); nes.run(1)
nes.pad = 0; nes.run(20); save(nes, "dying"); base0 = nes.ram.astype(int)
nes.run(420); ref = nes.frame.copy(); nes.screenshot(os.path.join(C, "ref.png"), 1)
hits = []; F = []
for a in list(range(0x80, 0x100)) + list(range(0x380, 0x780)):
    if base0[a] > 3: continue
    load(nes, "dying"); nes.poke(a, base0[a] + 1); nes.run(420); print(end="", flush=True)
    d = int((nes.frame[64:232].astype(int) != ref[64:232].astype(int)).any(axis=2).sum())
    if d > 6000: hits.append((a, d)); F.append(nes.frame.copy())
print([("%04X" % a, d) for a, d in hits])
if F: sheet(F[:18], "lv.png")
