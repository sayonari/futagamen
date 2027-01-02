"""tools/nesrun.py と同じ使い方の Nes を，ブラウザの中のコア（WebAssembly）につなぐ版．
書庫（packs/scripts.json）には，これが tools/nesrun.py として入る．games/ のスクリプトは違いを意識しない．
行き来を減らす工夫：run(n) は1回の呼び出しで n コマ進める．画面と本体 RAM は，読まれたときに1回だけ写し，次に動かすまで使い回す．
値の受け渡しは「Python 側の置き場所の番地」を渡して JS に直接書いてもらう（worker.js の nescore）．"""
import json
import os

import numpy as np
from PIL import Image
import nescore as K

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CORE = "web"
BUTTONS = {"b": 0, "y": 1, "select": 2, "start": 3, "up": 4, "down": 5, "left": 6, "right": 7, "a": 8, "x": 9, "l": 10, "r": 11}
Variable = AUDIOB_CB = object      # tools/retro.py が名前だけ読む


def _at(a): return a.__array_interface__["data"][0]


_RAM = np.zeros(0x800, np.uint8); _RAMP = _at(_RAM)
_FR = np.zeros((240, 256, 3), np.uint8); _FRP = _at(_FR)
_BUF = np.zeros(0x10000, np.uint8); _BUFP = _at(_BUF)
_run, _ram, _frame, _peek, _vpeek = K.run, K.ram, K.frame, K.peek, K.vpeek


def default_rom(game="keru"):
    g = json.load(open(os.path.join(ROOT, "games", game, "game.json")))
    return os.path.join(ROOT, "roms", g["rom"])


class _Lib:
    """nes.lib を直に呼ぶスクリプトのための最小の口"""
    retro_get_memory_data = staticmethod(lambda kind: K.memPtr(kind))
    retro_get_memory_size = staticmethod(lambda kind: K.memSize(kind))


def _connect(retro):
    """tools/retro.py のクラスのうち，コアに触る所だけをブラウザのコアへつなぐ"""
    def init(self, rom=None, core=None, game=None): self.sys = type(self).sys; Nes._start(self, rom, core, game); self.sound = None
    def peek(self, addr, n=1): return self._block(K.peek32, addr, n)
    def poke(self, addr, value): return K.poke32(int(addr), int(value))
    def nothing(self): pass
    R = retro.Retro; R.__init__ = init; R.peek = peek; R.poke = R.wpoke = poke; R._cart = lambda self: K.memSize(0); retro.Gb._before_init = nothing


class Nes:
    _made = False

    def __init__(self, rom=None, core=CORE, game="keru"):
        import retro; c = retro.pick(game, rom)      # スーパーファミコン・ゲームボーイ（tools/retro.py）なら，そのクラスに変わる
        if c: _connect(retro); self.__class__ = c; c.__init__(self, rom, core, game); return
        self._start(rom, core, game)

    def _start(self, rom, core, game):
        if Nes._made: raise RuntimeError("Nes() は1プロセスに1つだけ作れます")      # 1つの手順に1つ．手順ごとにコアもモジュールも作り直す
        Nes._made = True
        self.rom = rom or default_rom(game); self.lib = _Lib(); self.pixfmt = 1; self.ext = True; self.pad = 0; self.frames = 0
        self._fr = None; self._drawn = False; self._ramok = False
        with open(self.rom, "rb") as f: self.romdata = f.read()
        a = np.frombuffer(self.romdata, np.uint8)
        # ファイル名はセーブステートの頭に書かれる．rockman4・6 は状態の中を決まった位置で読むので，Mac・Android と同じ名前で渡すこと
        if not K.load(_at(a), len(a), os.path.basename(self.rom)): raise RuntimeError("retro_load_game に失敗")
        if K.sys == "nes" and type(self)._on_env is not Nes._on_env:      # コアが知らせるメモリ配置（命令 36）を受け取るスクリプト（smb3，kirby，waiwai）向け
            import webctypes; self._on_env(36, webctypes.memory_map())

    def _on_env(self, cmd, data): return False
    def _on_input(self, port, device, index, id_): return 0

    @property
    def frame(self):
        """いまの画面（240x256x3 の numpy）"""
        if self._fr is None and self._drawn: _frame(_FRP); h = min(K.rawH(), 240) if K.sys == "sfc" else 0; self._fr = (_FR[(240 - h) // 2:(240 + h) // 2] if h else _FR[:144, :160] if K.sys == "gb" else _FR).copy()
        return self._fr

    # --- 操作 ---
    def run(self, n=1):
        n = int(n)
        if n <= 0: return
        _run(n, int(self.pad), int(getattr(self, "pad2", 0))); self.frames += n; self._fr = None; self._drawn = True; self._ramok = False

    def hold(self, *names):
        self.pad = 0
        for n in names: self.pad |= 1 << BUTTONS[n]

    def press(self, names, frames=4, after=8):
        if isinstance(names, str): names = (names,)
        self.hold(*names); self.run(frames); self.pad = 0; self.run(after)

    def _mem(self, kind):
        size = K.memSize(kind)
        if not size: return np.zeros(0, np.uint8)
        a = np.empty(size, np.uint8); K.read(K.memPtr(kind), size, _at(a)); return a

    @property
    def ram(self):  # CPU RAM $0000-$07FF
        if not self._ramok: _ram(_RAMP); self._ramok = True
        return _RAM.copy()

    @property
    def sram(self): return self._mem(0)  # $6000-$7FFF

    def poke(self, addr, value): K.poke(int(addr), int(value)); self._ramok = False

    def _block(self, f, addr, n):
        if n <= 0x10000: f(int(addr), int(n), _BUFP); return _BUF[:n].copy()
        a = np.empty(n, np.uint8); f(int(addr), int(n), _at(a)); return a

    def peek(self, addr, n=1): return self._block(_peek, addr, n)
    def vpeek(self, addr, n=1): return self._block(_vpeek, addr, n)
    def wpoke(self, addr, value): self._ramok = False; return K.wpoke(int(addr), int(value))
    def vpoke(self, addr, value): return K.vpoke(int(addr), int(value))

    def save_state(self):
        a = np.empty(K.stateSize(), np.uint8)
        if not K.saveState(_at(a), len(a)): raise RuntimeError("serialize 失敗")
        return (a.tobytes(), self.frames)

    def load_state(self, st):
        raw, self.frames = st; self._ramok = False
        a = np.frombuffer(raw, np.uint8)
        if not K.loadState(_at(a), len(a)): raise RuntimeError("unserialize 失敗")

    def screenshot(self, path, scale=2):
        im = Image.fromarray(self.frame)
        if scale != 1: im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        im.save(path); return path
