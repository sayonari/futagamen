"""解析専用：Mesen コアが知らせてくるメモリの対応表から，拡張 RAM（$6000〜$7FFF）を読む．
下画面からは読めない領域（EmuLnk が読めるのは $0000〜$07FF だけ）なので，答え合わせにだけ使う．"""
import ctypes as C, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
import numpy as np
import nesrun


class Desc(C.Structure):
    _fields_ = [("flags", C.c_uint64), ("ptr", C.c_void_p), ("offset", C.c_size_t), ("start", C.c_size_t),
                ("select", C.c_size_t), ("disconnect", C.c_size_t), ("len", C.c_size_t), ("addrspace", C.c_char_p)]


class Map(C.Structure):
    _fields_ = [("descriptors", C.POINTER(Desc)), ("num", C.c_uint)]


class NesW(nesrun.Nes):
    maps = []

    def _on_env(self, cmd, data):
        if cmd & 0xFFFF == 36:  # SET_MEMORY_MAPS
            m = C.cast(data, C.POINTER(Map))[0]
            self.maps = [(m.descriptors[i].start, m.descriptors[i].len, m.descriptors[i].ptr, m.descriptors[i].offset) for i in range(m.num)]
            return True
        return super()._on_env(cmd, data)

    @property
    def wram(self):
        """$6000〜$7FFF（8KB）．対応表に無いページは 0"""
        out = np.zeros(0x2000, np.uint8)
        for start, ln, ptr, off in self.maps:
            if 0x6000 <= start < 0x8000 and ptr:
                out[start - 0x6000:start - 0x6000 + ln] = np.frombuffer(C.string_at(ptr + off, ln), np.uint8)
        return out

    def wpoke(self, addr, value):
        """拡張 RAM へ書く（解析で場面を作るときだけ使う）"""
        for start, ln, ptr, off in self.maps:
            if start <= addr < start + ln and ptr:
                C.cast(ptr + off, C.POINTER(C.c_uint8))[addr - start] = value
