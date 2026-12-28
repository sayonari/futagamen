"""検証・撮影に使う場面を .cache/kirby/*.st に作る（1〜2分）．ほかのスクリプトより先に1回実行する．
  hub1      レベル1 の広場（始めた直後）
  s11       1-1 の最初の部屋
  mouthful  1-1 で敵を口に入れた状態（$05E2 を書き換えて飲み込めば，好きな能力を「自然な手順」で持たせられる）
  fire/none ファイアを持った状態／スカを飲んで能力なしの状態
  door11_0  1-1 の最初の扉の前（上を押すと次の部屋へ）
  s11_r4    1-1 のゴールの部屋，s11_r5＝クリアして広場に戻ったところ，s12＝1-2 の最初の部屋
  hub2      レベル2 の広場（解析用に $0562 を書き換えて作ったもの．正規の進行ではない）"""
from kb import *

nes = nes_at()
nes.run(700); nes.press("start", 5, 180); nes.press("a", 5, 120); nes.press("a", 5, 400); nes.run(200); save(nes, "hub1")
nes.hold("left"); nes.run(14); nes.pad = 0; nes.run(20); nes.press("up", 5, 500); save(nes, "s11")
# 敵を口に入れる
nes.hold("right"); nes.run(125); nes.pad = 0; nes.run(5); nes.hold("b"); nes.run(170); nes.pad = 0; nes.run(20)
assert nes.ram[0x5E2] != 0xFF, "敵を吸い込めなかった"
save(nes, "mouthful"); M = nes.save_state()
nes.poke(0x5E2, 0); nes.press("down", 5, 5); nes.run(200); assert nes.ram[0x5E3] == 0; save(nes, "fire")
nes.load_state(M); nes.run(1); nes.poke(0x5E2, 0xFF); nes.press("down", 5, 5); nes.run(300); assert nes.ram[0x5E3] == 0xFF; save(nes, "none")
# 1-1 を最後まで
load(nes, "s11"); fly_right(nes, 24 * 60); nes.press("b", 5, 120); S = nes.save_state()
for n in (0, -6, -12, -18, -24, -30, 6, 12, 18):          # 扉に入れる位置をさがす
    nes.load_state(S); nes.run(1)
    if n: nes.hold("left" if n < 0 else "right"); nes.run(abs(n)); nes.pad = 0; nes.run(20)
    S2 = nes.save_state(); nes.press("up", 4, 260)
    if room(nes)[0] == 0x2C: break
assert room(nes)[0] == 0x2C, "1-1 の最初の扉に入れなかった"
nes.load_state(S2); nes.run(1); save(nes, "door11_0")
nes.press("up", 4, 260); save(nes, "s11_room2")
for k in range(3):
    fly_right(nes); ok = enter_door(nes); save(nes, "s11_r%d" % (k + 3))
    print("部屋 %02X  クリアの印 $0521=%02X" % (room(nes)[0], nes.ram[0x521]))
assert nes.ram[0x521] == 1 and room(nes)[0] == 0, "1-1 をクリアできなかった"
nes.run(200); S = nes.save_state()
for n in range(30, 200, 6):
    nes.load_state(S); nes.run(1); nes.hold("right"); nes.run(n); nes.pad = 0; nes.run(40); nes.press("up", 4, 300)
    if room(nes)[0] != 0: nes.run(200); save(nes, "s12"); print("1-2 の部屋 %02X  扉の番号 $056C=%d" % (room(nes)[0], nes.ram[0x56C])); break
load(nes, "s11_r4"); nes.poke(0x562, 1)
for i in range(520):
    nes.hold("right", "up") if (i % 20) < 12 else nes.hold("right"); nes.run(1)
nes.pad = 0; nes.run(60); save(nes, "hub2"); print("レベル2 の広場：部屋 %02X" % room(nes)[0])
