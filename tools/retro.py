"""スーパーファミコン（sfc）とゲームボーイ／カラー（gb）を tools/nesrun.py の Nes と同じ使い心地で動かす部品．
    from nesrun import Nes
    nes = Nes(game="smw")                       # game.json の "system" が "sfc" か "gb" なら，自動でこちらのクラスになる
    nes = Nes(rom="roms/gb/….gb")               # ROM を直接指すときは拡張子で決める
使い方は Nes と同じ（run，press，hold，frame，screenshot，save_state，load_state）．違う所：
  ・ボタンは sfc で x・y・l・r も使える
  ・番地は 32 ビット．上の1バイトが場所の種類（docs/ADD_GAME.md の表）
        CPU … $00xxxxxx（sfc：$7E0000〜 本体 RAM ／ gb：$C000〜 本体 RAM，$FF80〜 HRAM）
        VRAM … $01xxxxxx　色 … $02xxxxxx　人物の表 … $03xxxxxx　電池 RAM などカートリッジの RAM … $04xxxxxx
        sfc だけ：SA-1 の I-RAM … $05xxxxxx，画面の設定 … $06xxxxxx，音の RAM … $07xxxxxx ／ gb だけ：本体 RAM を頭から … $05xxxxxx
  ・peek(番地, 長さ) で読み，poke(番地, 値) か wpoke(番地, 値) で書く（本体 RAM とカートリッジの RAM だけ書ける．ほかは False）
  ・ram … 本体 RAM 全部の写し（sfc 128KB＝$7E0000 から／gb 8KB＝$C000 から．カラーは 32KB）　sram … カートリッジの RAM
  ・絵づくり用：vram，cgram，oam，palette()，tiles()，bg()．端末の中でも動くよう，numpy と Pillow 以外は使わない"""
import ctypes as C
import json, os, zlib
import numpy as np
from nesrun import Nes, Variable, ROOT, AUDIOB_CB

SPACE = {"vram": 1 << 24, "pal": 2 << 24, "oam": 3 << 24, "cart": 4 << 24, "x": 5 << 24, "reg": 6 << 24, "apu": 7 << 24}
EXT = {".sfc": "sfc", ".smc": "sfc", ".gb": "gb", ".gbc": "gb"}


def body(rom, system):
    """コピー機の見出し（512 バイト）を除いた中身．照合値（CRC32）もこれで計算する"""
    return rom[512:] if system == "sfc" and len(rom) % 1024 == 512 else rom


