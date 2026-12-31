"""調べもの用の道具（gbt.c）を使う口．逆アセンブル dis() と，途中保存の続きを走らせて読み書きを記録する T．
  t = T("dq12gb"); t.load(状態)           # Nes.save_state() の値
  t.watch(w=(0xC000, 0xC0FF)); t.run(10, "a"); t.log()
番地は バンク<<16|番地（$0000〜$3FFF，$C000〜$CFFF はそのまま）"""
import ctypes as C, os, sys, struct, subprocess
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(os.path.dirname(os.path.dirname(H))); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
SO = os.path.join(R, ".cache", "gbt.dylib")
def lib():
    if not os.path.exists(SO) or os.path.getmtime(SO) < os.path.getmtime(H + "/gbt.c"): subprocess.check_call(["cc", "-O2", "-w", "-shared", "-o", SO, H + "/gbt.c"])
    L = C.CDLL(SO); L.t_mem.restype = C.POINTER(C.c_uint8); L.t_rd.restype = C.c_uint8
    for f in ("t_logn", "t_histn"): getattr(L, f).restype = C.c_uint32
    return L
R8 = ["b", "c", "d", "e", "h", "l", "[hl]", "a"]; RP = ["bc", "de", "hl", "sp"]; RQ = ["bc", "de", "hl", "af"]; CC = ["nz", "z", "nc", "c"]; AL = ["add", "adc", "sub", "sbc", "and", "xor", "or", "cp"]
def one(rd, pc):
    """1命令 → (文, 長さ)"""
    o = rd(pc); x, y, z = o >> 6, o >> 3 & 7, o & 7; n = rd(pc + 1); w = n | rd(pc + 2) << 8; rel = pc + 2 + (n - 256 if n > 127 else n)
    if o == 0x76: return "halt", 1
    if x == 1: return "ld %s,%s" % (R8[y], R8[z]), 1
    if x == 2: return "%s %s" % (AL[y], R8[z]), 1
    if x == 0:
        if z == 0: return ("nop", 1) if y == 0 else ("ld [$%04X],sp" % w, 3) if y == 1 else ("stop", 2) if y == 2 else ("jr $%04X" % rel, 2) if y == 3 else ("jr %s,$%04X" % (CC[y - 4], rel), 2)
        if z == 1: return ("add hl,%s" % RP[y >> 1], 1) if y & 1 else ("ld %s,$%04X" % (RP[y >> 1], w), 3)
        if z == 2: a = ["bc", "de", "hl+", "hl-"][y >> 1]; return ("ld a,[%s]" % a if y & 1 else "ld [%s],a" % a), 1
        if z == 3: return ("dec " if y & 1 else "inc ") + RP[y >> 1], 1
        if z == 4: return "inc " + R8[y], 1
        if z == 5: return "dec " + R8[y], 1
        if z == 6: return "ld %s,$%02X" % (R8[y], n), 2
        return ["rlca", "rrca", "rla", "rra", "daa", "cpl", "scf", "ccf"][y], 1
    if z == 0: return ("ret " + CC[y], 1) if y < 4 else [("ldh [$FF%02X],a" % n, 2), ("add sp,%d" % (n - 256 if n > 127 else n), 2), ("ldh a,[$FF%02X]" % n, 2), ("ld hl,sp+%d" % (n - 256 if n > 127 else n), 2)][y - 4]
    if z == 1: return ("pop " + RQ[y >> 1], 1) if not y & 1 else (["ret", "reti", "jp hl", "ld sp,hl"][y >> 1], 1)
    if z == 2: return ("jp %s,$%04X" % (CC[y], w), 3) if y < 4 else [("ldh [c],a", 1), ("ld [$%04X],a" % w, 3), ("ldh a,[c]", 1), ("ld a,[$%04X]" % w, 3)][y - 4]
    if z == 3:
        if y == 0: return "jp $%04X" % w, 3
        if y == 1: b, r = n >> 3 & 7, R8[n & 7]; return ([["rlc", "rrc", "rl", "rr", "sla", "sra", "swap", "srl"][b] + " " + r, "bit %d,%s" % (b, r), "res %d,%s" % (b, r), "set %d,%s" % (b, r)][n >> 6]), 2
        return {6: ("di", 1), 7: ("ei", 1)}.get(y, ("db $%02X" % o, 1))
    if z == 4: return ("call %s,$%04X" % (CC[y], w), 3) if y < 4 else ("db $%02X" % o, 1)
    if z == 5: return ("push " + RQ[y >> 1], 1) if not y & 1 else ("call $%04X" % w, 3) if y == 1 else ("db $%02X" % o, 1)
    if z == 6: return "%s $%02X" % (AL[y], n), 2
    return "rst $%02X" % (y * 8), 1
