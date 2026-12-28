# -*- coding: utf-8 -*-
import importlib
import screens


def build(chr_):
    scenes = [screens.title(chr_), screens.gameover(chr_), screens.ending(chr_)]
    stages = []
    for name in ('stage1', 'stage2', 'stage3', 'stage4', 'stage5'):
        try:
            mod = importlib.import_module(name)
        except ImportError:
            continue
        sc, ar, m, spd = mod.build(chr_)
        stages.append((len(scenes), len(scenes) + 1, m, spd))
        scenes += [sc, ar]
    return scenes, stages
