"""解析・撮影・試験に使う場面を .cache/teyandee/*.st に作る．  python3 games/teyandee/capture_states.py
b1＝タイトル後の説明／play＝ラウンド 1 の開始（ヤッ太郎）／walk＝1 回やられた後の出動キャラ選び／r3＝ラウンド 3／
cp14＝水中の部屋／cp17＝土の壁の手前／cp23＝ラウンド 1 のボス／rock＝岩の手前／sukashi・pururun＝その主役で始めた直後／fly＝ミエトルで飛行中
（cpN は再開地点 $5E を書き換えて作った解析用の近道）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def main():
    nes = nes_at()
    seq(nes, "w:200 w:200 start:5 w:120 start:5 w:120 start:5 w:120 start:5 w:120 start:5 w:200 start:5 w:200"); save(nes, "b1")
    for i in range(20): nes.run(260); nes.press("a", 5, 10)
    seq(nes, "a:5 w:120 w:120 w:120 a:5 w:120 w:200 w:200")                  # 出動キャラ選び
    seq(nes, "start:5 w:120 w:120 w:120 w:120 a:5 w:120 w:200 w:200 right:30 a:10 b:10 w:30"); save(nes, "play")
    nes.hold("right"); nes.run(2400); nes.pad = 0; save(nes, "walk")            # 敵に当たり続けて 1 回やられる
    assert nes.ram[0x44] == 1, "walk: 残機が 1 になっていない"
    nes_at("walk"); nes.poke(0x5D, 3); seq(nes, "start:5 w:200 w:200 a:5 w:200 a:5 w:200"); save(nes, "r3")
    for v in (11, 14, 17, 23):
        nes_at("walk"); nes.poke(0x5E, v); seq(nes, "start:5 w:200 w:200 a:5 w:260"); save(nes, "cp%d" % v)
    nes_at("cp11")
    for i in range(1200):
        nes.pad = 0; b = ["right"]
        if i % 50 < 22: b.append("a")
        if i % 12 < 4: b.append("b")
        nes.hold(*b); nes.poke(0x3F, 10); nes.run(1)
    nes.pad = 0; save(nes, "rock")
    for k, name in ((1, "sukashi"), (2, "pururun")):
        nes_at("walk"); seq(nes, "right:4 w:20 " * k + "start:5 w:200 w:200 a:5 w:200"); save(nes, name)
        assert nes.ram[0x3B] == k
    nes_at("play"); seq(nes, "start:5 w:40 right:4 w:15 right:4 w:15 up:4 w:15 a:5 w:80"); nes.hold("a"); nes.run(50); nes.pad = 0; save(nes, "fly")
    assert nes.ram[0x3B] == 5
    print("ok")


if __name__ == "__main__":
    main()
