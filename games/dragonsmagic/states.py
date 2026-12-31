"""確認用の状態を作る： python3 games/dragonsmagic/states.py [面の番号 0〜23 …] → .cache/dragonsmagic/d1.st（城の見取り図），L<番号>.st（その面の始まり）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "dragonsmagic"); os.makedirs(C, exist_ok=True); n = Nes(game="dragonsmagic"); put = lambda k: pickle.dump(n.save_state(), open(os.path.join(C, k + ".st"), "wb"))
n.run(1400)
for i in range(3): n.press("start", 5, 200)
put("d1"); base = n.save_state()
for k in map(int, sys.argv[1:] or range(24)): n.load_state(base); n.poke(0x7E1036, k); n.run(20); n.press("b", 8, 300); put("L%d" % k)
