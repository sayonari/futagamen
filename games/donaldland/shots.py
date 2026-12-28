"""主な画面を .cache/donaldland/shots/ に撮る（値は実際のゲームの RAM から）．先に python3 tools/build.py donaldland"""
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
take("02_life1", "tab=0", vals(nes_at("run1800")))                       # 2 回当たってライフ 1，得点 730
take("03_hurry", "tab=0", vals(nes_at("run1800"), [(0xEA, 40), (0xEB, 0), (0x61E, 12), (0x62D, 1)]))
take("04_map1", "tab=1", vals(nes_at("play")))
take("05_map9", "tab=1", vals(nes_at("w9")), store={"deaths": [1, 0, 2, 0, 0, 3, 0, 0, 1, 0, 0, 0], "reached": 8, "open": {}, "seen": {}, "best": 0, "bestM": 0})
take("06_record_timeout", "tab=2", stream("timeout.npy"))                 # 時間切れで 3→2：1 回
take("07_record_over", "tab=2", stream("over.npy"))                       # 残機 1 でやられて GAME OVER：1 回
take("08_map_death", "tab=1", stream("timeout.npy"))
sheet_all()
