"""全部の曲を実際の ROM で鳴らして録り，旋律の高さが楽譜どおりか，音割れが無いかを調べる → out/audio/*.wav，out/audio.json"""
import wave, ctypes as C
from nk import *
from nesrun import AUDIOB_CB
sys.path.insert(0, R + "/tools"); import music as M
class G(C.Structure): _fields_ = [("a", C.c_uint * 4), ("asp", C.c_float), ("fps", C.c_double), ("rate", C.c_double)]
n = boot(); buf = []; cb = AUDIOB_CB(lambda d, k: (buf.append(C.string_at(d, k * 4)), k)[1]); n.lib.retro_set_audio_sample_batch(cb); g = G(); n.lib.retro_get_system_av_info(C.byref(g)); rate = g.rate
while not rd(n, "io_cap"): n.run(1)
n.run(60); st = n.save_state(); rom = open(R + "/dist/naraku.nes", "rb").read()[16:]; os.makedirs(R + "/out/audio", exist_ok=True); rep = []
for i, nm in enumerate(M.S):      # 検査のためだけに，曲の先頭を書きかえて鳴らす
    n.load_state(st); o = 4 * 0x2000 + SYM["song_ptr"] - 0xA000 + i * 8
    for k in range(8): n.poke(SYM["mptr"] + k, rom[o + k])
    for k in range(4): n.poke(SYM["mc_cnt"] + k, 1); n.poke(SYM["mc_note"] + k, 0xB0); n.poke(SYM["mc_env"] + k, 0)
    n.poke(SYM["mtempo"], M.S[nm]["t"]); n.poke(SYM["mtick"], 0); buf.clear(); n.run(60 * 24); a = np.frombuffer(b"".join(buf), "<i2").reshape(-1, 2)
    w = wave.open(R + "/out/audio/%02d_%s.wav" % (i + 1, nm.lower()), "wb"); w.setparams((2, 2, int(rate), 0, "NONE", "")); w.writeframes(a.tobytes()); w.close()
    x = a[:, 0].astype(float); code, _ = M.parse(M.S[nm]["ch"][0], None, nm); t = 1; L = 4; hit = tot = 0
    for c in code:
        if 0x60 <= c < 0xA0: L = c - 0x5F; continue
        if 0xA0 <= c < 0xB0: continue
        if c < 0x60 and L >= 4 and t * 256 / M.S[nm]["t"] / 60 < 22:
            t0 = t * 256 / M.S[nm]["t"] / 60 + .09; seg = x[int(t0 * rate):int((t0 + .1) * rate)]
            if len(seg) > 500: f = 440 * 2 ** ((c + M.LOW - 69) / 12); sp = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 16)); fr = np.fft.rfftfreq(1 << 16, 1 / rate); near = sp[(fr > f * .972) & (fr < f * 1.03)].max(); tot += 1; hit += near > .1 * sp[fr > 90].max()
        t += L
    rep.append(dict(曲=nm, 高さの一致="%d/%d" % (hit, tot), 最大=int(np.abs(a.astype(int)).max()), 割れ=int((np.abs(a.astype(int)) > 32700).sum()))); print(rep[-1])
json.dump(rep, open(R + "/out/audio.json", "w"), ensure_ascii=False, indent=1)
