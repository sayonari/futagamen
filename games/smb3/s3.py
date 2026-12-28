"""SMB3 解析用の共通部品．Nes を起動し，マップ画面・コース内の状態を作る．電池バックアップ側（$6000〜）は解析のときだけ読む（実機では読めない）．"""
import ctypes as C, os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
CACHE = os.path.join(ROOT, ".cache", "smb3"); SH = os.path.join(CACHE, "shots"); os.makedirs(SH, exist_ok=True)


class MemDesc(C.Structure):
    _fields_ = [("flags", C.c_uint64), ("ptr", C.c_void_p), ("offset", C.c_size_t), ("start", C.c_size_t), ("select", C.c_size_t),
                ("disconnect", C.c_size_t), ("len", C.c_size_t), ("addrspace", C.c_char_p)]


class MemMap(C.Structure):
    _fields_ = [("descriptors", C.POINTER(MemDesc)), ("num", C.c_uint)]


class Nes3(Nes):
    """コアが知らせてくるメモリ配置（SET_MEMORY_MAPS）を覚えて，$6000〜 の作業用 RAM も読めるようにした Nes（解析専用）"""
    pages = None

    def _on_env(self, cmd, data):
        if cmd & 0xFFFF == 36:
            mm = C.cast(data, C.POINTER(MemMap))[0]
            for i in range(mm.num):
                d = mm.descriptors[i]
                if 0x6000 <= d.start < 0x8000: self.pages = self.pages or {}; self.pages[d.start] = (d.ptr, d.len)
            return True
        return Nes._on_env(self, cmd, data)


def boot(game="smb3"):
    """マップ画面（ワールド1の開始位置）まで進めた Nes を返す"""
    nes = Nes3(game=game)
    st = os.path.join(CACHE, "map0.st")
    if os.path.exists(st):
        nes.load_state(pickle.load(open(st, "rb"))); nes.run(1)
    else:
        nes.run(200); nes.press("start", 5, 60); nes.press("start", 5, 360); nes.press("a", 5, 420)
        pickle.dump(nes.save_state(), open(st, "wb"))
    return nes


def wpoke(nes, addr, v):
    """$6000〜$7FFF へ書く（解析用）"""
    for st, (ptr, n) in nes.pages.items():
        if st <= addr < st + n: C.cast(ptr, C.POINTER(C.c_uint8))[addr - st] = v


def wram(nes):
    """$6000〜$7FFF の写し（添字は 番地-0x6000）"""
    a = np.zeros(0x2000, np.uint8)
    for st, (ptr, n) in nes.pages.items(): a[st - 0x6000:st - 0x6000 + n] = np.frombuffer(C.string_at(ptr, n), np.uint8)
    return a


def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))
def load(nes, name): nes.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); nes.run(1)


def sheet(frames, path, cols=6):
    rows = (len(frames) + cols - 1) // cols
    s = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r * 240:(r + 1) * 240, c * 256:(c + 1) * 256] = f
    Image.fromarray(s).save(path); return path


def px(nes):
    r = nes.ram; return int(r[0x75]) * 256 + int(r[0x90])


def fly_to(nes, x_to, set_suit=True):
    """解析用の近道：しっぽ＋P羽根の状態にして，コースの上空を右へ飛ぶ（$0578・$056E を書く）"""
    if set_suit: nes.poke(0x578, 4); nes.run(10)
    nes.poke(0x56E, 0xFF)
    t = 0
    while px(nes) < x_to and t < 6000:
        nes.hold("right", "b", "a") if t % 10 < 5 else nes.hold("right", "b")
        nes.run(1); t += 1
    nes.pad = 0
    return t
