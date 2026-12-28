"""NES の色（2C02 の近似値）と，番号の絵を PNG にする道具"""
import numpy as np
from PIL import Image
_H="""666666 002A88 1412A7 3B00A4 5C007E 6E0040 6C0600 561D00 333500 0B4800 005200 004F08 00404D 000000 000000 000000
ADADAD 155FD9 4240FF 7527FE A01ACC B71E7B B53120 994E00 6B6D00 388700 0C9300 008F32 007C8D 000000 000000 000000
FFFEFF 64B0FF 9290FF C676FF F36AFF FE6ECC FE8170 EA9E22 BCBE00 88D800 5CE430 45E082 48CDDE 4F4F4F 000000 000000
FFFEFF C0DFFF D3D2FF E8C8FF FBC2FF FEC4EA FECCC5 F7D8A5 E4E594 CFEF96 BDF4AB B3F3CC B5EBF2 B8B8B8 000000 000000""".split()
RGB=np.array([[int(h[i:i+2],16) for i in (0,2,4)] for h in _H],np.uint8)
def png(idx,path,scale=1):
    im=Image.fromarray(RGB[idx]);im=im.resize((im.width*scale,im.height*scale),0);im.save(path);return path
def enc(t):
    """8x8 の 0-3 → 16 バイト"""
    t=np.asarray(t,np.uint8);assert t.shape==(8,8),t.shape
    return np.packbits(t&1,axis=1).tobytes()+np.packbits(t>>1,axis=1).tobytes()
def tiles(a):
    a=np.asarray(a,np.uint8);h,w=a.shape
    return [a[y:y+8,x:x+8] for y in range(0,h,8) for x in range(0,w,8)]
