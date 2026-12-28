"""確認用の場面（.cache/chipdale1/*.st）を作る．  python3 games/chipdale1/capture.py
  play  … ゾーン 0 の開始直後      hold … 木箱を持ち上げたところ
  map   … ゾーン 0 クリア後の地図（$6D に 1 を書いてクリアあつかいにした）
  zoneA … 地図で下を押してゾーン A に入ったところ      mapA … ゾーン A クリア後の地図"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *

TALK = "a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:200 a:5 w:300"


def main():
    nes = nes_at(); seq(nes, "w:200 start:5 w:60 start:5 w:60 start:5 w:120 a:5 w:120 a:5 w:300"); save(nes, "play")
    nes.hold("right")
    for i in range(200):
        nes.run(1)
        if nes.ram[0x4F0] >= 0xD0: break
    nes.pad = 0; nes.run(10)
    for i in range(30):
        nes.hold("right", "b") if i % 4 < 2 else nes.hold("right"); nes.run(2)
        if nes.ram[0x54] == 3: break
    nes.pad = 0; nes.run(40); save(nes, "hold"); print("hold: $56=%02X" % nes.ram[0x56])
    nes = nes_at("play"); nes.poke(0x6D, 1); nes.run(300); seq(nes, TALK); save(nes, "map"); print("map: $52=%02X $38=%02X" % (nes.ram[0x52], nes.ram[0x38]))
    nes.run(120); nes.press("down", 6, 400); save(nes, "zoneA"); print("zoneA: $31=%02X" % nes.ram[0x31])
    nes.poke(0x6D, 1); nes.run(300); seq(nes, TALK + " a:5 w:300"); save(nes, "mapA"); print("mapA: $38=%02X $37=%02X" % (nes.ram[0x38], nes.ram[0x37]))


if __name__ == "__main__":
    main()
