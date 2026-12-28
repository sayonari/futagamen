"""試験の共通部品：改造版コアで ZANZO DRIVE を動かす．番地は build/sym.json（./build.sh が作る）から引く"""
import json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ROOT = os.path.dirname(os.path.dirname(R)); sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
SYM = json.load(open(os.path.join(R, "build", "sym.json"))); CACHE = os.path.join(ROOT, ".cache", "zanzo"); OUT = os.path.join(R, "out")
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)
NB, NE = 28, 10
s8 = lambda v: v - 256 if v > 127 else v


class Game:
    def __init__(self, inv=0, stage=0, diff=1):
        self.n = Nes(rom=os.path.join(R, "dist", "zanzo.nes")); self.inv, self.stage, self.diff = inv, stage, diff; self.f = 0; self.edge = 0
        self.snap()

    def snap(self): self.ram = self.n.ram; self.wram = self.n.peek(0x6000, 0x1000)
    def rd(self, name, o=0):
        a = (SYM[name] if isinstance(name, str) else name) + o
        return int(self.ram[a]) if a < 0x800 else int(self.wram[a - 0x6000])
    def wr(self, name, v, o=0): self.n.wpoke(SYM[name] + o, v)
    def arr(self, name, k): return [self.rd(name, i) for i in range(k)]

    def step(self, keys=None):
        """1 コマ進める．keys＝None なら自動操縦"""
        if self.inv: self.wr("invuln", 1)
        if self.stage: self.wr("dbg_stage", self.stage)
        k = self.bot() if keys is None else keys
        self.n.hold(*k); self.n.run(1); self.f += 1; self.snap()

    # ---- 自動操縦：弾・敵・地形を見て避けながら撃つ．残像も使う
    def bot(self, mirage=True):
        rd, F = self.rd, self.f; g = rd("gstate")
        if g in (0, 6, 7):
            if g == 0 and rd("diff") != self.diff: return ["select"] if F % 20 == 10 else []
            return ["start"] if F % 40 == 20 else []
        if g < 2 or g > 5: return []
        px, py = rd("px"), rd("py"); bt = self.arr("b_t", NB)
        bul = [(rd("b_x", i), rd("b_y", i), s8(rd("b_vx", i)) / 16, s8(rd("b_vy", i)) / 16) for i in range(NB) if bt[i]]
        ens = [(rd("e_x", i), rd("e_y", i), rd("e_t", i)) for i in range(NE) if rd("e_t", i) and not rd("e_xh", i)]
        boss = rd("boss_on") == 1; parts = [(rd("pt_x", i), rd("pt_y", i)) for i in range(rd("npart"))] if boss else []
        near = rd("nearp", 1); ceil, floor = self.arr("coll_ceil", 32), self.arr("coll_floor", 32); bx = rd("bo_x")
        def terr(x, y): i = ((x + near) & 255) >> 3; return y + 8 >= floor[i] or y - 8 < ceil[i]
        ty, best = 120, 999
        if boss: ty = rd("bo_wy")
        else:
            for e in ens:
                if px + 10 < e[0] < best and e[2] != 7: best, ty = e[0], e[1]
        bc, bm = 1e9, (0, 0)
        for m in ((0, 0), (0, -2), (0, 2), (-2, 0), (2, 0), (-2, -2), (-2, 2), (2, -2), (2, 2)):
            c = 0; x, y = px, py
            for k in range(1, 15):
                x = max(20, min(240, x + m[0])); y = max(36, min(228, y + m[1]))
                for b in bul:
                    if abs(b[0] + b[2] * k - x) < 9 and abs(b[1] + b[3] * k - y) < 9: c += 400 / k
                for e in ens:
                    if abs(e[0] - 2 * k - x) < 20 and abs(e[1] - y) < 16: c += 300 / k
                for p in parts:
                    if abs(p[0] - x) < 16 and abs(p[1] - y) < 15: c += 300 / k
                if terr(x + 6, y) or terr(x + 20, y): c += 500 / k
                if boss and x > bx - 24: c += 200
            c += abs(y - ty) * .4 + abs(x - 56) * .25
            if c < bc: bc, bm = c, m
        out = ["a"]
        if bm[0]: out.append("left" if bm[0] < 0 else "right")
        if bm[1]: out.append("up" if bm[1] < 0 else "down")
        on, ch = rd("m_on"), rd("m_charge")
        if F % 8 == 0 and mirage:
            if not on and not rd("m_cd") and (len(bul) >= 3 or (boss and rd("bo_vul"))): out.append("b")
            if on and (ch >= 5 or (rd("m_t") < 12 and ch >= 1)): out.append("b")
        return out
