"""ゲームごとの設定（games/<id>/game.json）と ROM・素材づくりの共通部品．"""
import glob, json, os, zlib
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def games():
    return sorted(os.path.basename(os.path.dirname(p)) for p in glob.glob(os.path.join(ROOT, "games", "*", "game.json")))


def game(gid):
    d = os.path.join(ROOT, "games", gid)
    g = json.load(open(os.path.join(d, "game.json")))
    g["dir"] = d
    g["rom_path"] = os.path.join(ROOT, "roms", g["rom"])
    g["cache"] = os.path.join(ROOT, ".cache", gid)
    os.makedirs(g["cache"], exist_ok=True)
    g["theme_dist"] = os.path.join(ROOT, "dist", "themes", "%s_%s" % (g["profileId"], g["themeId"]))
    return g


def rom_bytes(g):
    # [multi]
    if g.get("system", "fc") != "fc":
        import retro; return retro.rom_bytes(g)
    # [/multi]
    rom = open(g["rom_path"], "rb").read()
    crc = "%08X" % zlib.crc32(rom[16:])
    assert crc == g["crc"].upper(), "想定と違う ROM です（CRC32 %s，想定 %s）" % (crc, g["crc"])
    return rom


def prg(rom):
    return rom[16:16 + rom[4] * 0x4000]


def chr_tiles(rom, data=None):
    """CHR-ROM（または渡したバイト列）を (枚数,8,8) の 0〜3 の配列にする"""
    if data is None:
        data = rom[16 + rom[4] * 0x4000:]
    a = np.frombuffer(bytes(data[:len(data) // 16 * 16]), np.uint8).reshape(-1, 16)
    lo = np.unpackbits(a[:, :8, None], axis=2)
    hi = np.unpackbits(a[:, 8:, None], axis=2)
    return (lo | (hi << 1)).astype(np.uint8)


def font_png(tiles, path, cols=16, plane=None):
    """8x8 の絵（0 以外を白，plane 指定時はその値だけを白）を cols 列に並べた透過 PNG を作る"""
    rows = (len(tiles) + cols - 1) // cols
    a = np.zeros((rows * 8, cols * 8, 4), np.uint8)
    for n, t in enumerate(tiles):
        r, c = divmod(n, cols)
        m = (t == plane) if plane is not None else (t > 0)
        a[r * 8:r * 8 + 8, c * 8:c * 8 + 8][m] = 255
    Image.fromarray(a).save(path, optimize=True)


def points(g, ext=False):
    """profile.json の dataPoints を [(id, 番地, 大きさ, 型)] で返す．ext=True なら extPoints（$0800 以上や PPU．番地 0x1xxxx が PPU 側）も足す"""
    prof = json.load(open(os.path.join(g["dir"], "profile.json")))
    ps = prof["dataPoints"] + (prof.get("extPoints", []) if ext else [])
    return [(p["id"], int(p["addresses"]["default"], 16), p["size"], p["type"]) for p in ps]


def decode(pts, read):
    """read(番地, 長さ)->bytes を使って値の辞書を作る（bytes 型は整数の配列）"""
    out = {}
    for pid, addr, size, typ in pts:
        b = bytes(read(addr, size))
        if typ == "bytes":
            out[pid] = list(b)
        else:
            out[pid] = int.from_bytes(b, "big" if typ.endswith("_be") else "little")
    return out


def read_all(nes, pts):
    """改造版コアの Nes から，本体 RAM・カートリッジ RAM・PPU をまたいで値の辞書を作る（下画面に渡すのと同じ形）"""
    # [multi]
    if getattr(nes, "sys", "fc") != "fc":
        v = decode(pts, lambda a, n: nes.peek(a, n).tobytes()); v["_ext"] = 1; return v
    # [/multi]
    v = decode(pts, lambda a, n: (nes.vpeek(a & 0x3FFF, n) if a & 0x10000 else nes.peek(a, n)).tobytes())
    v["_ext"] = 1
    return v


def write_all(nes, writes):
    """下画面が出した書き込み [[番地, 値], …] をまとめてゲームに入れる"""
    # [multi]
    if getattr(nes, "sys", "fc") != "fc":
        for a, x in writes: nes.poke(a, x)
        return
    # [/multi]
    for a, x in writes:
        if a & 0x10000: nes.vpoke(a & 0x3FFF, x)
        else: nes.wpoke(a, x)
