"""火力（$85）と下画面の「爆風の届く範囲」の確かめ：1-1 の開始位置 (0,0) で $85 を 0〜3 にして爆弾を置き，
実際にこわれたブロックの数（拡張 RAM の盤面）と，下画面の予告を比べる．壁抜け（$9F）の表示も見る．
  python3 tools/build.py bomberman2 && python3 games/bomberman2/test_fire.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
import dsrig
n = nes(); load("s11"); st = n.save_state(); rig = dsrig.Rig(); ok = True


def bricks(): w = n.wram; return {divmod(i - 0x314, 32) for i in range(0x314, 0x474) if w[i] & 0xF0 == 0x20}


for f in range(4):
    n.load_state(st); n.poke(0x85, f); n.run(3); d = rig.feed(n); b0 = bricks()
    pred = {(h["r"], h["c"]) for h in d["blast"]["hit"]}
    n.press("a", 3, 3); gone = set()
    for t in range(40):
        n.run(5); gone |= b0 - bricks()
        if n.ram[0x31] != 1: break
    good = gone == pred; ok = ok and good
    print(("OK  " if good else "NG  ") + "$85=%d：こわれたブロック %s／下画面の予告 %s" % (f, sorted(gone), sorted(pred)))
print("結果:", "すべて OK" if ok else "NG あり"); rig.close()
