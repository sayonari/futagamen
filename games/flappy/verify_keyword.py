"""キーワードの表（PRG $B99C〜，5 文字×40）と面の対応の確かめ：キーワード入力画面で，入力ずみの文字の置き場（$E8〜$EC．文字コード−$20）へ
直接書いてから EN を押し，始まった面の番号（$30）を見る．逆アセンブル（$AF06〜）では k 番目（0〜）のキーワード＝面 5k+1〜5k+5．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
n = nes(); n.run(100); n.press("select", 5, 60); st = n.save_state()
prg = open(os.path.join(ROOT, "roms", "flappy.nes"), "rb").read()[16:16 + 0x8000]
KW = [prg[0x399C + 5 * k:0x39A1 + 5 * k].decode() for k in range(40)]
print(KW); ok = 0; fr = []
for k in (0, 1, 7, 20, 39):
    n.load_state(st)
    for i, ch in enumerate(KW[k]): n.poke(0xE8 + i, ord(ch) - 0x20)
    n.press("a", 5, 40); f1 = n.frame.copy(); n.press("a", 5, 300); fr += [f1, n.frame.copy()]
    good = n.ram[0x30] == 5 * k + 1; ok += good
    print("%s → 面 %d（予想 %d）%s" % (KW[k], n.ram[0x30], 5 * k + 1, "OK" if good else "NG"))
montage(fr, 4, "keyword.png"); print("一致 %d/5" % ok)
