"""ドラえもん用の解析部品．gl に「2コンも押せるエミュレータ」を差し込む（ワールド選択の裏技に 2コンの A＋B が要るため）．"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl
from gl import *
from nesrun import Nes, BUTTONS


class Nes2(Nes):
    pad2 = 0

    def _on_input(self, port, device, index, id_):
        if port == 1 and device == 1:
            if id_ == 256: return self.pad2
            return 1 if self.pad2 >> id_ & 1 else 0
        return Nes._on_input(self, port, device, index, id_)


def nes_at(name=None):
    if gl._NES is None:
        gl._NES = Nes2(game=gl.GID); gl._NES.run(5)
    return gl.nes_at(name)


def start_world(w):
    """タイトルでセレクトを w 回（0＝開拓編，1＝魔境編，2＝海底編），2コンの A＋B を押しながらスタート"""
    nes = nes_at(); nes.load_state(pickle.load(open(os.path.join(C, "title.st"), "rb"))); nes.run(2)
    for _ in range(w): seq(nes, "select:4 w:8")
    nes.pad2 = (1 << BUTTONS["a"]) | (1 << BUTTONS["b"])
    seq(nes, "w:4 start:6 w:30"); nes.pad2 = 0
    return nes
