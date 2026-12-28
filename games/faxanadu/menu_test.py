"""確認用：RAM に値を書いてから SELECT のメニュー 6 項目を順に開いて撮る．  python3 games/faxanadu/menu_test.py 出力.png 番地=値 …
（HUD とメニューの表示が書いた値どおりになるかで番地を確かめる）"""
import sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/faxanadu")
from probe import *
nes = Nes(game="faxanadu"); load(nes, "s6b")
pk = [(int(a, 16), int(v, 0)) for a, v in (x.split("=") for x in sys.argv[2:])]
for a, v in pk: nes.poke(a, v)
st = nes.save_state(); fr = []
for k in range(6):
    nes.load_state(st); nes.press("select", 8, 50)
    for i in range(k): nes.press("down", 5, 12)
    nes.press("a", 8, 60); fr.append(nes.frame.copy())
Image.fromarray(np.vstack([np.hstack(fr[:3]), np.hstack(fr[3:])])).save(C + "/" + sys.argv[1])
r = nes.ram
for a in (0x380, 0x390, 0x3A0, 0x3B0, 0x3C0, 0x3D0, 0x3E0, 0x420, 0x430, 0x440): print(row(r, a))
