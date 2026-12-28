"""ダメージのめやすの式を，実際の戦闘で確かめる．主人公のこうげき力（$0638）を書き換えて敵 1 体を殴り，敵の HP（$0693）の減り方を集める．
使い方: python3 games/dq2/verify_damage.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capture_mons as cm, gamelib
nes = cm.Nes(game="dq2"); S = cm.encounter(nes); p = gamelib.prg(gamelib.rom_bytes(gamelib.game("dq2")))
for m, atk in ((1, 20), (1, 100), (19, 60), (19, 150), (73, 200)):
    d = p[0x13791 + (m - 1) * 15 + 6]; got = []
    for k in range(20):
        nes.load_state(S)
        for g in range(4): nes.poke(cm.KIND + 11 * g, m if g == 0 else 0xFF); nes.poke(cm.NUM + 11 * g, 1 if g == 0 else 0)
        nes.poke(0x638, atk); nes.run(330 + k * 7); nes.poke(0x693, 240); nes.poke(0x694, 0); nes.poke(0x638, atk); hp = 240
        for j in range(16):
            nes.poke(0x63B, 250); nes.hold("a"); nes.run(4); nes.pad = 0; nes.run(20); r = nes.ram; h = int(r[0x693])
            if h != hp: got.append(hp - h if r[0x692] == 0 else 240); break
    b = atk - d / 2; got = got or [0]
    print("敵", m, "しゅび", d, "こうげき", atk, "a-d/2 =", b, "実測", len(got), "回", sorted(got), "比 %.2f〜%.2f" % (min(got) / b, max(got) / b), "平均 %.2f" % (sum(got) / len(got) / b), flush=True)
