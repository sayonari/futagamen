"""忍者龍剣伝III の素材を，手元の ROM の表から作る（撮影はしない）．中身は njrom.py，人物と物の部品の並びは sprites.json（数字だけ．絵は入っていない）"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
for m in ("njrom",): sys.modules.pop(m, None)
from njrom import assets


def build(g, theme, rom):
    a = os.path.join(theme, "assets"); os.makedirs(a, exist_ok=True)
    assets(g["id"], gamelib.prg(rom), np.stack(gamelib.chr_tiles(rom)), json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sprites.json"))), a)
