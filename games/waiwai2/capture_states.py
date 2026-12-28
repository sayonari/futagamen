"""検証・撮影に使う場面を .cache/waiwai2/*.st に作る．ほかのスクリプトより先に1回実行する．
  teamsel  START / PASS WORD の画面      csel  キャラクターの組を選ぶ画面      map  ワールドマップ
  s1_team0〜3  4 つの組それぞれでワールド1 を始めたところ
操作の覚え書き：変身は「上を押しながら A」（変身アイテムを取って，画面下の3つの絵が順に光っている間だけ）"""
from w2 import *

nes = nes_at()
nes.run(400); nes.press("start", 5, 120); nes.press("start", 5, 120); save(nes, "teamsel")
nes.press("a", 5, 240); save(nes, "csel"); S = nes.save_state()
for k in range(4):
    nes.load_state(S); nes.run(1)
    for i in range(k): nes.press("down", 5, 30)
    nes.press("a", 5, 240)
    if k == 0: save(nes, "map")
    nes.press("a", 5, 240); nes.press("a", 5, 240); nes.run(500)
    r = nes.ram; assert r[0x7D6] == 5, "ステージに入れなかった"
    print("組 %d：$07F0〜 = %s" % (k, list(r[0x7F0:0x7F3]))); save(nes, "s1_team%d" % k)
