"""確認用の場面（.cache/chipdale2/*.st）を作る．  python3 games/chipdale2/capture.py
  play … 最初の場面（レストラン）の開始直後      continue … ハート 1 にして右へ歩かせ，やられてコンティニュー画面になったところ
  sewer … コンティニュー画面で場面番号 $73 に 6 を書いて再開（下水道）"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def main():
    nes = nes_at()
    seq(nes, "w:300 start:5 w:90 start:5 w:90 start:5 w:150 a:5 w:150 a:5 w:150 a:5 w:150 a:5 w:150 a:5 w:150 a:5 w:150 a:5 w:150 start:5 w:200 start:5 w:200 a:5 w:200 start:5 w:60")
    save(nes, "play"); nes.poke(0xA7, 1)
    for i in range(640):
        nes.hold("right") if (i // 10) % 6 else nes.hold("right", "a")
        nes.run(1)
    nes.pad = 0; save(nes, "continue"); print("continue: クレジット $76 =", nes.ram[0x76])
    nes.poke(0x73, 6); nes.press("start", 5, 200); nes.poke(0x73, 6); nes.run(400); save(nes, "sewer"); print("sewer: $73 =", nes.ram[0x73])


if __name__ == "__main__":
    main()
