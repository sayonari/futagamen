"""ドンキーコング：樽を飛び越えて得点が入る状態を作る（番地の実測用）．.cache/donkeykong/play.st から始める．
  python3 games/donkeykong/probe.py   →  .cache/donkeykong/jump.st（得点 100 の直後），jump.png"""
import os, pickle, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
C = os.path.join(ROOT, ".cache", "donkeykong")
nes = Nes(game="donkeykong")
st0 = pickle.load(open(os.path.join(C, "play.st"), "rb"))
for wait in range(100, 900, 5):
    nes.load_state(st0); nes.hold("right"); nes.run(90); nes.pad = 0; nes.run(wait)
    if nes.ram[0x96] == 0xFF: print("やられた", wait); break
    nes.press("a", 4, 70)
    r = nes.ram
    if r[0x25] or r[0x26] or r[0x27]:
        print("wait", wait, "score bytes", [hex(x) for x in r[0x25:0x28]], "lives", r[0x55], "state", hex(r[0x96]))
        pickle.dump(nes.save_state(), open(os.path.join(C, "jump.st"), "wb")); nes.screenshot(os.path.join(C, "jump.png"), 1)
        break
else: print("得点が入る待ち時間が見つからなかった")
