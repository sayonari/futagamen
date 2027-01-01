"""持ち替え（$7E0BDB に1つ手前の番号を書いて R を押す）が狙いどおり動き，進行と持ち物を壊さないかの試験： python3 games/rockmanx/verify_equip.py   先に states.py"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="rockmanx"); C = os.path.join(ROOT, ".cache", "rockmanx"); u8 = lambda a: int(n.peek(a)[0]); ok = bad = 0; random.seed(1)
n.load_state(pickle.load(open(os.path.join(C, "r4.st"), "rb"))); n.run(2); inv = n.peek(0x7E1F99, 4).tobytes()
for k in range(900):
    n.poke(0x7E0BCF, 28); n.hold(*random.choice((("right",), ("left",), ("y",), ("b",), ("right", "b"), ("y", "right"), ()))); n.run(random.randint(2, 30)); n.pad = 0
    if n.peek(0x7E00D1, 3).tobytes() != b"\2\4\4" or u8(0x7E1F24): continue
    t = random.randrange(9)
    if u8(0x7E0BDB) == t * 2 or u8(0x7E0BDD) or u8(0x7E0C00): continue      # 自分の弾がある間は，下画面も待つ
    n.poke(0x7E0BDB, t * 2 - 2 if t else 16); n.hold("r"); n.run(3); n.pad = 0; n.run(4)
    if u8(0x7E0BDB) == t * 2: ok += 1
    else: n.poke(0x7E0BDB, 0); bad += 1; print("ずれ", k, "狙い", t, "実際", u8(0x7E0BDB) / 2)
print("持ち替え 成功", ok, "ずれ", bad, "　パーツ・体力の最大・ライフアップの変化", inv != n.peek(0x7E1F99, 4).tobytes(), "場面", n.peek(0x7E00D1, 3).tobytes().hex(), "位置", int.from_bytes(n.peek(0x7E0BAD, 2).tobytes(), "little")); n.screenshot(os.path.join(C, "verify.png"), 1)
