"""確認用の状態を作る： python3 games/kirbypin/states.py → .cache/kirbypin/ に tbl_w・tbl_k・tbl_p（3 つの台），<台>_<階>（w_2 など．2 上の階，0 ボス．運しだい），pit，rank
台を選ぶ画面で，玉の場所と速さを書いて，ねらった台へ打ち込む．上の階へは，落ちそうな玉を打ち上げ続けて行く"""
import os, pickle, random, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
from nesrun import Nes, ROOT
O = os.path.join(ROOT, ".cache", "kirbypin"); os.makedirs(O, exist_ok=True); n = Nes(game="kirbypin"); b = lambda a: int(n.peek(a)[0])
def save(f): n.run(1); pickle.dump(n.save_state(), open(os.path.join(O, f + ".st"), "wb"))
def vel(vx, vy):
    for a, v in ((0xC47E, vx & 255), (0xC47F, vx >> 8 & 255), (0xC480, vy & 255), (0xC481, vy >> 8 & 255)): n.poke(a, v)
n.run(800); n.press("start", 5, 100); n.press("start", 5, 100); n.press("a", 5, 60); sel = n.save_state()
for t, x in (("w", 40), ("k", 80), ("p", 125)):
    n.load_state(sel); n.run(1); [n.poke(a, v) for a, v in ((0xC47A, 0), (0xC47B, x), (0xC47C, 0), (0xC47D, 98))]; vel(0, -900); n.run(400); assert b(0xC0CD) == "wkp".index(t) + 2, b(0xC0CD); save("tbl_" + t); random.seed(1); seen = set(); stay = 0; last = 4
    for i in range(16000):
        n.hold(*(("a",) if i % 30 < 4 else ("left",) if i % 30 < 8 else ())); n.run(1); r = b(0xFFCD); stay = stay + 1 if r == last else 0; last = r
        if b(0xFF8D) > 112 and b(0xFFBD) == 4 and r in (2, 4, 6) and b(0xFF91) < 128: vel(random.randint(-300, 300), -random.randint(900, 1270))
        if stay == 60 and r in (0, 2) and r not in seen and b(0xFFDD) != 0xD6: seen.add(r); save("%s_%d" % (t, r))
    n.pad = 0; print(t, sorted(seen))
n.load_state(pickle.load(open(os.path.join(O, "tbl_w.st"), "rb"))); n.run(1); [n.poke(0xC0B0, 1)]
for i in range(20000):
    n.run(1)
    if b(0xFFDD) == 0xD6 and b(0xFFCD) == 2 and b(0xFFBD) == 4: n.run(50); save("pit"); break
for i in range(9000):
    n.press("a", 3, 40) if i % 40 == 0 else n.run(1)
    if b(0xFFBD) == 10: n.run(60); save("rank"); break
print("おわり", b(0xFFBD))
