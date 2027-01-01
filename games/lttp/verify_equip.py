"""持ち替えの書き込みが進行と保存を壊さないかの試験： python3 games/lttp/verify_equip.py
でたらめな操作（Y で道具も使う）の合間に，下画面と同じ条件・同じ書き方で持ち替え続け，道具の記録・場面・左上の枠を見張る．先に states.py"""
import os, pickle, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
n = Nes(game="lttp"); R = n.romdata[len(n.romdata) % 1024:]; C = os.path.join(ROOT, ".cache", "lttp"); u8 = lambda a: int(n.peek(a)[0]); w16 = lambda o: R[o] | R[o + 1] << 8; bad = 0; total = 0; mods = set()
for st in ("rich", "ep", "gt", "dark"):
    n.load_state(pickle.load(open(os.path.join(C, st + ".st"), "rb"))); n.run(2); random.seed(st); inv = n.peek(0x7EF340, 36).tobytes()
    if st == "dark": n.press("start", 5, 120)
    for k in range(500):
        n.poke(0x7EF36D, 0xA0); n.hold(*random.choice((("up",), ("down",), ("left",), ("right",), ("y",), ("b",), ("a",), ("up", "y"), ()))); n.run(random.randint(3, 25)); n.pad = 0; n.run(random.randint(0, 12)); m = u8(0x7E0010); mods.add(m)
        if m not in (7, 9) or u8(0x7E0011) or u8(0x7E005D) or u8(0x7E003A) & 0x40 or u8(0x7E0301) or u8(0x7E037A) or u8(0x7E0055) or u8(0x7E037F): continue
        i = random.randrange(20); b = random.randint(1, 4) if i == 15 else 0; v = u8(0x7EF35B + b) if b else 1 if i == 3 else u8(0x7EF340 + i)
        if not v or i in (17, 18, 19) and random.random() < 0.7: continue
        if b: n.poke(0x7EF34F, b)
        a = 0x68000 | w16(0x6FAB3 + i * 2) & 0x7FFF; n.poke(0x7E0202, i + 1); n.poke(0x7E0303, R[0x6FA35 + i + 1])
        for j, d in enumerate((0x7EC74A, 0x7EC74B, 0x7EC74C, 0x7EC74D, 0x7EC78A, 0x7EC78B, 0x7EC78C, 0x7EC78D)): n.poke(d, R[a + v * 8 + j])
        n.poke(0x7E0016, 1); n.run(3); total += 1
        if u8(0x7E0303) != R[0x6FA35 + u8(0x7E0202)]: bad += 1; print("ずれ", st, k, i, u8(0x7E0303))
    e = n.peek(0x7EF340, 36).tobytes(); print(st, "道具の記録の変化", [(hex(0x340 + k), x, y) for k, (x, y) in enumerate(zip(inv, e)) if x != y], "場面 %02X/%02X" % (u8(0x7E0010), u8(0x7E0011)))
print("持ち替え", total, "回　ずれ", bad, "　通った場面", sorted(hex(m) for m in mods))
