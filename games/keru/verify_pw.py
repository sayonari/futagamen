"""合言葉の確かめ：いろいろな強さで，(1) ゲームが家で言う合言葉 と 下画面の計算を比べ，(2) 下画面から入力画面へ書き込んで START を押し，同じ強さで再開できるかを見る
  python3 games/keru/verify_pw.py [回数]"""
import random
from keru_sim import *

N = int(sys.argv[1]) if len(sys.argv) > 1 else 10; random.seed(5); KEYS = [0x3D, 0x3E, 0x3F, 0x39, 0x47, 0x4E, 0x4F, 0x76, 0x75, 0xC6]
s = Play(); s.run(2); first = s.n.save_state(); s.quest(); st = s.n.save_state(); got = []; ok = 0
for t in range(N):
    s.n.load_state(st); hp = random.choice([random.randint(11, 255), random.randint(256, 998)])
    v = [random.randrange(256), random.randrange(64), random.randrange(256), random.randrange(256), random.randrange(4), hp & 255, hp >> 8, random.randrange(1, 88), 0x80 | random.randrange(128), random.randrange(64)]
    for a, x in zip(KEYS, v): s.poke(a, x)
    if t == N - 1: s.poke(0x4E, 0xE7, 3); s.poke(0xA3, 1)                 # 最後の 1 回はキントウンあり
    s.enter(42, 42); s.press("a", 4, 130); s.press("a", 4, 130)
    game = "".join(R.CH.get(int(c), "?") for c in s.n.ram[0x2A0:0x2AE]).replace(" ", ""); mine = s.dbg["pw"]; ok += game == mine; got.append((mine, [s.r(a) for a in KEYS + [0xA3]])); print("ゲーム", game, "下画面", mine, "○" if game == mine else "×")
print("計算の一致", ok, "/", N); s.n.load_state(first); s.boot(4); s.run(60); st = s.n.save_state(); ok2 = 0
for pw, want in got:
    s.n.load_state(st); s.run(12); store = s.low.go({"v": {}, "store": 1})
    n = [TB["pwc"].index(c) for c in pw]
    for k, i in enumerate(n):      # app.js の fillPw と同じ書き込み
        c = TB["pwt"][i]; d = 0x40
        if c >= 0x80: d = 0x3D if 0x8F <= c <= 0x93 else 0x3C; c -= 0x6C if d == 0x3D else 0x71
        s.poke(0x223 + k, c); s.poke(0x233 + k, d); s.poke(0x2B0 + k, i)
    s.run(12); s.press("start", 4, 160); have = [s.r(a) for a in KEYS + [0xA3]]; ok2 += have == want; print(pw, "再開", "○" if have == want else ("×", want, have))
print("再開できた", ok2, "/", N)
