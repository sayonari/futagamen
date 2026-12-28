"""画面なしで動かす道具（tools/nesrun.py ＝ アプリと同じ改造版コア）．触る入力は，下画面と同じ番地へ同じ形で書く"""
import ctypes as C, json, os, sys, wave
import numpy as np                # tools/ には標準の部品と同じ名前のファイルがあるので，道筋を足す前に読む
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; ROOT = os.path.join(R, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes, AUDIOB_CB
SYM = json.load(open(R + "/build/symbols.json")); META = json.load(open(R + "/build/songs.json"))["songs"]; OUT = R + "/out"; os.makedirs(OUT, exist_ok=True)
PLAYABLE = (0, 1, 2, 3, 5)
BTN4 = {1: "left", 2: "left", 3: "right", 4: "right", 5: "b", 6: "a", 7: "a"}


class NB:
    def __init__(s, sound=False):
        s.n = Nes(rom=R + "/dist/nanaboshi.nes"); s.held = 0; s.dir = 0; s.cnt = [0] * 8; s.buf = []; s.rate = 44100
        if sound:
            s.cb = AUDIOB_CB(lambda d, k: (s.buf.append(C.string_at(d, k * 4)), k)[1]); s.n.lib.retro_set_audio_sample_batch(s.cb)
            class G(C.Structure): _fields_ = [("a", C.c_uint * 4), ("asp", C.c_float), ("fps", C.c_double), ("rate", C.c_double)]
            g = G(); s.n.lib.retro_get_system_av_info(C.byref(g)); s.rate = g.rate
    def rd(s, k, i=0): return int(s.n.ram[SYM[k] + i])
    def r16(s, k): m = s.n.ram; return int(m[SYM[k]]) | int(m[SYM[k] + 1]) << 8
    def d3(s, k): return s.rd(k) * 100 + s.rd(k, 1) * 10 + s.rd(k, 2)
    def w(s, k, v, i=0): s.n.poke(SYM[k] + i, v & 255)
    def down(s, lane, d=8):
        s.cnt[lane] += 1
        if lane: s.held |= 1 << lane
        else: s.dir = d; s.w("tk_tdir", d)
        s.w("tk_held", s.held); s.w("tk_dir", s.dir); s.w("tk_cnt", s.cnt[lane], lane)
    def up(s, lane):
        if lane: s.held &= ~(1 << lane)
        else: s.dir = 0
        s.w("tk_held", s.held); s.w("tk_dir", s.dir)
    def order(s, song=0, diff=1, speed=0, mode=1, act=2, adj=3):
        for k, v in dict(tk_song=song, tk_diff=diff, tk_speed=speed, tk_adj=adj, tk_mode=mode).items(): s.w(k, v)
        s.w("tk_act", act)
    def play(s, **k):
        s.n.run(60)
        if s.rd("io_scene") == 0: s.w("tk_act", 1)
        s.n.run(60); s.order(**k); s.n.run(12)
        while s.rd("io_scene") != 2: s.n.run(1)
    def counts(s): return [s.d3(k) for k in ("cnt_shine", "cnt_good", "cnt_ok", "cnt_miss")]
    def wav(s, path):
        w = wave.open(path, "wb"); w.setparams((2, 2, int(round(s.rate)), 0, "NONE", "")); w.writeframes(b"".join(s.buf)); w.close()


def events(song, diff, how):
    """譜面どおりに弾くときの [(フレーム, "d"/"u", 鍵, 向き)]．how: touch / btn4"""
    ev = []
    for x in META[song]["charts"][diff]:
        if x["typ"] not in PLAYABLE: continue
        f, l = x["f"], x["lane"]; d = 4 if x["typ"] == 3 else 8; end = f + (x["len"] + 1 if x["typ"] == 1 else 5)
        ev += [(f, 1, l, d), (end, 0, l, d)]
    return sorted(ev, key=lambda e: (e[0], e[1]))


if __name__ == "__main__":
    n = NB(); fr = []
    n.n.run(120); fr.append(n.n.frame); n.w("tk_act", 1); n.n.run(60); fr.append(n.n.frame); n.order(song=0, mode=0); n.n.run(500); fr.append(n.n.frame); n.order(song=5, mode=2, act=3); n.n.run(60); fr.append(n.n.frame); n.order(song=5, mode=2, diff=2); n.n.run(800); fr.append(n.n.frame); fr.append(n.n.frame)
    Image.fromarray(np.vstack([np.hstack(fr[:3]), np.hstack(fr[3:])])).resize((1536, 960), 0).save(sys.argv[1]); print(n.rd("io_scene"), n.rd("io_lag"), n.r16("song_f"), n.counts(), bytes(n.n.ram[0x100:0x104].tolist()), n.n.ram[0x118:0x132].tolist())
