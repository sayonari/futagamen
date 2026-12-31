"""確かめるための道具：場所を移る．W(n).warp(番号)．歩いている途中に $C442・$C443 へ移動の番号を書くと，ゲームが階段と同じ道すじで移る"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "dq12gb", "dev"), H]
from k import N
import gamelib, saga2rom as R
r = R.Rom(gamelib.rom_bytes(gamelib.game("saga2"))); HD = r.heads()
class W(N):
    def __init__(s): N.__init__(s, "saga2")
    def cur(s): q = s.n.peek(0xC44B, 2); return int(q[0]) | int(q[1]) << 8
    def pos(s): q = s.n.peek(0xC42C, 4); return (int(q[0]) + (int(q[2]) >> 4)) & 255, (int(q[1]) + (int(q[3]) >> 4)) & 255
    def warp(s, i, hi=5):
        for k in ("down", "up", "left", "right", "down", "up", "left", "right"):
            s.n.hold(k)
            for _ in range(24):
                s.n.run(1)
                if s.n.peek(0xC43D)[0] and s.n.peek(0xC442)[0] == 255: s.wr((0xC443, hi + (i >> 8)), (0xC442, i & 255)); s.n.pad = 0; s.n.run(90); return s
            s.n.pad = 0; s.n.run(10)
        print("移れない"); return s
    def to(s, p, k=0): return s.warp(HD[p][k])
    def battle(s):
        """戦いの間か（ウィンドウの面が出ていて，敵の組が入っている）"""
        return s.n.peek(0xFF48)[0] != 0 and s.n.peek(0xD500)[0] in range(1, 10) and s.n.peek(0xD534)[0] == 0 and s.n.peek(0xD000)[0] == 1
    def fight(s, n=400):
        """歩きまわって敵に会う"""
        for i in range(n):
            s.go(("left", "right", "up", "down")[i // 6 & 3] + ":16:4", 0)
            if s.battle(): s.n.run(200); return i
        return -1
    def foes(s):
        o = []
        for g in (5, 6, 7):
            q = s.n.peek(0xD000 + g * 256, 256)
            if q[0] and q[0] < 10: o.append((int(q[0]), int(q[1]), R.txt(q[2:10]), int(q[10]), [int(q[0x41 + 8 * i]) | int(q[0x42 + 8 * i]) << 8 for i in range(q[1])]))
        return o
