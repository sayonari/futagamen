"""6 つのステージの部屋（全部で 64）の絵を，ゲームに 1 画面ずつ作らせて集める → .cache/waiwai/rooms/（ROM 由来の絵なので git には入れない）． python3 games/waiwai/capture_rooms.py
部屋の番号 $0031・画面の番号 $0032 を書いて，場面 $0030 を「部屋を作る」1 に戻すと，ゲームが地形と色を作る．その地形の表（VRAM）・絵（CHR）・色から背景だけを描く（人物は入らない）"""
from ww import *
import gamelib
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = np.array([[int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)] for i in range(64)], np.uint8)
ROOMS = (14, 10, 8, 12, 10, 10); OUT = os.path.join(CACHE, "rooms"); os.makedirs(OUT, exist_ok=True)


def enter(nes, s, r, p):
    load(nes, "st%d" % (s + 1))
    for i in range(8): nes.poke(0x7D0 + i, 14)
    for a, v in ((0x31, r), (0x32, p), (0x37, 0), (0x30, 1)): nes.poke(a, v)
    for k in range(200):
        nes.run(1)
        if nes.ram[0x30] == 0x0A: break
    nes.run(4); assert nes.ram[0x31] == r and nes.ram[0x32] == p, (s, r, p)


def screen(nes, p):
    """地形の表から 1 画面ぶんの背景（256×192）を描く"""
    b = np.unpackbits(np.frombuffer(bytes(nes.vpeek(0x1000, 0x1000)), np.uint8).reshape(256, 2, 8, 1), axis=3); T = b[:, 0] + b[:, 1] * 2
    C = [int(v) & 63 for v in nes.vpeek(0x3F00, 16)]; A = np.frombuffer(bytes(nes.vpeek(0x2000 + 0x400 * (p & 1), 0x400)), np.uint8); im = np.zeros((192, 256, 3), np.uint8)
    for y in range(4, 28):
        for x in range(32):
            a = A[0x3C0 + y // 4 * 8 + x // 4] >> (y % 4 // 2 * 4 + x % 4 // 2 * 2) & 3; im[y * 8 - 32:y * 8 - 24, x * 8:x * 8 + 8] = RGB[np.array([C[0]] + C[a * 4 + 1:a * 4 + 4])[T[A[y * 32 + x]]]]
    return im


if __name__ == "__main__":
    nes = nes_at("st1"); prg = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID))); F = lambda a: prg[a - 0xC000 + 0x1C000]
    for s, k in enumerate(ROOMS):
        for r in range(k):
            last = F((F(0xEC80 + 2 * s) | F(0xEC81 + 2 * s) << 8) + r); L = []
            for p in range(last + 1): enter(nes, s, r, p); L.append(screen(nes, p))
            Image.fromarray(np.concatenate(L, 1)).quantize(16, dither=Image.Dither.NONE).save(os.path.join(OUT, "%d_%d.png" % (s, r)), optimize=True)
    print("コマ", nes.frames)
