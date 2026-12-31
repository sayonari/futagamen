"""ご近所冒険隊の素材：町の絵（capture_town.py が撮ったもの）を詰める"""
import os
from PIL import Image


def build(g, theme, rom):
    src = os.path.join(g["cache"], "town"); out = os.path.join(theme, "assets"); assert os.path.exists(os.path.join(src, "all.png")), "素材がありません．python3 games/gokinjo/capture_town.py を実行してください"
    for f in sorted(os.listdir(src)):
        if f.endswith(".png"): Image.open(os.path.join(src, f)).convert("RGB").quantize(256, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(os.path.join(out, "t" + f), optimize=True)
