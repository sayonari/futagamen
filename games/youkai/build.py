"""妖怪道中記の素材．
  assets/icons.png … 持ち物の絵 12 個（16×16 を横に並べたもの）．games/youkai/capture_icons.py が手元の ROM でゲームを動かして
                     .cache/youkai/icons.png に切り出したものを写す（無ければその場で作る）．ROM 由来なので dist/ にだけ置く．"""
import os, shutil, subprocess, sys


def build(g, theme, rom):
    src = os.path.join(g["cache"], "icons.png")
    if not os.path.exists(src):
        subprocess.run([sys.executable, os.path.join(g["dir"], "capture_icons.py")], check=True, cwd=os.path.dirname(os.path.dirname(g["dir"])))
    os.makedirs(os.path.join(theme, "assets"), exist_ok=True)
    shutil.copy(src, os.path.join(theme, "assets", "icons.png"))
