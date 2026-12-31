"""地図の絵を作る（マス 16×16）．tileset＝絵 128 枚（VRAM $8800〜）＋人物側と共通の字など"""
import numpy as np, struct
def pal(b):
    v = np.frombuffer(bytes(b), "<u2").astype(int); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c << 3 | c >> 2).astype(np.uint8).reshape(-1, 4, 3)
def tiles(d):
    d = bytes(d) + bytes(-len(d) % 16); a = np.frombuffer(d, np.uint8).reshape(-1, 8, 2); return (np.unpackbits(a[:, :, 0, None], 2) | np.unpackbits(a[:, :, 1, None], 2) << 1).astype(np.uint8)
def blocks(T, defs, attr, P, n=256, base=0):
    """n 種類のマスの絵 (n,16,16,3)．T は base 番からの絵"""
    out = np.zeros((n, 16, 16, 3), np.uint8)
    for k in range(n):
        for q in range(4):
            t = defs[k * 4 + q]; a = attr[k * 4 + q]; i = (t - base) & 255
            z = T[i] if i < len(T) else np.zeros((8, 8), np.uint8)
            if a & 0x20: z = z[:, ::-1]
            if a & 0x40: z = z[::-1]
            y, x = divmod(q, 2); out[k, y * 8:y * 8 + 8, x * 8:x * 8 + 8] = P[a & 7][z]
    return out
def paint(W, H, g, B):
    a = np.frombuffer(bytes(g), np.uint8).reshape(H, W); return B[a].transpose(0, 2, 1, 3, 4).reshape(H * 16, W * 16, 3)
