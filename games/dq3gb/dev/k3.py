"""操作と移動の道具（k.py の N に，好きな場所へ移る go3 を足した物）"""
import os, sys; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(os.path.dirname(os.path.dirname(H)), "dq12gb", "dev"), H]
from k import N as N0
class N(N0):
    def r(s, a): return int(s.n.peek(a)[0])
    def go3(s, a, f, x, y, key=None):
        """いまの地図を全部「移動」のマスにして1歩あるき，行き先を書きかえる"""
        W, H = s.r(0xCCD3) * 16, s.r(0xCCD4) * 16; keep = (s.r(0xCC78), s.r(0xCC7A))
        for i in range(min(0x1000, W * H)): s.n.poke(0x05003000 + i, 1); s.n.poke(0x05004000 + i, 8)
        s.n.poke(0xCC78, 0); ok = False
        for k in ([key] if key else ["down", "up", "left", "right"]):
            s.n.hold(k)
            for _ in range(40):
                s.n.run(1)
                if s.r(0xCCC3): ok = True; break
            s.n.pad = 0
            if ok: break
        for q, v in ((0xCC78, a), (0xCC7A, f), (0xCC81, x), (0xCC80, y), (0xCC83, max(0, x - 5)), (0xCC82, max(0, y - 4))): s.n.poke(q, v)
        s.n.run(200); return ok
    def walk_to(s, goal, limit=1500, near=lambda x, y: 0):
        """エミュレータの途中保存で広さ優先に歩いてみる．goal(x, y, 場所, 階) が真になった所で止まる"""
        import heapq
        pos = lambda: (s.r(0xCC7D), s.r(0xCC7C), s.r(0xCC78), s.r(0xCC7A)); seen = {pos()}; q = [(0, 0, s.st())]; n = 0
        while q and n < limit:
            st = heapq.heappop(q)[2]
            for k in ("down", "left", "right", "up"):
                s.n.load_state(st); s.n.hold(k); s.n.run(14); s.n.pad = 0; s.n.run(8); p = pos(); n += 1
                if p in seen: continue
                seen.add(p)
                if goal(*p): s.n.run(120); return p
                heapq.heappush(q, (near(p[0], p[1]), n, s.st()))
        return None
