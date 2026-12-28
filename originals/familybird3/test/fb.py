"""画面なしで動かす道具（tools/nesrun.py ＝ アプリと同じ改造版コア）と，自動操縦"""
import ctypes as C, json, os, sys, wave
import numpy as np                # tools/ には標準の部品と同じ名前のファイルがあるので，道筋を足す前に読む
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True; ROOT = os.path.join(R, "..", ".."); sys.path.insert(0, os.path.join(ROOT, "tools"))
from nesrun import Nes, AUDIOB_CB
SYM = {l.split()[2][1:]: int(l.split()[1], 16) for l in open(R + "/build/labels.txt") if l.startswith("al ")}
SYM.update({l.split("=")[0].strip(): int(l.split("$")[1][:4], 16) for l in open(R + "/src/defs.inc", encoding="utf-8") if "= $01" in l})
OUT = R + "/out"; os.makedirs(OUT, exist_ok=True); TITLE, STORY, PLAY, NEXT, OVER, STAFF = range(6)


class FB:
    def __init__(s, sound=False):
        s.n = Nes(rom=R + "/dist/familybird3.nes"); s.buf = []; s.rate = 44100; s.t = 0; s.touch = False; s.fr = -1
        if sound:
            s.cb = AUDIOB_CB(lambda d, k: (s.buf.append(C.string_at(d, k * 4)), k)[1]); s.n.lib.retro_set_audio_sample_batch(s.cb)
            class G(C.Structure): _fields_ = [("a", C.c_uint * 4), ("asp", C.c_float), ("fps", C.c_double), ("rate", C.c_double)]
            g = G(); s.n.lib.retro_get_system_av_info(C.byref(g)); s.rate = g.rate
    def rd(s, k, i=0):
        if s.fr != s.n.frames: s.fr = s.n.frames; s.m = s.n.ram      # 1コマに1回だけ写しを取る
        return int(s.m[SYM[k] + i])
    def w(s, k, v, i=0): s.n.poke(SYM[k] + i, v & 255); s.fr = -1
    def bump(s, k): s.w(k, s.rd(k) + 1)
    def cam(s): return s.rd("cam_lo") | s.rd("cam_hi") << 8
    def goto(s, stage, easy=0):
        """題名の画面から n 面（1-5）へ（下画面の地図と同じ頼み方）"""
        while s.rd("game_state") != TITLE or s.rd("state_new"): s.n.run(1)
        s.n.run(60); s.w("tk_easy", 1 + easy); s.n.run(4); s.w("tk_go", stage)
        while s.rd("game_state") != PLAY: s.step(menu=True)
        while s.rd("play_mode") != 1: s.n.run(1)
    def step(s, menu=True, human=0):
        """1コマ進める．すき間の中心を追って羽ばたく"""
        s.t += 1; st = s.rd("game_state"); a = b = start = False
        if st == OVER: a = s.t % 40 == 20
        elif st != PLAY: start = menu and s.t % 40 == 20
        elif s.rd("play_mode") == 1:
            c0 = s.cam() + 72; py = s.rd("py"); mt, mb = s.rd("main_top"), s.rd("main_bot"); gate = []
            for d in range(-4, 116, 8):                       # いま通っている関門，無ければ次の関門
                c = (c0 + d >> 3) & 63; tb = s.rd("ring_top", c), s.rd("ring_bot", c)
                if tb != (mt, mb): gate.append(tb)
                elif gate: break
                if len(gate) > 3: break
            t, b_ = (max(x for x, _ in gate), min(x for _, x in gate)) if gate else (mt, mb); tgt = (t + b_) * 4 + 1
            boss = s.rd("boss_on"); vy = s.rd("pvy"); vy -= 256 * (vy > 127)
            if boss == 2:                                    # あるじ：突進の前は離れ，★があれば高さを合わせて撃ち，無ければ★を取りに行く
                by = s.rd("boss_y") - 64; bt = s.rd("boss_t"); st2 = [s.rd("o_y", i) for i in range(12) if s.rd("o_type", i) == 2]
                if s.rd("boss_row") & 1 and 64 <= bt < 180: tgt = 184 if by < 60 else 40
                elif s.rd("gauge") >= 4: tgt = by + 34; b = abs(py - tgt) < 26 and s.t % 8 == 0
                else: tgt = st2[0] if st2 else by + 34
            if boss == 2:                                    # 弾は上か下へよける
                for i in range(12):
                    dx = (s.rd("o_xl", i) - s.rd("cam_lo") & 255) - 72; dy = s.rd("o_y", i) - py
                    if s.rd("o_type", i) == 8 and -8 < dx < 116 and abs(dy) < 28 and not s.rd("p_dash"): tgt = s.rd("o_y", i) + (-36 if dy >= 0 else 36)
            for i in range(12):                              # 敵が目の前に来たらダッシュで体当たり
                if s.rd("o_type", i) in (5, 6, 7, 8) and boss != 2 and s.rd("gauge") >= 4 and not s.rd("p_dash"):
                    dx = (s.rd("o_xl", i) | s.rd("o_xh", i) << 8) - s.cam() - 72
                    if 0 < dx < 34 and abs(s.rd("o_y", i) - py) < 26: b = s.t % 4 == 0
            a = py > tgt and vy >= 0 and s.t % 2 == 0
        if s.touch: [s.bump(k) for k, v in (("tk_flap", a), ("tk_dash", b), ("tk_start", start)) if v]
        else: s.n.hold(*[k for k, v in (("a", a), ("b", b), ("start", start)) if v])
        s.n.run(1); s.n.pad = 0
    def wav(s, path):
        w = wave.open(path, "wb"); w.setparams((2, 2, int(round(s.rate)), 0, "NONE", "")); w.writeframes(b"".join(s.buf)); w.close()
def sheet(fr, out, cols=4, k=2):
    fr = list(fr)
    while len(fr) % cols: fr.append(np.zeros_like(fr[0]))
    im = Image.fromarray(np.vstack([np.hstack(fr[i:i + cols]) for i in range(0, len(fr), cols)])); im.resize((im.width * k, im.height * k), 0).save(out)
