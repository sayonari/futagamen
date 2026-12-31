"""プリンス・オブ・ペルシャの素材：全部の面の部屋の絵（capture_rooms.py が撮ったもの）を，色数を減らさずに詰める"""
import os
from PIL import Image


def build(g, theme, rom):
    src = os.path.join(g["cache"], "rooms"); out = os.path.join(theme, "assets"); assert os.path.exists(os.path.join(src, "26.png")), "素材がありません．python3 games/pop/capture_rooms.py を実行してください"
    for f in sorted(os.listdir(src)):
        if f.endswith(".png"): Image.open(os.path.join(src, f)).convert("RGB").quantize(256, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(os.path.join(out, "r" + f), optimize=True)
