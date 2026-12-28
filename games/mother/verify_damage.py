"""ダメージのめやすの式を，実際の戦闘で確かめる．主人公のオフェンス（戦闘の枠 $0607〜$0608）と敵のディフェンス（$0689〜$068A）を書き換えて殴り，敵の HP（$0683）の減り方を集める．
使い方: python3 games/mother/verify_damage.py"""
import pickle, sys
sys.path.insert(0, "tools")
from nesrun import Nes
nes = Nes(game="mother"); S = pickle.load(open(".cache/mother/g8.st", "rb"))
for at, df in ((20, 0), (100, 0), (100, 40), (200, 100), (60, 90), (100, 200)):
    got = []
    for k in range(24):
        nes.load_state(S); nes.run(1 + k * 5)
        def put():
            for a, v in ((0x607, at & 255), (0x608, at >> 8), (0x689, df), (0x68A, 0), (0x603, 200), (0x604, 0)): nes.poke(a, v)
        nes.poke(0x683, 0xE8); nes.poke(0x684, 3); hp = 1000
        for j in range(60):
            put(); nes.press("a", 6, 14); r = nes.ram; h = int(r[0x683]) | (int(r[0x684]) & 3) << 8
            if h != hp: got.append(hp - h); break
    got = got or [0]; print("オフェンス", at, "ディフェンス", df, "実測", len(got), "回", sorted(got), "平均 %.1f" % (sum(got) / len(got)), "a-d/2 の比 %.2f" % (sum(got) / len(got) / max(1, at - df / 2)), flush=True)
