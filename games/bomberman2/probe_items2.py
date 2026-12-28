"""アイテムを取ったときに装備の番地が変わるかの確かめ：エリア・ステージを変えて面を始め，自機の右どなり (0,1) を拡張 RAM の上で
「むき出しのアイテム」（$01）にして取る．待ち時間（＝乱数）も変える．$82・$85・$9F・$A0・$A1・残機・得点の前後を出す．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
n = nes(); load("play"); st = n.save_state()
W = [0x82, 0x85, 0x9F, 0xA0, 0xA1, 0x4E5, 0x3D2, 0x3D3]
for area, stage, wait in [(0, 0, 0), (0, 0, 13), (0, 0, 200), (0, 1, 0), (0, 2, 0), (0, 3, 0), (0, 3, 50), (0, 4, 0), (0, 5, 0), (0, 6, 0), (0, 7, 0), (1, 0, 0), (1, 3, 0), (2, 0, 0), (2, 5, 0), (3, 2, 0), (4, 4, 0), (5, 1, 0)]:
    n.load_state(st); n.poke(0x3D, area); n.poke(0x3E, stage)
    for k in range(200):
        n.run(10)
        if n.ram[0x31] == 1 and n.ram[0x8E] == 1: break
    n.run(20 + wait); a = n.ram
    n.wpoke(0x6314 + 1, 1); n.hold("right"); n.run(20); n.pad = 0; n.run(40); b = n.ram
    print("%d-%d 待ち%3d" % (area + 1, stage + 1, wait), " ".join("$%X:%d→%d" % (x, a[x], b[x]) for x in W if a[x] != b[x]) or "変化なし", "（生きている %d）" % b[0x8E], flush=True)
