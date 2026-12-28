"""曲の録音と検査：実際の ROM の音を録り，旋律の高さが楽譜どおりか，音割れが無いかを調べる"""
import sys, wave, ctypes as C
import numpy.ma          # tools/dis.py と名前がぶつかる前に読む
from drive import *
from nesrun import AUDIOB_CB
sys.path.insert(0, R + "/tools"); sys.argv = ["x"]; import music as M
class G(C.Structure): _fields_ = [("a", C.c_uint * 4), ("asp", C.c_float), ("fps", C.c_double), ("rate", C.c_double)]
n = Nes(rom=R + "/dist/kazemachi.nes"); n.run(150); st = n.save_state(); buf = []; cb = AUDIOB_CB(lambda d, k: (buf.append(C.string_at(d, k * 4)), k)[1]); n.lib.retro_set_audio_sample_batch(cb); g = G(); n.lib.retro_get_system_av_info(C.byref(g)); rate = g.rate
import json, os
os.makedirs(R + "/out/audio", exist_ok=True); rep = []
names = list(M.SONGS); ptr = [l for l in open(R + "/build/labels.txt")]
for i, nm in enumerate(names):
    # 曲番号を順に鳴らす：題名の画面で songid を書きかえ，曲の先頭へ（検査のためだけの操作）
    n.load_state(st); bank = R + "/dist/kazemachi.nes"; rom = open(bank, "rb").read()[16:]; o = 3 * 0x2000 + SYM["song_ptr"] - 0xA000 + i * 8
    for k in range(8): n.poke(SYM["mptr"] + k, rom[o + k])
    for k in range(4): n.poke(SYM["mc_cnt"] + k, 1); n.poke(SYM["mc_note"] + k, 0x5D); n.poke(SYM["mc_env"] + k, 0)
    n.poke(SYM["mtempo"], M.SONGS[nm]["tempo"]); n.poke(SYM["mtick"], 0); n.poke(SYM["lvl"], 3); buf.clear(); n.run(60 * 20); a = np.frombuffer(b"".join(buf), "<i2").reshape(-1, 2)
    w = wave.open(R + "/out/audio/%02d_%s.wav" % (i + 1, nm), "wb"); w.setparams((2, 2, int(rate), 0, "NONE", "")); w.writeframes(a.tobytes()); w.close()
    # 旋律の高さ：同じ曲を，旋律と低音だけ（lvl=0）で録りなおし，音ごとに山の位置を楽譜とくらべる（ずれは 100 分の 1 半音）
    n.load_state(st)
    for k in range(8): n.poke(SYM["mptr"] + k, rom[o + k])
    for k in range(4): n.poke(SYM["mc_cnt"] + k, 1); n.poke(SYM["mc_note"] + k, 0x5D); n.poke(SYM["mc_env"] + k, 0)
    n.poke(SYM["mtempo"], M.SONGS[nm]["tempo"]); n.poke(SYM["mtick"], 0); n.poke(SYM["lvl"], 0); buf.clear(); n.run(60 * 40); solo = np.frombuffer(b"".join(buf), "<i2").reshape(-1, 2)[:, 0].astype(float)
    full = a[:, 0].astype(float); ch = M.SONGS[nm]["ch"][0]; code, _ = M.parse(ch, None, nm); t = 1; L = 4; hit = tot = heard = 0; cents = []; bad = []; ratio = []
    for c in code:
        if 0x60 <= c < 0x80: L = c - 0x5F; continue
        if c >= 0x80: continue
        t0 = t * 256 / M.SONGS[nm]["tempo"] / 60 + .02
        if c < 0x5D and L >= 2 and t0 < 38:
            f = M.note(c + M.LOW); D = min(.12, L * 256 / M.SONGS[nm]["tempo"] / 60 - .02)
            def spec(x): seg = x[int(t0 * rate):int((t0 + D) * rate)]; return np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 17))
            sp = spec(solo); fr = np.fft.rfftfreq(1 << 17, 1 / rate); w = (fr > f * .944) & (fr < f * 1.059); p = fr[w][sp[w].argmax()]; e = 1200 * np.log2(p / f); tot += 1; ok = abs(e) < 35 and sp[w].max() > .04 * sp[fr > 90].max(); hit += ok; cents.append(abs(e)); bad += [] if ok else [(c + M.LOW, round(e))]
            if t0 < 19: fs = spec(full); ratio.append(fs[w].max() / fs[fr > 90].max())
        t += L
    used = {c for z in M.SONGS[nm]["ch"][:3] for part in (z if isinstance(z, tuple) else (z,)) for c in M.parse(part, None, nm)[0] if c < 0x5D}
    pr = lambda c, tri: 1789773 / ((32 if tri else 16) * (M.per(c) + 1))
    terr = max(abs(1200 * np.log2(pr(c, 0) / M.note(c + M.LOW))) for c in used)
    rep.append(dict(曲=nm, 高さの一致="%d/%d" % (hit, tot), ずれの中央値=round(float(np.median(cents)), 1), 外れ=bad, 全声の周期表の最大ずれ=round(terr, 1), 合奏での旋律の強さ=round(float(np.median(ratio)), 2), 最大=int(np.abs(a.astype(int)).max()), 割れ=int((np.abs(a.astype(int)) > 32700).sum()))); print(rep[-1], flush=True)
json.dump(rep, open(R + "/out/audio.json", "w"), ensure_ascii=False, indent=1)
