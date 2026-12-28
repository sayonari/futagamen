"""games/ の解析用部品が使う ctypes のうち，コアのメモリに触る分だけの代わり．
コアは別の WebAssembly なので，本物の ctypes の番地では届かない．番地は次の2種類の整数で表す：
  0xF0000000＋CPU の番地 … カートリッジの RAM（memory_map が配る物．読み書きは改造版コアの peek / poke）
  それ以外             … コアの中の番地（lib.retro_get_memory_data が返す物）"""
import numpy as np
import nescore as K
TAG = 0xF0000000


class Structure: _fields_ = []
class _Type:
    def __init__(s, *a): pass
c_uint8 = c_uint16 = c_uint32 = c_uint64 = c_int16 = c_int = c_uint = c_size_t = c_bool = c_void_p = c_char_p = _Type
def POINTER(t): return ("POINTER", t)
def CFUNCTYPE(*a): return lambda f=None: f


class _Obj:
    def __init__(s, **k): s.__dict__.update(k)


class _Bytes:
    """c_uint8 への指し手：p[i] と p[i] = v"""
    def __init__(s, p): s.p = p
    def __getitem__(s, i): return string_at(s.p + i, 1)[0]
    def __setitem__(s, i, v):
        if s.p >= TAG: K.wpoke(s.p - TAG + int(i), int(v))
        else: K.write(s.p + int(i), int(v))


def memory_map():
    """本体 RAM と，カートリッジの RAM がある所（256 バイトごと）．読んだ値をそのまま書いて，書ける所だけを RAM とみなす"""
    b = np.empty(1, np.uint8); at = b.__array_interface__["data"][0]; ds = []
    for a in range(0x6000, 0x8000, 0x100):
        K.peek(a, 1, at)
        if K.wpoke(a, int(b[0])): ds.append(_Obj(start=a, ptr=TAG + a, len=0x100))
    return _Obj(descriptors=ds, num=len(ds))


def cast(p, t): return _Bytes(p) if isinstance(p, int) else [p]


def string_at(p, n):
    a = np.empty(n, np.uint8); at = a.__array_interface__["data"][0]
    if p >= TAG: K.peek(p - TAG, n, at)
    else: K.read(p, n, at)
    return a.tobytes()
