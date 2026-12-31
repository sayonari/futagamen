"""libretro コア（Mesen）を画面なしで動かす最小フロントエンド．

解析用：ボタン入力を与えてコマ送りし，RAM・画面・セーブステートを取り出す．
使い方:
    from nesrun import Nes
    nes = Nes(game="smb")  # games/smb/game.json の ROM を読む（省略時はケルナグール）
    nes.run(60)            # 60 フレーム進める
    nes.press("start", 5)  # 5 フレーム押す
    nes.ram                # CPU RAM 2KB（numpy uint8 のコピー）
    nes.screenshot("a.png")
"""
import ctypes as C
import glob
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OLD_CORE = os.path.expanduser("~/Library/Application Support/RetroArch/cores/mesen_libretro.dylib")
DS_CORE = os.path.join(ROOT, ".cache", "core", "mesen_ds.dylib")      # core/build_mac.sh で作る改造版（全メモリの読み書きの口つき）
CORE = os.environ.get("DS_CORE_PATH") or (DS_CORE if os.path.exists(DS_CORE) else OLD_CORE)

BUTTONS = {"b": 0, "y": 1, "select": 2, "start": 3, "up": 4, "down": 5, "left": 6, "right": 7, "a": 8, "x": 9}

# [multi] スーパーファミコンの L・R
BUTTONS.update(l=10, r=11)
# [/multi]

class GameInfo(C.Structure):
    _fields_ = [("path", C.c_char_p), ("data", C.c_void_p), ("size", C.c_size_t), ("meta", C.c_char_p)]


class Variable(C.Structure):
    _fields_ = [("key", C.c_char_p), ("value", C.c_char_p)]


ENV_CB = C.CFUNCTYPE(C.c_bool, C.c_uint, C.c_void_p)
VIDEO_CB = C.CFUNCTYPE(None, C.c_void_p, C.c_uint, C.c_uint, C.c_size_t)
AUDIO_CB = C.CFUNCTYPE(None, C.c_int16, C.c_int16)
AUDIOB_CB = C.CFUNCTYPE(C.c_size_t, C.c_void_p, C.c_size_t)
POLL_CB = C.CFUNCTYPE(None)
INPUT_CB = C.CFUNCTYPE(C.c_int16, C.c_uint, C.c_uint, C.c_uint, C.c_uint)


def default_rom(game="keru"):
    import json
    g = json.load(open(os.path.join(ROOT, "games", game, "game.json")))
    return os.path.join(ROOT, "roms", g["rom"])


