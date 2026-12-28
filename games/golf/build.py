"""ゴルフの素材：フォント（CHR の背景側の先頭．数字と英大文字）と，18 ホールの全体図．
全体図は ROM を動かして撮った画面の右半分（.cache/golf/holes.png）．無ければ capture_holes.py を走らせて作る（1〜2 分）．"""
import os, subprocess, sys
from PIL import Image
import gamelib

TOP, H = 22, 210          # 下画面に出す範囲（画面の y=22〜231．上端の木と下端は切る）


def build(g, theme, rom):
    tiles = gamelib.chr_tiles(rom); assets = os.path.join(theme, "assets")
    gamelib.font_png([tiles[0x100 + i] for i in range(48)], os.path.join(assets, "font.png"), plane=2)      # 字は色 2（地は色 3）
    src = os.path.join(g["cache"], "holes.png")
    if not os.path.exists(src):
        subprocess.run([sys.executable, os.path.join(g["dir"], "capture_holes.py")], check=True)
    im = Image.open(src).convert("RGB").crop((0, TOP, 128 * 18, TOP + H))
    im.convert("P", palette=Image.ADAPTIVE, colors=16).save(os.path.join(assets, "holes.png"), optimize=True)
