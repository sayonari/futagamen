"""ダメージのめやすの式を，実際の戦闘で確かめる．主人公のちからを書き換えて敵 1 体を殴り，敵の HP（$0500）の減り方を集める．
使い方: python3 games/dq3/verify_damage.py"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, dq3text as tx, capture_mons as cm, capture_tiles as ct
nes = ct.Nes(game="dq3"); S = cm.encounter(nes); p = gamelib.prg(gamelib.rom_bytes(gamelib.game("dq3")))
POW = p[0x27990:0x27990 + 76]
for m, st in ((0, 8), (0, 100), (27, 60), (27, 200), (112, 120), (85, 200)):
    d = tx.monster(p[0x32F8 + m * 23:0x32F8 + m * 23 + 23])["def"]; got = []
    for k in range(26):
        nes.load_state(S); nes.poke(0x56D, m); nes.poke(0x571, 1); nes.poke(0x704, st)
        nes.run(220 + k * 7); nes.poke(0x500, 0xE8); nes.poke(0x501, 3); hp = 1000
        for j in range(14):
            nes.poke(0x71C, 250); nes.poke(0x71D, 0); nes.hold("a"); nes.run(4); nes.pad = 0; nes.run(26); r = nes.ram; h = int(r[0x500]) | int(r[0x501]) << 8
            if h != hp: got.append(hp - h); break
    it = [int(x) & 127 for x in nes.ram[0x76C:0x774] if x & 128 and x != 255]; w = [x for x in it if x < 32]
    a = st + (POW[w[0]] if w else 0); b = a - d / 2
    print("敵", m, "しゅび", d, "こうげき", a, "式の元 a-d/2 =", b, "実測", len(got), "回 最小", min(got or [0]), "最大", max(got or [0]), "平均", sum(got) / max(1, len(got)), "比", [round(x / b, 2) for x in (min(got or [0]), max(got or [0]))])
