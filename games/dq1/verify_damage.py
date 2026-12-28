"""「ダメージのめやす」の式の検算：スライムベス（しゅび 3）との戦闘で，こうげき力を書き換えて攻撃をくり返し，敵の HP の減り方を式の範囲と比べる．
使い方: python3 games/dq1/verify_damage.py [1つの値あたりの回数=24]"""
import collections, os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import gamelib
from nesrun import Nes

N = int(sys.argv[1]) if len(sys.argv) > 1 else 24
g = gamelib.game("dq1"); nes = Nes(game="dq1"); S = pickle.load(open(os.path.join(g["cache"], "battle.st"), "rb"))
D = 3; ng = 0
for atk in (4, 12, 24, 45, 80, 140):
    c = collections.Counter()
    for k in range(N):
        nes.load_state(S); nes.run(1 + k * 7); nes.poke(0xCC, atk); nes.poke(0xE2, 250); nes.poke(0xC5, 15)
        nes.press("a", 4, 10); hp = 250
        for _ in range(60):
            nes.run(5); hp = int(nes.ram[0xE2])
            if hp != 250: break
        c[250 - hp] += 1
    b = atk - D / 2; lo, hi = int(b // 4), int(b // 2); out = {k: v for k, v in c.items() if k and not lo <= k <= max(1, hi)}; ng += sum(out.values())
    print("こうげき力 %3d  式の範囲 %d〜%d  実際 %s  範囲の外 %s" % (atk, lo, hi, dict(sorted(c.items())), out or "なし"), flush=True)
print("範囲の外", ng, "回（会心の一撃を含む）")
