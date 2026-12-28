"""解析用の自動プレイ：セーブステートを使った乱択の探索で面を右へ進める（ボス戦の場面を作るため）．
  python3 games/wagyan1/autoplay.py <開始の状態名> <保存する状態名> [最大試行数]
進み具合＝横スクロール位置．やられたら（残機の表示が減ったら）その試行は捨てる．"""
import random, sys
from wg import *

def prog(r): return int(r[0xB2]) * 32 + int(r[0xB1]) * 8
def lives(r): return int(r[0x432]) & 15

MOVES = [("right",), ("right", "a"), ("right", "a"), ("right", "b"), ("a",), ("left", "a"), (), ("right", "a", "b")]

def explore(nes, tries=4000, goal=None, seed=1, log=True):
    rnd = random.Random(seed)
    r = nes.ram; L = lives(r); cps = [(nes.save_state(), prog(r))]; stuck = 0
    for t in range(tries):
        st, p0 = cps[-1]
        nes.load_state(st)
        ok = True
        for seg in range(rnd.randint(1, 3)):
            nes.hold(*rnd.choice(MOVES)); n = rnd.randint(8, 50)
            for _ in range(n):
                nes.run(1)
            r = nes.ram
            if lives(r) != L or (goal and goal(r)): ok = lives(r) == L; break
        r = nes.ram
        if goal and goal(r) and lives(r) == L:
            nes.pad = 0; print("goal at try", t, "prog", prog(r)); return True
        if ok:
            # 何もしないで少し待っても生きているか
            s2 = nes.save_state(); nes.pad = 0; nes.run(40); alive = lives(nes.ram) == L and not (goal and goal(nes.ram)); nes.load_state(s2)
            ok = alive
        p = prog(r)
        if ok and p > p0 + 8:
            cps.append((nes.save_state(), p)); stuck = 0
            if log and len(cps) % 10 == 0: print("try", t, "prog", p, "cps", len(cps), flush=True)
        else:
            stuck += 1
            if stuck > 60 and len(cps) > 1:
                for _ in range(min(len(cps) - 1, rnd.randint(1, 3))): cps.pop()
                stuck = 0
    nes.load_state(cps[-1][0]); nes.pad = 0
    print("gave up, prog", cps[-1][1]); return False

if __name__ == "__main__":
    nes = Nes(game=GID); nes.run(5); load(nes, sys.argv[1])
    r0 = nes.ram
    mode0 = int(r0[0x430])
    explore(nes, int(sys.argv[3]) if len(sys.argv) > 3 else 3000, goal=lambda r: r[0xB2] == 0 and r[0xB1] == 0 and False)
    save(nes, sys.argv[2]); nes.run(2); nes.screenshot(os.path.join(C, sys.argv[2] + ".png"), 1)