def dis(rom, at, n=40):
    """at＝バンク<<16|番地"""
    b, pc = at >> 16, at & 0xFFFF; rd = lambda a: rom[(a if a < 0x4000 else b * 0x4000 + a - 0x4000) % len(rom)]; out = []
    for _ in range(n):
        s, k = one(rd, pc); out.append("%02X:%04X %-9s %s" % (b if pc >= 0x4000 else 0, pc, " ".join("%02X" % rd(pc + i) for i in range(k)), s)); pc += k
    return "\n".join(out)
KEY = {"right": 1, "left": 2, "up": 4, "down": 8, "a": 16, "b": 32, "select": 64, "start": 128}
class T:
    def __init__(s, gid=None, rom=None):
        if rom is None: rom = gamelib.rom_bytes(gamelib.game(gid))
        s.rom = rom; s.L = lib(); s.xs = {0: 0, 1: 0x800, 2: 0x2000, 3: 0x8000, 4: 0x20000, 5: 0x10000}[rom[0x149]]; s.L.t_init(rom, len(rom), s.xs)
        mk = lambda k, n: np.ctypeslib.as_array(s.L.t_mem(k), (n,)); s.wram, s.vram, s.xram, s.oam, s.hi, s.pal, s.map = mk(0, 0x8000), mk(1, 0x4000), mk(2, 0x20000), mk(3, 256), mk(4, 256), mk(5, 128), mk(6, len(rom)); s.live = mk(8, len(rom))
    def load(s, st):
        b = max((x for x in st if isinstance(x, (bytes, bytearray))), key=len) if isinstance(st, (list, tuple)) else bytes(st); i = b.rfind(b"BESS"); assert i > 0; p = struct.unpack("<I", b[i - 4:i])[0]; regs = None; wr = []
        while True:
            k = b[p:p + 4]; n = struct.unpack("<I", b[p + 4:p + 8])[0]; d = b[p + 8:p + 8 + n]; p += 8 + n
            if k == b"CORE":
                pc, af, bc, de, hl, sp = struct.unpack("<6H", d[8:20]); ime, ie, ex = d[20], d[21], d[22]; s.hi[:128] = np.frombuffer(d[24:152], np.uint8); q = struct.unpack("<14I", d[152:208])
                for (sz, of), m in zip([(q[j], q[j + 1]) for j in range(0, 14, 2)], [s.wram, s.vram, s.xram, s.oam, s.hi[128:], s.pal[:64], s.pal[64:]]): sz = min(sz, len(m)); m[:sz] = np.frombuffer(b[of:of + sz], np.uint8)
                s.hi[255] = ie; regs = [pc, af, bc, de, hl, sp, ime, ex == 1]
            elif k == b"MBC ": wr = [struct.unpack("<HB", d[j:j + 3]) for j in range(0, len(d), 3)]
            elif k == b"END ": break
        s.L.t_regs((C.c_uint16 * 10)(*regs, 1, 0))
        for a, v in wr: s.L.t_wr(a, v)
    def regs(s): r = (C.c_uint16 * 10)(); s.L.t_get(r); return dict(zip("pc af bc de hl sp ime halt rb xb".split(), r))
    def set(s, **k): r = s.regs(); r.update(k); s.L.t_regs((C.c_uint16 * 10)(*r.values()))
    def watch(s, w=None, r=None): w = w or (1, 0); r = r or (1, 0); s.L.t_watch(w[0], w[1], r[0], r[1])
    def run(s, n, *keys): s.L.t_pad(sum(KEY[k] for k in keys)); h = s.L.t_frames(n); s.L.t_pad(0); return h
    def steps(s, n): return s.L.t_steps(n)
    def bp(s, a=0xFFFFFFFF): s.L.t_bp(C.c_uint32(a))
    def log(s): n = s.L.t_logn(); a = np.ctypeslib.as_array(C.cast(s.L.t_mem(7), C.POINTER(C.c_uint8)), (n * 12,)).copy() if n else np.zeros(0, np.uint8); return a.view(np.dtype([("pc", "<u4"), ("a", "<u4"), ("v", "u1"), ("w", "u1"), ("sp", "<u2")]))
    def hist(s, n): s.hn = n; s.L.t_hist(n)
    def trail(s, k=64): n = s.L.t_histn(); a = np.ctypeslib.as_array(C.cast(s.L.t_mem(9), C.POINTER(C.c_uint32)), (s.hn,)); return np.roll(a, -(n % s.hn))[-k:].copy()
    def call(s, at, max=20000000, irq=0, **r): 
        if r: s.set(**r)
        return s.L.t_call(at, max, irq)
    def rd(s, a, n=1): return bytes(s.L.t_rd(a + i) for i in range(n))
    def wr(s, a, v): s.L.t_wr(a, v)
    def stack(s, k=12): sp = s.regs()["sp"]; return ["%04X" % (s.rd(sp + i * 2)[0] | s.rd(sp + i * 2 + 1)[0] << 8) for i in range(k)]
    def dis(s, at, n=40): print(dis(s.rom, at, n))
if __name__ == "__main__":
    a = sys.argv; print(dis(gamelib.rom_bytes(gamelib.game(a[1])), int(a[2], 16), int(a[3]) if len(a) > 3 else 40))
