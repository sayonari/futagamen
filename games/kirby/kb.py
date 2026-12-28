"""カービィ解析用の共通部品．$6000〜 は解析のときだけ読む（実機の下画面からは読めない）．"""
import ctypes as C, os, pickle, sys
import numpy as np
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes
GID = "kirby"
CACHE = os.path.join(ROOT, ".cache", GID); SH = os.path.join(CACHE, "shots"); os.makedirs(SH, exist_ok=True)


class MemDesc(C.Structure):
    _fields_ = [("flags", C.c_uint64), ("ptr", C.c_void_p), ("offset", C.c_size_t), ("start", C.c_size_t), ("select", C.c_size_t),
                ("disconnect", C.c_size_t), ("len", C.c_size_t), ("addrspace", C.c_char_p)]


class MemMap(C.Structure):
    _fields_ = [("descriptors", C.POINTER(MemDesc)), ("num", C.c_uint)]


class NesX(Nes):
    """コアが知らせてくるメモリ配置を覚えて，$6000〜 も読めるようにした Nes（解析専用）"""
    pages = None

    def _on_env(self, cmd, data):
        if cmd & 0xFFFF == 36:
            mm = C.cast(data, C.POINTER(MemMap))[0]
            for i in range(mm.num):
                d = mm.descriptors[i]
                if 0x6000 <= d.start < 0x8000: self.pages = self.pages or {}; self.pages[d.start] = (d.ptr, d.len)
            return True
        return Nes._on_env(self, cmd, data)


_NES = None


def nes_at(name=None):
    global _NES
    if _NES is None: _NES = NesX(game=GID)
    nes = _NES; nes.pad = 0
    if name: load(nes, name)
    return nes


def wram(nes):
    a = np.zeros(0x2000, np.uint8)
    for st, (ptr, n) in (nes.pages or {}).items(): a[st - 0x6000:st - 0x6000 + n] = np.frombuffer(C.string_at(ptr, n), np.uint8)
    return a


def wpoke(nes, addr, v):
    for st, (ptr, n) in nes.pages.items():
        if st <= addr < st + n: C.cast(ptr, C.POINTER(C.c_uint8))[addr - st] = v


def save(nes, name): pickle.dump(nes.save_state(), open(os.path.join(CACHE, name + ".st"), "wb"))
def load(nes, name): nes.load_state(pickle.load(open(os.path.join(CACHE, name + ".st"), "rb"))); nes.run(1)


def sheet(frames, path, cols=6):
    rows = (len(frames) + cols - 1) // cols; h = max(f.shape[0] for f in frames)
    s = np.zeros((rows * h, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); s[r * h:r * h + f.shape[0], c * 256:(c + 1) * 256] = f
    p = os.path.join(SH, path) if not os.path.isabs(path) else path
    Image.fromarray(s).save(p); return p


def diff(a, b, lo=0, hi=0x800):
    return ["%03X:%02X>%02X" % (i, a[i], b[i]) for i in range(lo, hi) if a[i] != b[i]]


def room(nes):
    r = nes.ram; return (int(r[0x55E]), int(r[0x55D]))


def fly_right(nes, maxf=3600):
    """浮かんで右へ進み，画面が流れなくなったら止まる（解析用の近道）"""
    last = None; still = 0
    for i in range(maxf):
        nes.hold("right", "up") if (i % 20) < 12 else nes.hold("right"); nes.run(1)
        if i % 30 == 29:
            band = nes.frame[60:170:4, ::4].astype(int)     # 背景だけを粗く比べる
            if last is not None and np.abs(band - last).mean() < 2: still += 1
            else: still = 0
            last = band
            if still >= 4: break
    nes.pad = 0


def enter_door(nes, offsets=(0, -6, -12, -18, -24, -30, -36, -42, -48, 6, 12)):
    """息を吐いて着地し，扉に入れる位置を探して入る．入れたら True"""
    nes.press("b", 5, 150); S = nes.save_state(); r0 = room(nes)
    for n in offsets:
        nes.load_state(S); nes.run(1)
        if n: nes.hold("left" if n < 0 else "right"); nes.run(abs(n)); nes.pad = 0; nes.run(20)
        nes.press("up", 4, 280)
        if room(nes) != r0: return True
    nes.load_state(S); nes.run(1); return False
