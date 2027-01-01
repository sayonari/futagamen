"""地図と表が本物と合うかを，面を進めながら数える．  python3 games/contra/verify.py [面…]
  画素＝上の画面と，ROM の表から作った地図の同じ所の一致（まん中の値．残りは人物・動く水・こわれた橋）．武器＝出てきた箱とカプセルの，場所と中身が表のとおりだった数"""
import dis, inspect, json          # dis は tools/dis.py に隠される前に
import numpy as np
from bossrig import *
import romdata
if __name__ == "__main__":
    b = gamelib.rom_bytes(G); P = gamelib.prg(b); R = romdata.Rom(P, b[16 + len(P):]); K = json.load(open(os.path.join(HERE, "banks.json"))); n = boot(); ALT = {0: 11, 2: 7, 5: 11, 6: 13, 7: 9}
    for lv in [int(a) for a in sys.argv[1:]] or (1, 3, 5, 6, 7, 8):
        L = lv - 1; N = R.nreal(L); v = R.head(L)[1]; im = [R.paint(L, R.screen(L, s), *K[L][1 if s >= ALT.get(L, 99) else 0]) for s in range(N)]; M = np.vstack([q[:240] for q in im[::-1]]) if v else np.hstack(im); T = [e for s in range(N) for e in R.enemies(L, s) if e[2] in (2, 3)]; ok = set(); ng = set(); score = []; off = []
        def e(n, f):
            r = n.ram
            if r[0x2C] != 4: return
            cx = int(r[0x64]) * 256 + int(r[0x65]) if not v else 0; cy = (N - 1 - int(r[0x64])) * 240 - int(r[0x65]) if v else 0
            for i in range(16):
                if r[0x4B8 + i] in (1, 2, 3) and r[0x528 + i] == 2:
                    x, y, k = int(r[0x33E + i]) + cx, int(r[0x324 + i]) + (cy if v else -16), int(r[0x5A8 + i]) & 7; hit = [j for j, t in enumerate(T) if t[2] == 2 and abs(t[0] - x) < 20 and abs((N * 240 - 240 - t[1] if v else t[1]) - y) < 20 and t[3] & 7 == k]; (ok if hit else ng).add(hit[0] if hit else (x // 32, y // 32, k))
            if f % 45 == 0 and f > 60:
                F = n.frame.astype(int)
                if v: q = M[max(0, cy):cy + 232]; A = F[8:232]; q = M[max(0, cy) + 8:max(0, cy) + 232]
                else: q = M[16:216, cx:cx + 256]; A = F[32:232, :q.shape[1]]
                if q.shape == A.shape and q.shape[1] == 256:      # 描くのは 1 コマ後なので，進みのずれ（±4）だけ合わせる
                    D = [(float((np.abs(A[8:-8, 8:-8] - np.roll(q, (dy, dx), (0, 1))[8:-8, 8:-8]).sum(2) < 60).mean()), dx, dy) for dx in (range(-4, 5) if not v else (0,)) for dy in (range(-8, 9) if v else (0,))]; m = max(D); score.append(m[0]); off.append(m[1:])
        stage(n, lv); drive(n, lv, 6000, e); print("面", lv, "画素 %.3f（低い方 %.3f，%d 回）" % (np.median(score), np.percentile(score, 10), len(score)), "ずれ", sorted(set(off), key=off.count)[-2:], "箱", len(ok), "/", sum(t[2] == 2 for t in T), "ちがう", sorted(ng)); sys.stdout.flush()
