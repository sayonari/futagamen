"""主な画面を .cache/littlemermaid/shots/ に撮る（値は実際のゲームの RAM から）．先に python3 tools/build.py littlemermaid"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import gamelib
PTS = gamelib.points(gamelib.game(GID))
def dec(ram): return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
ONLY = sys.argv[1:]
_take = take
def take(name, *a, **k):
    if not ONLY or name[:2] in ONLY: return _take(name, *a, **k)
def stream(path, step=6): return [{"v": dec(r)} for r in np.load(os.path.join(C, path))[::step]]

nes = nes_at("play"); take("01_play", "tab=0", vals(nes))
nes = nes_at("prehit"); nes.hold("right"); nes.run(30); nes.pad = 0; take("02_hit", "tab=0", vals(nes))            # 1 回当たったあと（ハート 2）
nes = nes_at("play"); take("03_power", "tab=0", vals(nes, [(0x3D, 2), (0x3E, 1)]))                                   # 真珠を書き込んだ場面
nes = nes_at("play"); take("04_max", "tab=0", vals(nes, [(0x3D, 3), (0x3E, 3), (0xB1, 1)]))
nes = nes_at("stage6"); take("06_final_pause", "tab=0", vals(nes))
nes = nes_at("play"); take("08_items", "tab=1", vals(nes, [(0xB2, 1), (0xB3, 2), (0xB4, 3), (0xB5, 4), (0x508, 1), (0x509, 5), (0x50D, 8)]))
# やられる場面の値の列：残機 2→1（death.npy），真珠を持って残機 0 でやられてゲームオーバー（death0.npy）
r = take("10_record_death", "tab=2", stream("death.npy"))
r = take("11_death_msg", "tab=0", stream("death0.npy")[:40])
r = take("12_record_gameover", "tab=2", stream("death0.npy"))   # 残機 0 でやられてゲームオーバー → 1 回
for n in ("play", "stage2", "stage3", "stage4", "stage5"):
    nes = nes_at(n); nes.run(20); print(n, "$9C=%d $E9=%d" % (nes.ram[0x9C], nes.ram[0xE9]))
sheet_all()
