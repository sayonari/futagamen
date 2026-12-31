"""確かめるための道具：好きな部屋へ行く．W().to(場所, 横, 縦, x, y)．いまいる所に，ゲームの出入口の表（$D063）と同じ形の1行を書くと，ゲームが戸口と同じ道すじで移る"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "dq12gb", "dev"), H]
from k import N
class W(N):
    def __init__(s): N.__init__(s, "kaeru")
    def pos(s): return [int(v) for v in s.n.peek(0xFF8A, 2)]
    def at(s): return [int(v) for v in s.n.peek(0xCBC6, 3)]
    def to(s, a, X, Y, px=80, py=80):
        c = [int(v) for v in s.n.peek(0xCBC3, 2)]
        s.wr(*[(0xD063 + i, v) for i, v in enumerate((c[0], c[1], 2, a, X, Y, px, py))]); s.n.run(3); s.go("up:2:2 down:2:2", 0); s.n.run(120); return s
