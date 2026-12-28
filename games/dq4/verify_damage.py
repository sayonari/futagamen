"""ダメージのめやすの式を，実際の戦闘で確かめる．ライアンのちから（$60BB）を書き換えて敵 1 体を殴り，敵の HP（$727E）の減り方を集める．
使い方: python3 games/dq4/verify_damage.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_mons as cm, gamelib
nes = cm.Nes(game="dq4"); S = cm.encounter(nes); p = gamelib.prg(gamelib.rom_bytes(gamelib.game("dq4"))); POW = p[0x41E17:0x41E17 + 80]
for m, st in ((0, 20), (0, 120), (63, 100), (145, 200)):
    r = p[0x60044 + m * 22:0x60044 + m * 22 + 22]; d = r[8] | (r[19] & 3) << 8; got = []
    for k in range(16):
        nes.load_state(S); nes.wpoke(cm.KIND, m); nes.wpoke(cm.NUM, 1); nes.wpoke(0x60BB, st); nes.run(300 + k * 7); nes.wpoke(cm.HP, 0xE8); nes.wpoke(cm.HP + 1, 3); hp = 1000
        for j in range(12):
            nes.wpoke(0x60B6, 250); nes.hold("a"); nes.run(4); nes.pad = 0; nes.run(26); h = nes.peek(cm.HP, 2); h = int(h[0]) | (int(h[1]) & 3) << 8
            if h != hp: got.append(hp - h); break
    it = [int(x) & 127 for x in nes.peek(0x60C8, 8) if 128 <= x < 255]; w = [x for x in it if x < 36]; a = st + (POW[w[0]] if w else 0); b = a - d / 2; got = got or [0]
    print("敵", m, "しゅび", d, "こうげき", a, "a-d/2 =", b, "実測", len(got), "回", sorted(got), "平均の比 %.2f" % (sum(got) / len(got) / b), flush=True)
