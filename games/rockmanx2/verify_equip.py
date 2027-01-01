"""持ち替え（$7E0A0B に1つ手前の番号を書いて R を押す）が狙いどおり動き，進行と持ち物を壊さないかの試験： python3 games/rockmanx2/verify_equip.py   先に states.py"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="rockmanx2"); C = os.path.join(ROOT, ".cache", "rockmanx2"); u8 = lambda a: int(n.peek(0x7E0000 + a)[0]); ok = bad = 0; why = {}; random.seed(1)
n.load_state(pickle.load(open(os.path.join(C, "r1.st"), "rb"))); n.run(2); inv = n.peek(0x7E1FD0, 4).tobytes()
for k in range(900):
    n.poke(0x7E09FF, 32); n.hold(*random.choice((("right",), ("left",), ("y",), ("b",), ("right", "b"), ("y", "right"), ("a",), ()))); n.run(random.randint(2, 30)); n.pad = 0
    if n.peek(0x7E00D0, 3).tobytes() != b"\2\4\4" or u8(0x1F37): continue
    t = random.randrange(11)
    for q, v in (("弾", u8(0xA0D)), ("禁止", u8(0x1F45))): why[q] = why.get(q, 0) + (v > 0)
    if u8(0xA0B) == t * 2 or u8(0xA0D) or u8(0x1F45): continue      # 自分の弾がある間は，下画面も待つ
    n.poke(0x7E0A0B, t * 2 - 2 if t else 20); n.hold("r"); n.run(3); n.pad = 0; n.run(4)
    if u8(0xA0B) == t * 2: ok += 1
    else: bad += 1; print("ずれ", k, "狙い", t, "実際", u8(0xA0B) / 2, "動き", u8(0x9DA)); n.poke(0x7E0A0B, 0)
print("持ち替え 成功", ok, "ずれ", bad, "　パーツ・ライフアップの変化", inv != n.peek(0x7E1FD0, 4).tobytes(), "待った回数", why, "場面", n.peek(0x7E00D0, 3).tobytes().hex()); n.screenshot(os.path.join(C, "verify.png"), 1)
