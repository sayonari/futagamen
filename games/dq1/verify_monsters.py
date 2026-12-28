"""敵の絵の組み立て（monsters.py）を，戦闘中のゲームの OAM と比べる．保存状態のある敵だけ：スライムベス（battle.st），まほうつかい（cavebattle.st），スライム（promo2/dq1_battle.st）
使い方: python3 games/dq1/verify_monsters.py"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, monsters
from nesrun import Nes, ROOT
g = gamelib.game("dq1"); d = gamelib.rom_bytes(g)[16:]; nes = Nes(game="dq1"); ng = 0
for p in (os.path.join(g["cache"], "battle.st"), os.path.join(g["cache"], "cavebattle.st"), os.path.join(ROOT, ".cache", "promo2", "dq1_battle.st")):
    if not os.path.exists(p): print("無い", p); continue
    nes.load_state(pickle.load(open(p, "rb"))); nes.run(30); i = int(nes.ram[0xE0]); o = nes.ram[0x200:0x300].reshape(64, 4)
    real = [(int(x), int(y), int(t), int(a) >> 6 & 1, int(a) >> 7, int(a) & 3) for y, t, a, x in o if y < 0xEF]; mine = monsters.sprites(d, i)
    dx, dy = real[0][0] - mine[0][0], real[0][1] - mine[0][1]; ok = real == [(x + dx, y + dy, t, h, v, c) for x, y, t, h, v, c in mine]
    pal = [int(v) for k in range(4) for v in nes.vpeek(0x3F10 + 4 * k + 1, 3)] == [v for v in d[monsters.PAL + 12 * i:monsters.PAL + 12 * i + 12]]
    ng += not (ok and pal); print("敵 %d：%d 枚  並び・位置・反転 %s  色 %s" % (i, len(real), "一致" if ok else "ちがう", "一致" if pal else "ちがう"))
sys.exit(1 if ng else 0)
