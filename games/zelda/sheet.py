"""確認用：.cache/zelda/shots/ の画像を並べて1枚にする．  python3 games/zelda/sheet.py 出力名 画像名…"""
import os, sys
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".cache", "zelda", "shots")
ims = [Image.open(os.path.join(D, n + ".png")).convert("RGB") for n in sys.argv[2:]]
w, h = ims[0].size; cols = 2 if len(ims) > 1 else 1; rows = (len(ims) + cols - 1) // cols
sheet = Image.new("RGB", (cols * (w + 8), rows * (h + 8)), (60, 60, 60))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * (w + 8), (i // cols) * (h + 8)))
sheet.save(os.path.join(D, sys.argv[1] + ".png")); print(sheet.size)
