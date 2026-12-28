"""ポーズ中タッチ（カーソルの書き込み）の通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで動かす．
  python3 games/teyandee/test_switch.py [ABCDE]   （先に capture_states.py，tools/build.py teyandee）
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ 1 コマあけて入れる
・「正しく替わった」ことは，ゲーム本来の操作（ポーズ画面で十字キー → A）で同じキャラにしたときと，
  交代に関わる RAM（自機の物体 $0400〜$041F，$C3〜$C8，色 $061E〜$0624，絵のバンク $25・$26，体力・残機・ゲージ）と自機まわりの絵が一致することで確かめる
結果の画像：.cache/teyandee/shots/switch_*.png（左＝ゲーム，右＝下画面）"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
import gamelib, shot as shotmod

G = gamelib.game(GID); PTS = gamelib.points(G); PRG = gamelib.prg(gamelib.rom_bytes(G))
NAMES = ["ヤッ太郎", "スカシー", "プルルン", "リキノシン", "ゴットン", "ミエトル", "ネッキー"]
NAV = {3: "right:4 w:15 up:4 w:15", 4: "right:4 w:15", 5: "right:4 w:15 right:4 w:15 up:4 w:15", 6: "right:4 w:15 right:4 w:15"}
TBL = [PRG[0x2D00 + c * 8:0x2D00 + c * 8 + 8] for c in range(7)]      # キャラごとの色 3＋3 と絵のバンク 2（バンク 1 の $AD00）
HB = [PRG[0x2D49 + c * 2:0x2D49 + c * 2 + 2] for c in range(7)]        # $0417，$0418
nes = nes_at(); fails = []


def check(ok, text):
    print("   %s %s" % ("OK" if ok else "NG", text))
    if not ok: fails.append(text)


class Link:
    def __init__(self, name, t0=0):
        self.store = {GID + "_ds": None}
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "?tab=1"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
        self.queue = []; self.steps = []; self.writes = []; self.dbg = None; self.name = name; self.last = {}; self.t = t0

    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: raise SystemExit("JS ERR " + r["err"])
        self.dbg = r["dbg"]; d = 1 + self.t % 3
        for a, v in r["w"]: self.queue.append([d, a, v]); d += 1; self.writes.append((a, v))
        return r

    def run(self, n, *buttons):
        for i in range(n):
            for q in self.queue: q[0] -= 1
            while self.queue and self.queue[0][0] <= 0:
                _, a, v = self.queue.pop(0); nes.poke(a, v)
            nes.pad = 0
            if buttons: nes.hold(*buttons)
            nes.run(1); self.t += 1
            if self.t % 6 == 0:
                ram = nes.ram; v = gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
                d = {k: x for k, x in v.items() if self.last.get(k) != x}; self.last = v
                self.steps.append({"v": d, "wait": 1}); self.ask({"v": v})
        nes.pad = 0

    def tap(self, x, y): self.steps.append({"tap": [x, y], "wait": 1}); return self.ask({"tap": [x, y]})
    def tap_char(self, c): return self.tap(*((2 + c * 106 + 52, 42) if c < 3 else (2 + (c - 3) * 79.5 + 39, 98)))

    def picture(self):
        out = os.path.join(OUT, "_ds.png")
        r = shotmod.shot(GID, out, "tab=1", json.dumps(self.steps))
        ds = np.array(Image.open(out).convert("RGB").resize((320, 240), Image.NEAREST))
        img = np.zeros((240, 576, 3), np.uint8); img[:nes.frame.shape[0], :256] = nes.frame[:240]; img[:, 256:] = ds
        Image.fromarray(img).save(os.path.join(OUT, "switch_%s.png" % self.name))
        return [tuple(w) for w in r["writes"]] == self.writes

    def close(self): self.node.stdin.close(); self.node.wait()


def keyram():
    r = nes.ram
    return bytes(r[0x400:0x420]) + bytes(r[0xC3:0xC9]) + bytes(r[0x61E:0x625]) + bytes(r[0x25:0x27]) + bytes(r[0x3A:0x45])


def consistent():
    """いまのキャラ $3B と，色・絵のバンク・忍術の表・当たり判定がそろっているか"""
    r = nes.ram; c = int(r[0x3B])
    if c > 6: return False, "3B=%d" % c
    ok = (bytes(r[0x61E:0x621]) == TBL[c][0:3] and bytes(r[0x622:0x625]) == TBL[c][3:6] and bytes(r[0x25:0x27]) == TBL[c][6:8]
          and r[0xC5] == (0xFD + 8 * c) & 255 and r[0xC7] == (0x35 + 8 * c) & 255 and bytes(r[0x417:0x419]) == HB[c] and r[0xEA] & 0x80 == 0)
    return ok, "%s 色%s 絵%02X 表%02X 判定%02X" % (NAMES[c], bytes(r[0x61E:0x621]).hex(), r[0x25], r[0xC5], r[0x417])


def look():
    """少し歩いて止まった立ち姿（32 コマぶん）と攻撃中の，自機まわりの絵"""
    nes.hold("right"); nes.run(8); nes.pad = 0; nes.run(30); idle = []
    for i in range(32): nes.run(1); idle.append(nes.frame[90:170, 30:150].copy())
    nes.hold("b"); nes.run(8); b = nes.frame[90:170, 30:150].copy(); nes.pad = 0; nes.run(40)
    return idle, b


def fmt(ws): return " ".join("%04X=%02X" % w for w in ws)


def A():
    print("A. おたすけ隊 4 人：ポーズ → タッチ → A で交代し，本来の操作（十字キー → A）と比べる")
    rows = []
    for c in (3, 4, 5, 6):
        nes_at("play"); f0 = nes.frames
        seq(nes, "w:18 start:5 w:40 " + NAV[c] + " w:20 a:5"); nes.run(f0 + 330 - nes.frames); nk = keyram(); n1, n2 = look()
        nes_at("play"); f0 = nes.frames; L = Link("A%d" % c)
        L.run(18); L.run(5, "start"); L.run(42); L.tap_char(c); L.run(24); cur = int(nes.ram[0x3B]); L.run(5, "a"); L.run(f0 + 330 - nes.frames)
        wk = keyram(); ok, txt = consistent(); w1, w2 = look()
        idle_ok = all(any((x == y).all() for y in n1) for x in w1); same = idle_ok and bool((n2 == w2).all()) and nk == wk
        if not same: print("      立ち姿 %s，攻撃中の違う画素 %d，RAM の違い %s" % (idle_ok, int((n2 != w2).any(-1).sum()), [i for i in range(len(nk)) if nk[i] != wk[i]]))
        check(cur == c and ok and same, "%s：書き込み %s → カーソル %d → A のあと %s，本来の操作と絵・RAM が%s" % (NAMES[c], fmt(L.writes), cur, txt, "一致" if same else "不一致"))
        rows.append(np.concatenate([n1[0], n2, w1[0], w2], 1))
        if c == 4: check(L.picture(), "Chrome でも同じ書き込み")
        L.close()
    Image.fromarray(np.concatenate(rows, 0)).save(os.path.join(OUT, "switch_compare.png"))


def B():
    print("B. 主役 3 びき：ポーズ中のタッチで入れかえ（$3A と $3B）．その主役で面を始めたときの値と比べる")
    for c, st in ((1, "sukashi"), (2, "pururun")):
        nes_at(st); r = nes.ram; want = bytes(r[0xC3:0xC9]) + bytes(r[0x61E:0x625]) + bytes(r[0x25:0x27]) + bytes(r[0x414:0x41A]) + bytes(r[0x3A:0x3C])
        nes_at("play"); L = Link("B%d" % c); L.run(18); L.run(5, "start"); L.run(42); L.tap_char(c); L.run(24); L.run(5, "a"); L.run(150)
        r = nes.ram; got = bytes(r[0xC3:0xC9]) + bytes(r[0x61E:0x625]) + bytes(r[0x25:0x27]) + bytes(r[0x414:0x41A]) + bytes(r[0x3A:0x3C]); ok, txt = consistent()
        x0 = int(r[0x402]); L.run(30, "right"); L.run(10, "b"); L.run(30, "a"); L.run(60); r = nes.ram
        check(ok and got == want and r[0x402] != x0 and r[0x3F] == 10 and r[0x44] == 2, "%s：書き込み %s → %s，面の最初から選んだときと同じ値，歩ける，体力 %d 残機 %d" % (NAMES[c], fmt(L.writes), txt, r[0x3F], r[0x44]))
        # ヤッ太郎へ戻す
        L.run(5, "start"); L.run(42); L.tap_char(0); L.run(24); L.run(5, "a"); L.run(150); ok, txt = consistent()
        check(ok and nes.ram[0x3B] == 0 and nes.ram[0x3A] == 0, "ヤッ太郎へ戻す：%s" % txt)
        if c == 1: L.picture()
        L.close()
    # おたすけ隊から主役へ
    nes_at("play"); L = Link("B3"); L.run(18); L.run(5, "start"); L.run(42); L.tap_char(5); L.run(24); L.run(5, "a"); L.run(120)
    L.run(5, "start"); L.run(42); L.tap_char(2); L.run(24); L.run(5, "a"); L.run(150); ok, txt = consistent()
    check(ok and nes.ram[0x3B] == 2, "ミエトル → プルルン：%s" % txt); L.close()


def C():
    print("C. 断る場面（書き込みが出ない）")
    nes_at("play"); L = Link("C1"); L.run(30); L.tap_char(4); L.run(12)
    check(not L.writes and nes.ram[0x3B] == 0, "プレイ中（ポーズしていない）：「%s」" % L.dbg["msg"])
    L.run(5, "start"); L.run(42); L.tap_char(0); L.run(6)
    check(not L.writes, "ポーズ中に今のキャラ：「%s」" % L.dbg["msg"]); L.close()
    nes_at("play"); L = Link("C2"); L.run(30); L.run(5, "start"); L.run(3); L.tap_char(4); L.run(12)
    check(not L.writes, "ポーズを開いた直後（画面が出きる前）：「%s」" % L.dbg["msg"]); L.close()
    for st, name in (("b1", "タイトル後の説明"), ("walk", "出動キャラ選び")):
        nes_at(st); L = Link("C"); L.run(30); L.tap_char(4); L.tap_char(1); L.run(12)
        check(not L.writes, "%s：「%s」" % (name, L.dbg["msg"])); L.close()


def D():
    print("D. 入れ違い：タッチと，ポーズを閉じる A がほぼ同時（A を押すコマをずらす）．最後に色・絵・表がそろっていること")
    res = {}
    for c in (4, 1):
        for off in range(-6, 13):
            nes_at("play"); L = Link("D", t0=off & 7); L.run(18); L.run(5, "start"); L.run(42)
            if off < 0: L.tap_char(c); L.run(-off); L.run(5, "a")           # タッチの -off コマ後に A
            else:                                                        # A を押して off コマ後にタッチ（下画面はまだポーズ中だと思っている）
                nes.hold("a"); nes.run(off); L.tap_char(c); L.run(5, "a") if off < 5 else None
            L.run(240); ok, txt = consistent(); r = nes.ram; x0 = int(r[0x402])
            L.run(30, "right"); L.run(10, "b"); L.run(60); r = nes.ram
            alive = r[0x402] != x0 and r[0x3F] == 10 and r[0x44] == 2
            key = "%s%s" % (NAMES[int(r[0x3B])], "（直し %d 回）" % L.dbg["save"]["fix"] if L.dbg["save"]["fix"] else "")
            res.setdefault(key, []).append(off)
            if not (ok and alive): check(False, "%s へ，ずれ %d：%s 書き込み %s" % (NAMES[c], off, txt, fmt(L.writes)))
            L.close()
    for k, v in res.items(): print("      結果 %s：ずれ %s" % (k, v))
    check(not any("ずれ" in f for f in fails), "どのずれでも，最後は今のキャラと色・絵・忍術の表・当たり判定がそろい，歩けて，体力・残機は変わらない")
    # 飛んでいる最中のミエトルで入れ違い
    nes_at("fly"); L = Link("D2"); L.run(12); L.run(5, "start"); L.run(42); nes.hold("a"); nes.run(3); L.tap_char(0); L.run(2, "a"); L.run(240); ok, txt = consistent()
    r = nes.ram; x0 = int(r[0x402]); L.run(30, "right"); L.run(40, "a"); L.run(80); r = nes.ram
    check(ok and r[0x402] != x0 and r[0x404] > 100, "飛行中のミエトルで入れ違い：%s，着地して歩ける（y=%d，直し %d 回）" % (txt, r[0x404], L.dbg["save"]["fix"])); L.close()


def E():
    print("E. 交代後に やられる → ラウンドの回数とキャラ別の回数が 1 増える")
    nes_at("play"); L = Link("E"); L.run(18); L.run(5, "start"); L.run(42); L.tap_char(4); L.run(24); L.run(5, "a"); L.run(60)
    for i in range(2400):
        L.run(1, "right")
        if nes.ram[0x44] == 1: break
    L.run(120); s = L.dbg["save"]
    check(nes.ram[0x44] == 1 and s["deaths"][0] == 1 and s["down"][4] == 1, "ゴットンでやられた：残機 %d，ラウンド 1 の回数 %d，ゴットンの回数 %d" % (nes.ram[0x44], s["deaths"][0], s["down"][4]))
    L.picture(); L.close()


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "ABCDE"
    for k, f in (("A", A), ("B", B), ("C", C), ("D", D), ("E", E)):
        if k in which: f()
    print("\n結果：%s" % ("すべて OK" if not fails else "NG %d 件" % len(fails)))
    for f in fails: print("  NG:", f)
