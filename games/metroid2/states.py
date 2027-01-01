"""メトロイドII の確認用の状態を作る： python3 games/metroid2/states.py
  電池の RAM（$A000〜）に途中のセーブデータを書いて，題名から始める（ゲームの「続きから」と同じ道）．場所の絵の組は world_test.cjs の数え方から取る．下画面の中では使わない"""
import json, os, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(H, "..", "dq12gb", "dev"), H]
from k import N
import numpy as np, m2rom as M
class S(N):
    def __init__(s): os.makedirs(os.path.join(H, "..", "..", ".cache", "metroid2"), exist_ok=True); N.__init__(s, "metroid2"); s.r = M.Rom(s.n.romdata); s.w = {}
    def p(s, a, n=1): q = s.n.peek(a, n); return int(q[0]) if n == 1 else q
    def world(s, met):
        if met not in s.w: s.w[met] = json.loads(subprocess.run(["node", os.path.join(H, "world_test.cjs"), "%X" % met], capture_output=True, text=True, check=True).stdout)
        return s.w[met]
    def stand(s, v):
        """画面の中で立てる所（床の上の空き）を，まん中に近い順に"""
        b, p, _, _, t, c, sol, _ = v; m = s.r.screen(b, p) & 127; T = np.frombuffer(s.r.b[M.at(8, t):][:0x200], np.uint8); q = np.tile(np.array([[0, 1], [2, 3]]), (16, 16)); k = T[np.repeat(np.repeat(m, 2, 0), 2, 1).astype(int) * 4 + q]; op = k >= sol; C = np.frombuffer(s.r.b[M.at(8, c):][:256], np.uint8)[k]; best = None
        for y in range(6, 32):
            for x in range(4, 28):
                if op[y - 5:y, x - 1:x + 2].all() and not op[y, x - 1:x + 2].any() and not (C[y - 5:y + 1, x - 1:x + 2] & 0x18).any(): d = abs(x - 16) + abs(y - 18); best = min(best, (d, x, y)) if best else (d, x, y)
        return best
    def start(s, met, b, p, items=0, beam=0, tanks=0, mis=0x30, dead=(), shown=None):
        """残り met（BCD）で，画面（b, p）から始める"""
        v = next(q for q in s.world(met) if q[0] == b and q[1] == p); z = s.stand(v)
        if not z: L = s.world(met); i = L.index(v); v = next(q for q in L[i:] + L[:i] if q[0] == b and s.stand(q)); p = v[1]; z = s.stand(v)
        x, y = z[1] * 8 + 4, z[2] * 8 - 44 + 16; lo = lambda k: [k & 255, k >> 8]; cy = max(72, min(184, y)); cx = max(80, min(176, x)); sh = shown if shown is not None else met - 8 if met & 15 >= 8 else met - 0xE
        d = [y, p >> 4, x, p & 15, cy, p >> 4, cx, p & 15] + lo(0x5920) + [v[2]] + lo(v[3]) + lo(v[4]) + lo(v[5]) + [b, v[6], v[6], v[6], items, beam, tanks, 0x99, tanks] + [mis & 255, mis >> 8] * 2 + [1, 2, 8, met, 6, 0x12, 3, sh]
        s.load("title0"); C = 0x4000000; s.wr(*[(C + i, k) for i, k in enumerate((1, 0x23, 0x45, 0x67, 0x89, 0xAB, 0xCD, 0xEF))], *[(C + 8 + i, k) for i, k in enumerate(d)], *[(C + 0x1000 + i, 0xFF) for i in range(0x1C0)], *[(C + 0x1000 + (q - 9) * 64 + i - 64, 2) for q, i in dead], (C + 0xC0, 0)); s.go("start:5:120 start:5:60 start:5:200", 0); return s
    def met(s, met): return [(v[0], t[0], t[1], v[1]) for v in s.world(met) for t in v[7] if t[0] >= 0x40 and t[1] in (0xA0, 0xA3, 0xA4, 0xAD, 0xB3, 0xCE)]
    def item(s, met): return [(v[0], t[0], t[1], v[1]) for v in s.world(met) for t in v[7] if t[0] >= 0x40 and 0x81 <= t[1] <= 0x99]
if __name__ == "__main__":
    s = S(); s.go("w:600", 0); s.save("title0"); s.go("start:5:60 start:5:200 start:5:200 a:5:100 right:60:20", 0); s.save("land"); s.snap()
    def mk(name, met, b, p, seen, **k):
        d = [(q[0], q[1]) for q in s.met(seen)] + [(q[0], q[1]) for q in s.item(seen)] if seen else []
        s.start(met, b, p, dead=d, **k); s.save(name); s.snap(); print(name, "場面", s.p(0xFF9B), "画面 %X:%X%X" % (s.p(0xD058), s.p(0xFFC9), s.p(0xFFCB)), "残り %02X" % s.p(0xD089))
    mk("first", 0x47, 15, 0x03, 0); mk("ruin1", 0x46, 9, 0xBC, 0x47, items=0x01, tanks=0); mk("ruin2", 0x42, 9, 0x5E, 0x46, items=0x21, tanks=1, beam=1, mis=0x90); mk("lava", 0x34, 10, 0x82, 0x42, items=0x73, tanks=2, beam=2, mis=0x120)
    mk("tower", 0x21, 9, 0x73, 0x23, items=0x7B, tanks=4, beam=4, mis=0x160); mk("omega", 0x12, 15, 0xE1, 0x14, items=0x7F, tanks=5, beam=4, mis=0x200); mk("lab", 0x09, 14, 0xD3, 0x12, items=0x7F, tanks=5, beam=1, mis=0x230)
    s.load("ruin1"); s.wr((0xD051, 1), (0xD052, 0), (0xD063, 0)); s.wr((0xD051, 0)); s.go("w:60 w:300 w:60"); s.save("dead"); print("たおれた後 場面", s.p(0xFF9B)); s.sheet("st", 5)
