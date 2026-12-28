"""主な画面を .cache/hellokitty/shots/ に撮る（値は実際のゲームの RAM から）．先に python3 tools/build.py hellokitty"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import gamelib
PTS = gamelib.points(gamelib.game(GID))
def dec(ram): return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
def stream(path, step=6): return [{"v": dec(r)} for r in np.load(os.path.join(C, path))[::step]]
ONLY = sys.argv[1:]
_take = take
def take(name, *a, **k):
    if not ONLY or name[:2] in ONLY: return _take(name, *a, **k)

take("01_play", "tab=0", vals(nes_at("play")))
take("02_ground", "tab=0", vals(nes_at("ground")))                 # 風船を 3 つ集めて地面に降りた所
nes = nes_at("noballoon"); take("03_noballoon", "tab=0", vals(nes))  # B で風船を放した所
for i in range(12): nes.hold("down"); nes.run(4); nes.pad = 0; nes.run(6)
take("04_one", "tab=0", vals(nes))                                  # 下を 12 回押して 1 つふくらんだ所
take("05_stage3", "tab=0", vals(nes_at("stg2")))                    # 面番号 2 を書いて再開した所
take("06_record_death", "tab=1", stream("death.npy"))               # 画面の外へ押し出されて 4→3：1 回
take("07_record_over", "tab=1", stream("over.npy"))                 # 残機表示 0 でやられて GAME OVER：1 回
take("08_many", "tab=0", vals(nes_at("ground"), [(0xCD, 5), (0xCE, 7), (0xCF, 12)]))   # 風船 138 個の表示（数字のタイルを書き込み）
sheet_all()
