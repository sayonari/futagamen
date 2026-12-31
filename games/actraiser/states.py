"""アクトレイザーの，いろいろな場面の状態を作る（下画面の確認用）： python3 games/actraiser/states.py [土地-部屋 …（例 1-1 1-2 2-1）]  → .cache/actraiser/m<土地><部屋>.st．ほかに menu（神殿），s1（フィルモア ACT 1），t2（フィルモアの町）
場面の移り先（$7E001B，$7E001A）を書いて，ゲーム自身に読みこませる．部屋の順に入らないと絵がそろわない所がある（素材づくりや下画面の中では使わない）"""
import os, pickle, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT
C = os.path.join(ROOT, ".cache", "actraiser"); os.makedirs(C, exist_ok=True); n = Nes(game="actraiser"); u = lambda a: int(n.peek(a)[0])
def save(s): pickle.dump(n.save_state(), open(os.path.join(C, s + ".st"), "wb"))
n.run(1000); n.press("down", 5, 30)
for i in range(27): n.press("start" if i % 2 else "b", 5, 150)
n.run(120); save("menu"); n.press("down", 5, 30); n.press("right", 5, 30); n.press("b", 5, 220); n.press("b", 5, 900); n.press("b", 5, 850)
for i in range(3): n.press("b", 5, 120)
n.run(900); save("s1"); print("s1", u(0x7E0018), u(0x7E0019)); base = n.save_state()
for a in sys.argv[1:] or ["1-2", "2-1", "3-1", "4-1", "5-1", "6-1", "0-1"]:
    k, r = map(int, a.split("-")); n.load_state(base); n.poke(0x7E001B, k); n.poke(0x7E001A, r); n.run(300); save("m%d%d" % (k, r)); print(a, u(0x7E0018), u(0x7E0019))