def straight(b):
    """昔の写しに多い「上半分を先に並べた」HiROM の並びを直す（core/sfc.patch の Deinterleave と同じ判定）．直す必要がなければそのまま"""
    h = b[0x7FC0:0x8000]; n = len(b)
    if n < 0x20000 or n & 0xFFFF or (h[0x15] & 0xEF) != 0x21 or (int.from_bytes(h[0x1C:0x1E], "little") ^ int.from_bytes(h[0x1E:0x20], "little")) != 0xFFFF or h.startswith(b"TREASURE HUNTER G"): return b
    return b"".join(b[n // 2 + k:n // 2 + k + 0x8000] + b[k:k + 0x8000] for k in range(0, n // 2, 0x8000))


def rom_bytes(g):
    rom = body(open(g["rom_path"], "rb").read(), g["system"]); crc = "%08X" % zlib.crc32(rom)
    assert crc == g["crc"].upper(), "想定と違う ROM です（CRC32 %s，想定 %s）" % (crc, g["crc"])
    return straight(rom) if g["system"] == "sfc" else rom


def system_of(game, rom):
    if rom: return EXT.get(os.path.splitext(rom)[1].lower(), "fc")
    return json.load(open(os.path.join(ROOT, "games", game, "game.json"))).get("system", "fc")


def pick(game, rom):
    """動かすクラス．ファミコンなら None"""
    return {"sfc": Sfc, "gb": Gb}.get(system_of(game, rom))


class Retro(Nes):
    sys = ""; OPTIONS = {}

    def __init__(self, rom=None, core=None, game=None):
        e = os.environ.get("DS_CORE_PATH_" + self.sys.upper()) or ("libcore_%s.so" % self.sys if os.environ.get("DS_CORE_PATH") == "libmesen.so" else None)      # 2つめは端末の中（ondevice.py）
        self.sys = type(self).sys; self._opt = {k.encode(): C.c_char_p(v.encode()) for k, v in self.OPTIONS.items()}
        core = e or os.path.join(ROOT, ".cache", "core", self.sys + "_ds.dylib")
        if e is None and not os.path.exists(core): raise RuntimeError("コアがありません．core/build_%s.sh を実行してください" % self.sys)
        Nes._start(self, rom, core, game)
        L = self.lib; L.retro_ds_peek32.argtypes, L.retro_ds_peek32.restype = [C.c_uint32, C.c_void_p, C.c_uint32], None
        L.retro_ds_poke32.argtypes, L.retro_ds_poke32.restype = [C.c_uint32, C.c_uint8], C.c_bool; self.ext = True
        self.sound = None      # リストを入れておくと，出た音（左右交互の int16）がたまる
        self._audio2 = AUDIOB_CB(self._on_sound); L.retro_set_audio_sample_batch(self._audio2)

    def _on_sound(self, d, n):
        if self.sound is not None: self.sound.append(np.frombuffer(C.string_at(d, n * 4), np.int16).copy())
        return n

    def _on_env(self, cmd, data):
        cmd &= 0xFFFF
        if cmd == 81: C.cast(data, C.POINTER(C.c_uint))[0] = 48000; return True      # 音の細かさ
        if cmd == 15:
            v = C.cast(data, C.POINTER(Variable))[0]; o = self._opt.get(v.key); v.value = o.value if o else None; return o is not None
        return Nes._on_env(self, cmd, data)

    def peek(self, addr, n=1):
        b = C.create_string_buffer(n); self.lib.retro_ds_peek32(addr, b, n); return np.frombuffer(b.raw, np.uint8).copy()
    def poke(self, addr, value): return self.lib.retro_ds_poke32(addr, int(value) & 255)
    wpoke = poke
    def vpeek(self, addr, n=1): return self.peek(SPACE["vram"] | addr, n)
    def vpoke(self, addr, value): return False
    @property
    def sram(self): return self.peek(SPACE["cart"], self._cart()) if self._cart() else np.zeros(0, np.uint8)
    def _cart(self): return self.lib.retro_get_memory_size(0)
    @property
    def vram(self): return self.peek(SPACE["vram"], self.VRAM)
    @property
    def cgram(self): return self.peek(SPACE["pal"], self.PAL)
    @property
    def oam(self): return self.peek(SPACE["oam"], self.OAM)


def rgb555(b):
    """色のバイト列 → (色数, 3) の RGB．0〜255"""
    v = np.frombuffer(bytes(b), "<u2").astype(np.int32); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c << 3 | c >> 2).astype(np.uint8)


def tiles(data, bpp=4):
    """8×8 の絵のバイト列 → (枚数, 8, 8) の色番号．sfc は bpp 2・4・8，gb は 2"""
    n = 8 * bpp; a = np.frombuffer(bytes(data[:len(data) // n * n]), np.uint8).reshape(-1, bpp // 2, 8, 2); out = np.zeros((len(a), 8, 8), np.uint8)
    for p in range(bpp // 2):
        for k in range(2): out |= np.unpackbits(a[:, p, :, k, None], axis=2) << (p * 2 + k)
    return out


class Sfc(Retro):
    sys = "sfc"; VRAM, PAL, OAM = 0x10000, 512, 544
    OPTIONS = {"supafaust_pixel_format": "xrgb8888"}
    @property
    def ram(self): return self.peek(0x7E0000, 0x20000)
    def palette(self): return rgb555(self.cgram)
    def bg_info(self):
        """背景の設定：[{bpp, map（並びの番地）, chr（絵の番地）, w, h（マス）, size（8 か 16）, x, y, on}] と動作の種類"""
        r = self.peek(SPACE["reg"], 0x50); mode = int(r[5]) & 7; bpps = {0: (2, 2, 2, 2), 1: (4, 4, 2), 2: (4, 4), 3: (8, 4), 4: (8, 2), 5: (4, 2), 6: (4,), 7: ()}[mode]; out = []
        for n, b in enumerate(bpps):
            sc = int(r[7 + n]); nb = int(r[11 + n // 2]) >> (4 * (n & 1)) & 15
            out.append({"bpp": b, "map": (sc >> 2 & 63) << 11, "chr": nb << 13, "w": 64 if sc & 1 else 32, "h": 64 if sc & 2 else 32, "size": 16 if r[5] >> (4 + n) & 1 else 8,
                        "x": int(r[0x40 + n * 4]) | int(r[0x41 + n * 4]) << 8, "y": int(r[0x42 + n * 4]) | int(r[0x43 + n * 4]) << 8, "on": bool((r[0x2C] | r[0x2D]) >> n & 1), "pal": n * 32 if mode == 0 else 0})
        return mode, out
    def bg(self, n, prio=None):
        """背景 n（0〜3）の並び全体を1枚の絵にする → (高さ, 幅, 4)．色番号 0 は透明"""
        mode, infos = self.bg_info(); i = infos[n]; v = self.vram; pal = self.palette(); w, h, s = i["w"], i["h"], i["size"] // 8
        t = tiles(np.concatenate([v, v])[i["chr"]:i["chr"] + 1024 * 8 * i["bpp"]].tobytes(), i["bpp"]); out = np.zeros((h * 8 * s, w * 8 * s, 4), np.uint8); m = np.frombuffer(np.concatenate([v, v]).tobytes(), "<u2")
        for y in range(h):
            for x in range(w):
                e = int(m[(i["map"] >> 1) + (x & 31) + (y & 31) * 32 + (1024 if x > 31 else 0) + ((2048 if w == 64 else 1024) if y > 31 else 0)])
                if prio is not None and (e >> 13 & 1) != prio: continue
                for sy in range(s):
                    for sx in range(s):
                        a = t[((e & 1023) + (s - 1 - sx if e & 0x4000 else sx) + 16 * (s - 1 - sy if e & 0x8000 else sy)) & 1023]
                        if e & 0x4000: a = a[:, ::-1]
                        if e & 0x8000: a = a[::-1]
                        p = i["pal"] + ((e >> 10 & 7) << i["bpp"] if i["bpp"] < 8 else 0); q = out[(y * s + sy) * 8:(y * s + sy) * 8 + 8, (x * s + sx) * 8:(x * s + sx) * 8 + 8]
                        q[..., :3] = pal[(p + a.astype(int)) & 255]; q[..., 3] = (a > 0) * 255
        return out


class Gb(Retro):
    sys = "gb"; PAL, OAM = 128, 160
    OPTIONS = {"sameboy_mono_palette": "greyscale", "sameboy_color_correction_mode": "emulate hardware"}
    def __init__(self, rom=None, core=None, game=None):
        Retro.__init__(self, rom, core, game); self.color = bool(self.romdata[0x143] & 0x80); self.VRAM = 0x4000 if self.color else 0x2000
    def _before_init(self): self.lib.retro_ds_random(C.c_bool(False))      # 毎回同じ結果になるように
    @property
    def ram(self): return self.peek(5 << 24, 0x8000 if self.color else 0x2000)
    GREY = np.array([[255] * 3, [170] * 3, [85] * 3, [0] * 3], np.uint8)
    def palette(self):
        """白黒：(3, 4, 3)＝背景・人物0・人物1．カラー：(16, 4, 3)＝背景 8 組・人物 8 組"""
        if self.color: return rgb555(self.cgram).reshape(16, 4, 3)
        return np.stack([self.GREY[[int(b) >> s & 3 for s in (0, 2, 4, 6)]] for b in self.peek(0xFF47, 3)])
    def bg(self, window=False):
        """背景（window=True なら窓）の並び全体 256×256 の絵 → (256, 256, 3)"""
        v = self.vram; pal = self.palette(); lc = int(self.peek(0xFF40)[0]); t = tiles(v[:0x1800].tobytes(), 2); t1 = tiles(v[0x2000:0x3800].tobytes(), 2) if self.color else t
        base = 0x1C00 if lc & (0x40 if window else 8) else 0x1800; out = np.zeros((256, 256, 3), np.uint8)
        for k in range(1024):
            n = int(v[base + k]); at = int(v[0x2000 + base + k]) if self.color else 0; a = (t1 if at & 8 else t)[n if lc & 16 else (n + 256 if n < 128 else n)]
            if at & 0x20: a = a[:, ::-1]
            if at & 0x40: a = a[::-1]
            y, x = divmod(k, 32); out[y * 8:y * 8 + 8, x * 8:x * 8 + 8] = pal[at & 7][a]
        return out
