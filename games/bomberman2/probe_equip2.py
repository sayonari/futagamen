"""装備の番地さがし（リモコン・スピード・壁抜け・爆弾通過）：1-1 の開始直後に $80〜$A8 と $4C0〜$4FF の各ビットを立てて，
(1) 16 コマで進む距離，(2) 置いた爆弾が 300 コマ後も残っているか（＝リモコン），(3) B で爆発するか を見る．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
n = nes(); load("s11"); st = n.save_state(); r0 = n.ram


def bombs(): w = n.wram; return sum(1 for i in range(0x314, 0x474) if w[i] not in (0, 0x20, 0x21, 0x22, 0x40))


def trial(pokes):
    out = {}
    n.load_state(st)
    for a, v in pokes: n.poke(a, v)
    n.run(2); x0 = int(n.ram[0x91]); n.hold("right"); n.run(16); n.pad = 0; out["dx"] = int(n.ram[0x91]) - x0
    n.hold("left"); n.run(40); n.pad = 0; n.run(2)
    n.press("a", 3, 3); out["placed"] = bombs()
    n.hold("down"); n.run(40); n.pad = 0; out["y"] = int(n.ram[0x93])      # 爆弾を置いたあと下へ
    n.hold("up"); n.run(60); n.pad = 0; out["y2"] = int(n.ram[0x93])       # 戻って爆弾を通りぬけられるか（(0,0) は爆弾のマス）
    n.hold("down"); n.run(40); n.pad = 0
    n.run(200); out["left300"] = bombs(); out["alive"] = int(n.ram[0x8E])
    n.press("b", 3, 30); out["afterB"] = bombs()
    return out


base = trial([]); print("base", base, flush=True)
for a in list(range(0x80, 0xA9)) + list(range(0x4C0, 0x500)):
    if a in (0x8F, 0x90, 0x91, 0x92, 0x93, 0x94): continue
    for v in (1, 2, 4, 8, 0x10, 0x20, 0x40, 0x80):
        t = trial([(a, int(r0[a]) | v)])
        d = {k: t[k] for k in t if t[k] != base[k]}
        if d: print("%03X|=%02X (もと %02X)" % (a, v, r0[a]), d, flush=True)