class Nes:
    _made = False

    def __init__(self, rom=None, core=CORE, game="keru"):
        # [multi] スーパーファミコン・ゲームボーイ（tools/retro.py）なら，そのクラスに変わる
        import retro; c = retro.pick(game, rom)
        if c: self.__class__ = c; c.__init__(self, rom, core, game); return
        self._start(rom, core, game)

    def _before_init(self): pass

    def _start(self, rom, core, game):
        # [/multi]
        # コアは1プロセスに1つだけ（2つ作ると状態が混ざる）．別のゲームを動かすときは別プロセスで
        if Nes._made:
            raise RuntimeError("Nes() は1プロセスに1つだけ作れます")
        Nes._made = True
        self.rom = rom or default_rom(game)
        self.lib = C.CDLL(core)
        self.pixfmt = 0  # 0=0RGB1555 1=XRGB8888 2=RGB565
        self._raw = self._frame = None      # 画面は読まれたときだけ配列にする（撮影が 2〜3 割速くなる）
        self.pad = 0  # 押しているボタンのビット集合（1P）
        self.frames = 0
        self._sysdir = C.c_char_p(os.path.join(ROOT, ".cache").encode())
        os.makedirs(os.path.join(ROOT, ".cache"), exist_ok=True)

        self._env = ENV_CB(self._on_env)
        self._video = VIDEO_CB(self._on_video)
        self._audio = AUDIO_CB(lambda l, r: None)
        self._audiob = AUDIOB_CB(lambda d, n: n)
        self._poll = POLL_CB(lambda: None)
        self._input = INPUT_CB(self._on_input)

        L = self.lib
        L.retro_get_memory_data.restype = C.c_void_p
        L.retro_get_memory_data.argtypes = [C.c_uint]
        L.retro_get_memory_size.restype = C.c_size_t
        L.retro_get_memory_size.argtypes = [C.c_uint]
        L.retro_serialize_size.restype = C.c_size_t
        L.retro_serialize.argtypes = [C.c_void_p, C.c_size_t]
        L.retro_serialize.restype = C.c_bool
        L.retro_unserialize.argtypes = [C.c_void_p, C.c_size_t]
        L.retro_unserialize.restype = C.c_bool
        L.retro_load_game.argtypes = [C.POINTER(GameInfo)]
        L.retro_load_game.restype = C.c_bool

        for name, typ in (("environment", ENV_CB), ("video_refresh", VIDEO_CB), ("audio_sample", AUDIO_CB),
                          ("audio_sample_batch", AUDIOB_CB), ("input_poll", POLL_CB), ("input_state", INPUT_CB)):
            fn = getattr(L, "retro_set_" + name)
            fn.argtypes, fn.restype = [typ], None
        self.ext = hasattr(L, "retro_ds_peek")      # 改造版のコアか
        if self.ext:
            for n in ("peek", "vpeek"):
                f = getattr(L, "retro_ds_" + n); f.argtypes, f.restype = [C.c_uint16, C.c_void_p, C.c_uint32], None
            for n in ("poke", "vpoke"):
                f = getattr(L, "retro_ds_" + n); f.argtypes, f.restype = [C.c_uint16, C.c_uint8], C.c_bool
        L.retro_init.restype = None
        L.retro_run.restype = None
        L.retro_set_environment(self._env)
        # [multi]
        self._before_init()
        # [/multi]
        L.retro_init()  # Mesen は init の後でないと映像コールバックを受け取れない
        L.retro_set_video_refresh(self._video)
        L.retro_set_audio_sample(self._audio)
        L.retro_set_audio_sample_batch(self._audiob)
        L.retro_set_input_poll(self._poll)
        L.retro_set_input_state(self._input)

        with open(self.rom, "rb") as f:
            self.romdata = f.read()
        self._rombuf = C.create_string_buffer(self.romdata, len(self.romdata))
        info = GameInfo(self.rom.encode(), C.cast(self._rombuf, C.c_void_p), len(self.romdata), None)
        if not L.retro_load_game(C.byref(info)):
            raise RuntimeError("retro_load_game に失敗")

    # --- コールバック ---
    def _on_env(self, cmd, data):
        cmd &= 0xFFFF
        if cmd == 10:  # SET_PIXEL_FORMAT
            self.pixfmt = C.cast(data, C.POINTER(C.c_int))[0]
            return True
        if cmd in (9, 31):  # GET_SYSTEM_DIRECTORY / GET_SAVE_DIRECTORY
            C.cast(data, C.POINTER(C.c_char_p))[0] = self._sysdir
            return True
        if cmd == 15:  # GET_VARIABLE
            C.cast(data, C.POINTER(Variable))[0].value = None
            return False
        if cmd == 17:  # GET_VARIABLE_UPDATE
            C.cast(data, C.POINTER(C.c_bool))[0] = False
            return True
        return False

    def _on_video(self, data, w, h, pitch):
        if not data:
            return
        self._raw = (C.string_at(data, pitch * h), w, h, pitch); self._frame = None

    @property
    def frame(self):
        """いまの画面（240x256x3 の numpy）"""
        if self._frame is None and self._raw:
            buf, w, h, pitch = self._raw
            if self.pixfmt == 1:
                a = np.frombuffer(buf, np.uint8).reshape(h, pitch // 4, 4)[:, :w, :3][:, :, ::-1]
            elif self.pixfmt == 2:
                p = np.frombuffer(buf, np.uint16).reshape(h, pitch // 2)[:, :w]
                a = np.stack([(p >> 11 & 31) << 3, (p >> 5 & 63) << 2, (p & 31) << 3], -1).astype(np.uint8)
            else:
                p = np.frombuffer(buf, np.uint16).reshape(h, pitch // 2)[:, :w]
                a = np.stack([(p >> 10 & 31) << 3, (p >> 5 & 31) << 3, (p & 31) << 3], -1).astype(np.uint8)
            self._frame = a.copy()
        return self._frame

    def _on_input(self, port, device, index, id_):
        if port == 0 and device == 1:
            if id_ == 256:  # ビットマスク一括取得
                return self.pad
            return 1 if self.pad >> id_ & 1 else 0
        return 0

    # --- 操作 ---
    def run(self, n=1):
        for _ in range(n):
            self.lib.retro_run()
            self.frames += 1

    def hold(self, *names):
        self.pad = 0
        for n in names:
            self.pad |= 1 << BUTTONS[n]

    def press(self, names, frames=4, after=8):
        """ボタンを frames フレーム押し，離して after フレーム待つ．names は 'a' か ('a','right')"""
        if isinstance(names, str):
            names = (names,)
        self.hold(*names)
        self.run(frames)
        self.pad = 0
        self.run(after)

    def _mem(self, kind):
        size = self.lib.retro_get_memory_size(kind)
        ptr = self.lib.retro_get_memory_data(kind)
        if not ptr or not size:
            return np.zeros(0, np.uint8)
        return np.frombuffer(C.string_at(ptr, size), np.uint8).copy()

    @property
    def ram(self):  # CPU RAM $0000-$07FF
        return self._mem(2)

    @property
    def sram(self):  # $6000-$7FFF
        return self._mem(0)

    def poke(self, addr, value):
        ptr = self.lib.retro_get_memory_data(2)
        C.cast(ptr, C.POINTER(C.c_uint8))[addr] = value

    # --- 改造版のコアだけ：全メモリの読み書き（自前アプリの内蔵エミュと同じ口） ---
    def peek(self, addr, n=1):
        """CPU から見た $0000〜$FFFF を読む（カートリッジ RAM・ROM も可）→ numpy uint8"""
        b = C.create_string_buffer(n); self.lib.retro_ds_peek(addr, b, n); return np.frombuffer(b.raw, np.uint8).copy()

    def wpoke(self, addr, value):
        """本体 RAM かカートリッジ RAM へ書く．RAM でなければ False"""
        return self.lib.retro_ds_poke(addr, value)

    def vpeek(self, addr, n=1):
        """PPU 側（$0000〜 絵，$2000〜 画面の並び，$3F00〜 色）を読む"""
        b = C.create_string_buffer(n); self.lib.retro_ds_vpeek(addr, b, n); return np.frombuffer(b.raw, np.uint8).copy()

    def vpoke(self, addr, value):
        return self.lib.retro_ds_vpoke(addr, value)

    def save_state(self):
        n = self.lib.retro_serialize_size()
        buf = C.create_string_buffer(n)
        if not self.lib.retro_serialize(buf, n):
            raise RuntimeError("serialize 失敗")
        return (buf.raw, self.frames)

    def load_state(self, st):
        raw, self.frames = st
        buf = C.create_string_buffer(raw, len(raw))
        if not self.lib.retro_unserialize(buf, len(raw)):
            raise RuntimeError("unserialize 失敗")

    def screenshot(self, path, scale=2):
        im = Image.fromarray(self.frame)
        if scale != 1:
            im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
        im.save(path)
        return path


if __name__ == "__main__":
    import sys

    gid = sys.argv[2] if len(sys.argv) > 2 else "keru"
    nes = Nes(game=gid)
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 300
    nes.run(n)
    out = os.path.join(ROOT, ".cache", "boot.png")
    print(nes.screenshot(out), nes.frame.shape, "pixfmt", nes.pixfmt, "ram", len(nes.ram), "sram", len(nes.sram))
