"""本物の ROM と本物の下画面（node の試験台）をつなぎ，自動で遊ぶ．ゲームの状態は書きかえない（書くのは下画面だけ）．"""
import json, subprocess, sys, os, time, random
from drive import *
import desk, gamelib
A = {k: SYM[k] for k in "e_t e_x e_y e_fl e_doom e_vx b_t b_px b_py b_vy hx hy hgnd bs_on bs_x bs_y bs_open p_t a_t atk bs_tm bs_tx".split()}

MISS = float(os.environ.get("KZ_MISS", .2)); SLOW = (4, 6) if MISS < .3 else (6, 9)        # KZ_MISS=0.4 なら，もっと苦手な人（0.4〜0.6 秒おくれ，4 割の打ち損じ）


class Bot:
    def __init__(s, use_desk=True, seed=1, core=None, skill=1.0, human=False, lang=None):
        s.n = Nes(rom=os.environ.get("KZ_ROM", R + "/dist/kazemachi.nes"), **({"core": core} if core else {})); s.desk = None; s.rnd = random.Random(seed); s.cards = {}; s.events = []; s.f = 0; s.skill = skill; s.tapq = []
        if use_desk:
            d = desk.theme_dir(); s.desk = subprocess.Popen(["node", os.path.join(desk.ROOT, "tools", "harness.js"), d, "?lang=en" if lang == "en" else ""], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert s.desk.stdout.readline().strip() == "ready"
        s.log = {}; s.dbg = None; s.ov = []; s.maxline = 0; s.sprover = 0; s.pts = gamelib.points({"dir": R}); s.nplay = 0
        s.human = human; s.past = []; s.delay = 5; s.slip = None; s.nextslip = 0; s.nextcard = 0        # 人なみ：見てから動くまで 0.27〜0.4 秒，2 割は打ち損じ

    def send(s, o):
        s.desk.stdin.write(json.dumps(o) + "\n"); s.desk.stdin.flush(); r = json.loads(s.desk.stdout.readline()); assert not r["err"], r["err"]
        for a, v in r["w"]:
            if isinstance(a, int): s.n.poke(a, v)
        s.dbg = r["dbg"]; return r

    def steer(s, r):
        """人が見える物（敵・落ちる物の位置）だけで動く"""
        if s.human:
            s.past.append(r); s.past = s.past[-12:]
            if s.f >= s.nextslip:         # 0.4 秒ごとに，遅れと，打ち損じ（2 割）を決めなおす
                s.nextslip = s.f + 6; s.delay = s.rnd.randint(*SLOW); s.slip = s.rnd.choice(["still", "aim", "aim", "way", "noguard"]) if s.rnd.random() < MISS else None; s.off = s.rnd.choice([-28, -20, 20, 28])
            now = r; r = s.past[max(0, len(s.past) - 1 - s.delay)].copy()
            for k in ("hx", "hy", "hgnd"): r[A[k]] = now[A[k]]          # 自分の位置はわかる
            if s.slip == "still": s.n.hold(); return
            if s.slip == "way": s.n.hold("left" if s.off < 0 else "right", "b"); return
        N = 14; en = [(int(r[A["e_x"] + i]), int(r[A["e_y"] + i]), int(r[A["e_fl"] + i]), int(r[A["e_t"] + i]), int(r[A["e_vx"] + i])) for i in range(N) if r[A["e_t"] + i] and not r[A["e_doom"] + i]]
        hx, hy = int(r[A["hx"]]), int(r[A["hy"]]); k = []; bl = [(int(r[A["b_px"] + i]), int(r[A["b_py"] + i])) for i in range(8) if r[A["b_t"] + i]]
        air = [e for e in en if 26 < e[1] < 160]; gnd = [e for e in en if 160 <= e[1] < 224]
        if any(abs(x - hx) < 20 and 12 < hy - 24 - y < 34 for x, y in bl) and s.rnd.random() < s.skill and s.slip != "noguard": s.n.hold("down"); return
        if r[A["bs_on"]] and r[A["atk"]] in (4, 8) and r[A["bs_tm"]] < 45 and abs(int(r[A["bs_tx"]]) - hx) < 18 and s.slip != "noguard": s.n.hold("down"); return      # 足もとが光ったら凧をかざす
        near = [e for e in gnd if abs(e[0] - hx) < 40]
        if near and r[A["hgnd"]]: k.append("a")
        elif near and not r[A["hgnd"]]:
            e = min(near, key=lambda e: abs(e[0] - hx)); k += ["a"] if hy > 150 and 0 else []; k += ["right"] if e[0] > hx + 2 else ["left"] if e[0] < hx - 2 else []; s.n.hold(*k); return
        chg = [e for e in air if e[2] & 9]; tgt = None
        if r[A["bs_on"]] and (not air or max(e[1] for e in air) < 110) and not chg: tgt = (int(r[A["bs_x"]]) + {1: -78}.get(int(r[0x610]), 18 if r[0x610] == 2 else 0), 90)
        elif air: tgt = max(chg or air, key=lambda e: e[1] - .5 * abs(e[0] - hx))
        elif gnd: tgt = min(gnd, key=lambda e: abs(e[0] - hx))
        if tgt:
            vx = tgt[4] if len(tgt) > 4 else 0; vx = vx - 256 if vx > 127 else vx; lead = max(0, (hy - 34 - tgt[1]) / 7) * vx / 16; dx = tgt[0] + lead - hx + (s.off if s.slip == "aim" else 0)
            if abs(dx) > 5: k += ["right" if dx > 0 else "left", "up"]
        k.append("b"); s.n.hold(*k)

    def place(s, v):
        d = s.dbg
        if not d or d["pend"] or not d["plan"]: return
        en = v["en"]; ncard = v["cards"]; C = [0, 6, 4, 5, 6, 8, 8, 8, 12]
        el = [q for q in d["plan"] if 5 <= q[1] <= 60 and not q[5]]
        if not el: return
        if s.human:
            if s.f < s.nextcard: return
            s.nextcard = s.f + s.rnd.randint(15, 35)
        c = s.rnd.randint(1, ncard) if s.rnd.random() < .5 else 1; q = el[0]
        if c == 2 and len(el) > 1: q = el[1]
        if en < C[c]: return
        lane = max(0, min(4, round((v["px"] - 32) / 48))) if not s.human or s.rnd.random() > .2 else s.rnd.randint(0, 4); px = 6.8 + 38.5 * (c - 1) + 17
        s.send({"tap": [160 - 38.5 * 4 + (38.5 - 35) / 2 + (c - 1) * 38.5 + 17, 215]}); s.send({"tap": [33 + lane * 45, q[7]]}); s.cards[c] = s.cards.get(c, 0) + 1

    def step(s, frames=4):
        n = s.n; v = desk.values(n); r = n.ram
        if s.desk: s.send({"v": v})
        if v["mode"] == 2 and not v["pause"]:
            if s.desk and s.f % 5 == 0: s.place(v)
            s.steer(r)
        if s.human: n.run(frames); s.f += 1; return v
        for _ in range(frames):
            n.run(1); s.f += 0
            if v["mode"] == 2:
                oam = n.ram[0x200:0x300].reshape(64, 4); L = np.zeros(272, int)
                for y in oam[:, 0]:
                    if y < 239: L[y + 1:y + 17] += 1
                m = L[24:240].max(); s.nplay += 1; s.maxline = max(s.maxline, m); s.sprover += m > 8
        s.f += 1; return v

    def begin(s, stage, diff=1, lang=0):
        """題名の画面から：言葉・難しさ・空を選んで面を始める（下画面と同じ注文箱を使う）"""
        n = s.n; n.run(100); n.poke(0x6A9, 1 if lang else 2); n.run(120); n.poke(0x6AA, diff + 1); n.run(10); n.poke(0x6A8, stage); n.run(150); assert n.ram[0x604] == 1, n.ram[0x604]; n.press("start", 4, 60)
        assert n.ram[0x604] == 2 and n.ram[0x605] == stage - 1 and n.ram[0x626] == lang and n.ram[0x627] == diff
