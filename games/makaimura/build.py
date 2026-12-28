"""魔界村の素材：武器5種の絵とアーサーの絵（どちらもゲーム画面から切り出したもの）．
先に python3 games/makaimura/capture_items.py で .cache/makaimura/ に作っておく．"""
import os, shutil


def build(g, theme, rom):
    for f in ("items.png", "arthur.png"):
        src = os.path.join(g["cache"], f)
        assert os.path.exists(src), "素材がありません．python3 games/makaimura/capture_items.py を実行してください"
        shutil.copy(src, os.path.join(theme, "assets", f))
