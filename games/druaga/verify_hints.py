"""宝箱の出し方の表（theme/hints.js）のうち，資料で書き方が割れていた階を，本物のゲームで確かめる．
  PYTHONPATH=games/druaga python3 games/druaga/verify_hints.py [階…]
出し方の判定は PRG $8A89〜（階ごとの処理．番地の表は $8FFF）．敵は表から消し，自動操作で歩かせて，宝箱の印 $E5 が立つかを見る．ちがう場所では立たないことも見る"""
import sys
from bot import *
import verify

def clear(nes):
    for i in range(2, 24): nes.poke(0x605 + i * 8, 0x38)          # 敵を消す（0x38＝いない）

def go(nes, dst, sword=False):
    last = "up"
    for _ in range(3000):                                        # 歩いている間も敵を消しつづける
        clear(nes); r = nes.ram
        if not r[0xBB]: nes.pad = 0; nes.run(1); continue
        if at(r, dst): nes.pad = 0; nes.run(4); return True
        p = path(r, cell_px(r), dst)
        if p is None: return False
        last = p[0] if p else last; nes.hold(*([last] + (["a"] if sword else []))); nes.run(1)
    nes.pad = 0; return False

def face(nes, d):                                                # その場で向きだけ変える（壁があればぶつかるだけ）
    nes.hold(d); nes.run(3); nes.pad = 0; nes.run(3)

def swing(nes): nes.hold("a"); nes.run(12); nes.pad = 0; nes.run(12)

def f9(nes): a = [go(nes, (0, 7)), int(nes.ram[0xE5])]; go(nes, (0, 8)); return a
def f30(nes):
    out = []
    for k in range(3): go(nes, (1, 11)); out.append(int(nes.ram[0xE5])); go(nes, (1, 12) if path(nes.ram, (1, 11), (1, 12)) and len(path(nes.ram, (1, 11), (1, 12))) < 6 else (1, 10))
    return out
def f28(nes):
    d = (int(nes.ram[0xAD]), int(nes.ram[0xAC])); s = cell_px(nes.ram); nes.poke(0x99, 0); go(nes, d); a = int(nes.ram[0xE5]); go(nes, s); b = int(nes.ram[0xE5]); go(nes, d, True); return a, b
def f31(nes): nes.run(10); a = int(nes.ram[0xE5]); [nes.press("select", 5, 4) for _ in range(6)]; return a
def f50(nes): go(nes, (0, 0)); go(nes, (6, 15)); a = int(nes.ram[0xE5]); go(nes, (6, 0)); go(nes, (0, 15)); return a
def down(*cells):
    def f(nes):
        out = []
        for c in cells: go(nes, (c[0] - 1, c[1]) if path(nes.ram, (c[0] - 1, c[1]), c) == ["down"] else c); out.append(int(nes.ram[0xE5])); go(nes, c); face(nes, "down"); go(nes, c)
        return out
    return f
CASE = {9: f9, 28: f28, 30: f30, 31: f31, 50: f50, 53: down((6, 8), (5, 8)), 54: down((0, 8), (1, 8)), 58: down((5, 8), (1, 8), (3, 8))}

if __name__ == "__main__":
    for f in [int(a) for a in sys.argv[1:]] or sorted(CASE):
        nes = verify.enter(f); r = nes.ram
        for i in (30, 48, 51): nes.poke(0x480 + i, 1)
        clear(nes); before = int(nes.ram[0xE5]); mid = CASE[f](nes); nes.run(6)
        print("%2d階 はじめ %d 途中 %s 終わり %d マス %02X 階 %d 残り %d" % (f, before, mid, nes.ram[0xE5], nes.ram[0x92], nes.ram[0xC0], nes.ram[0xCB]), flush=True)
