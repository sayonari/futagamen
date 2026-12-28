"""自前アプリ（電池側 $7400〜 も読める環境）の試験．先に tools/build.py mother．  python3 games/mother/e2e_ext.py
本物のゲームと本物の下画面プログラム（node）をつなぎ，戦う・仲間が増える・お金が変わるところで，下画面の値がいつも電池側・画面の値と同じかを見る．"""
import json, os, pickle, subprocess, sys
sys.path.insert(0, "tools"); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib, mtext, warp, shot
from nesrun import Nes
import numpy as np
from PIL import Image
C = ".cache/mother"; S = os.path.join(C, "shots"); os.makedirs(S, exist_ok=True)
G = gamelib.game("mother"); PTS = gamelib.points(G, ext=True); nes = Nes(game="mother")
def load(n): nes.load_state(pickle.load(open(os.path.join(C, n + ".st"), "rb"))); nes.run(1)
class Down:
    def __init__(self):
        self.p = subprocess.Popen(["node", "tools/harness.js", G["theme_dist"], "?"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); assert self.p.stdout.readline().strip() == "ready"; self.steps = []
    def feed(self):
        v = gamelib.read_all(nes, PTS); self.steps.append({"v": v}); self.p.stdin.write(json.dumps({"v": v}) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline())
        if r["err"]: raise RuntimeError(r["err"])
        return r["dbg"]
    def close(self): self.p.stdin.close(); self.p.wait()
def sv(a, n=1): return int.from_bytes(nes.peek(a, n).tobytes(), "little")
def truth(party):
    out = {}
    for k in party:
        b = 0x7440 + 0x40 * k; out[str(k)] = {"lv": sv(b + 0x10), "mhp": sv(b + 3, 2), "hp": sv(b + 0x14, 2), "mpp": sv(b + 5, 2), "pp": sv(b + 0x16, 2), "ex": sv(b + 0x11, 3), "it": nes.peek(b + 0x20, 8).tolist(), "eq": nes.peek(b + 0x28, 4).tolist(), "psi": nes.peek(b + 0x30, 8).tolist()}
    return out
def same(d, battle=False):
    party = [x - 1 for x in nes.peek(0x7408, 4).tolist() if 1 <= x <= 7]; st = d["store"]; bad = []
    if st.get("party") != party: bad.append(("仲間", st.get("party"), party))
    if (st.get("money"), st.get("bank")) != (sv(0x7410, 2), sv(0x7412, 3)): bad.append(("お金", st.get("money"), st.get("bank")))
    if st.get("mel") != [sv(0x761E) >> i & 1 for i in range(8)]: bad.append(("メロディー", st.get("mel")))
    for k, t in truth(party).items():
        for f, x in t.items():
            if battle and f in ("hp", "pp"): continue
            if st["chars"][k][f] != x: bad.append((k, f, st["chars"][k][f], x))
    return bad
def minimal(steps):
    out, prev = [], {}
    for s in steps: d = {k: v for k, v in s["v"].items() if prev.get(k) != v}; prev.update(d); out.append({"v": d})
    return json.dumps(out, separators=(",", ":"))
def pic(name, q, steps): r = shot.shot("mother", os.path.join(S, name + ".png"), q, minimal(steps)); assert r and not r["errors"], r


def main():
    ok = True; which = sys.argv[1:] or ["1", "2", "3"]
    if "1" in which:
        # 1) 町でお金・仲間・持ち物・PSI・メロディーを電池側で変える（店や人の処理が書く所と同じ番地）→ つよさ画面を開かなくても次の値で変わる
        load("ow1"); d = Down(); b0 = same(d.feed()); f = [nes.frame.copy()]
        for a, v in ((0x7410, 0x39), (0x7411, 0x30), (0x7412, 0x15), (0x7413, 0xCD), (0x7414, 0x5B), (0x7409, 2), (0x740A, 3), (0x761E, 0x25), (0x7461, 1), (0x7468, 16), (0x7471, 0xF8), (0x7454, 12)): nes.wpoke(a, v)
        nes.run(6); b1 = same(d.feed()); nes.press("a", 10, 40); f.append(nes.frame.copy()); nes.press("b", 10, 40); nes.press("b", 10, 90); f.append(nes.frame.copy()); b2 = same(d.feed())
        Image.fromarray(np.hstack(f)).save(os.path.join(S, "ext_town_game.png")); st = d.steps[1:2]
        pic("ext_party", "tab=1", st); pic("ext_goods", "tab=1&sub=1", st); pic("ext_melody", "tab=4", st); pic("ext_map", "tab=0&zoom=3", st); pic("ext_places", "tab=2", st)
        print("町：はじめ=%s 変えた直後=%s 窓を開いたあと=%s（どれも空なら正しい）" % (b0, b1, b2)); ok &= not (b0 or b1 or b2); d.close()
    if "2" in which:
        # 2) 戦闘（でんきスタンド）を最後まで：毎回の値を照合し，勝ったあと 経験値・お金が増えて，つよさ画面を開かなくても出るか
        load("g8"); d = Down(); bad = 0; n = 0; first = None; hist = []
        for i in range(400):
            nes.run(6)
            if i % 5 == 4: nes.press("a", 6, 0)
            x = d.feed(); inb = nes.ram[0xF0] == 0x78 and nes.ram[0xF2] == 0x7C; e = same(x, inb); n += 1
            if e: bad += 1; first = first or (i, e[:3])
            h = (x["store"]["chars"]["0"]["hp"], x["store"]["chars"]["0"]["ex"], x["store"]["money"], x["store"]["bank"], x["battle"])
            if not hist or hist[-1] != h: hist.append(h)
        print("戦闘：照合 %d 回 不一致 %d %s" % (n, bad, first or "")); print("   (HP, EX, 手持ち, 預金, 戦闘画面) の移り変わり", hist); ok &= bad == 0; d.close()
    if "3" in which:
        # 3) 3人で歩き，敵が2体以上の戦闘に入る → 敵の数・HP，味方3人，倒した数，勝ったあとの預金が正しいか
        def slots():
            r = nes.ram; return [(int(r[0x680 + 32 * e]), int(r[0x681 + 32 * e]), int(r[0x683 + 32 * e]) | int(r[0x684 + 32 * e]) << 8) for e in range(4)]
        def fighting(): return nes.ram[0xF0] == 0x78 and nes.ram[0xF2] == 0x7C
        def win(d=None):
            """敵の HP を 1 にして A 連打で勝つ"""
            for e in range(4):
                if nes.ram[0x680 + 32 * e]: nes.poke(0x683 + 32 * e, 1); nes.poke(0x684 + 32 * e, 0)
            for o in (0x607, 0x627, 0x647): nes.poke(o, 250)
            x = None
            for i in range(1500):
                nes.run(6)
                if d: x = d.feed()
                if i % 3 == 2: nes.press("a", 6, 0)
                if not fighting(): break
            nes.run(90); return d.feed() if d else x
        GS = os.path.join(C, "group0.st"); n = 0           # 見つけた戦闘の入口は取っておく（次からは探さない）
        if os.path.exists(GS): st0 = pickle.load(open(GS, "rb")); nes.load_state(st0); nes.run(150); n = sum(s[0] != 0 for s in slots())
        else:
            load("ow1"); warp.start_at(nes, 24, 60)
            for a, v in ((0x7409, 2), (0x740A, 3)): nes.wpoke(a, v)
        for tr in range(12 if n < 2 else 0):
            for k in range(3):
                for o in (3, 0x14): nes.wpoke(0x7440 + 0x40 * k + o, 200)
            for i in range(1500):
                nes.hold(("right", "left")[i // 30 % 2]); nes.run(6)
                if fighting(): break
            nes.pad = 0; st0 = nes.save_state(); nes.run(150); n = sum(s[0] != 0 for s in slots())
            if n >= 2: pickle.dump(st0, open(GS, "wb")); break
            win()
        nes.load_state(st0); d = Down(); bank0 = sv(0x7412, 3)
        for i in range(30): nes.run(6); x = d.feed()
        g = [nes.frame.copy()]; pic("ext_battle1", "tab=0", d.steps); e0 = slots(); kills0 = sum(z[1] for z in x["store"]["zukan"].values()); met = sum(z[0] for z in x["store"]["zukan"].values())
        x = win(d); g.append(nes.frame.copy()); kills = sum(z[1] for z in x["store"]["zukan"].values()); bad = same(x)
        pic("ext_after", "tab=1", d.steps[-1:]); Image.fromarray(np.hstack(g)).save(os.path.join(S, "ext_battle_game.png"))
        nes.press("a", 10, 60); Image.fromarray(np.hstack(g + [nes.frame])).save(os.path.join(S, "ext_battle_game.png"))
        good = n >= 2 and met == n and kills0 == 0 and kills == n and not bad
        print("敵 %d 体の戦闘：枠=%s 図鑑の出会い=%d たおした=%d→%d 勝ったあとの照合=%s 預金 %d→%d" % (n, e0, met, kills0, kills, bad, bank0, sv(0x7412, 3))); ok &= good; d.close()
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")


if __name__ == "__main__": main()
