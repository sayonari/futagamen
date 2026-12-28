"""確認用：.cache/<id>/shots/ の画像を数枚ずつ1枚に並べる（目で見る枚数を減らす）．
  python3 games/wagyan1/sheet.py <id> 出力名 画像名...   → .cache/<id>/shots/_<出力名>.png"""
import os, sys
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
gid, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
d = os.path.join(ROOT, ".cache", gid, "shots"); cols = 3 if len(names) > 4 else 2
ims = [Image.open(os.path.join(d, n + ".png")).convert("RGB").resize((480, 360), Image.NEAREST) for n in names]
sheet = Image.new("RGB", (cols * 484, ((len(ims) + cols - 1) // cols) * 364), (90, 0, 90))
for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * 484, (i // cols) * 364))
sheet.save(os.path.join(d, "_" + out + ".png")); print(os.path.join(d, "_" + out + ".png"))
