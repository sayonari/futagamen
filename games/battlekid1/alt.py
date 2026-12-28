"""別の版（PD 版・Mapper 30 版）を動かして見比べる（解析用）． python3 games/battlekid1/alt.py <pd|m30> "操作列" [読む状態] [保存名]"""
import sys, os, pickle
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl
from gl import *
ROMS = {"pd": "Battle Kid - Fortress of Peril (PD).nes", "m30": "Battle Kid - Fortress of Peril (JU) (Mapper 30) [!].nes"}
def start(which):
    n = Nes(rom=os.path.join(ROOT, "roms", ROMS[which])); n.run(5); gl._NES = n; return n
if __name__ == "__main__":
    w = sys.argv[1]; n = start(w)
    if len(sys.argv) > 3 and sys.argv[3] != "-": n.load_state(pickle.load(open(os.path.join(C, w + "_" + sys.argv[3] + ".st"), "rb"))); n.run(1)
    fr = []
    for step in sys.argv[2].split():
        seq(n, step); r = n.ram; fr.append(n.frame.copy())
        print(step, "x%02X y%02X 3A=%02X 39=%02X hp%02X/%02X" % (r[0xE5], r[0xE6], r[0x3A], r[0x39], r[0x6E], r[0x6F]))
    if len(sys.argv) > 4: pickle.dump(n.save_state(), open(os.path.join(C, w + "_" + sys.argv[4] + ".st"), "wb"))
    sheet(fr[-10:], "alt.png", cols=5)
