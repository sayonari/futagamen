"""キャラ交代の通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで動かす．
  python3 games/waiwai/test_switch.py     （先に capture_states.py，capture_assets.py，tools/build.py waiwai）
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ 1 コマあけて入れる
・「絵と能力が正しく替わった」ことは，ゲーム本来の操作（上＋A を必要な回数）で同じキャラにしたときと，
  自機まわりの画面（立ち姿と攻撃中）・交代に関わる RAM（$0300〜$030F，$07C8〜$07CB，$07EB）が一致することで確かめる
結果の画像：.cache/waiwai/shots/switch_*.png（左＝ゲーム，右＝下画面）"""
import json, os, subprocess, sys
from ww import *
import gamelib, shot as shotmod

G = gamelib.game(GID); PTS = gamelib.points(G)
NAMES = ["コナミマン", "コナミレディ", "ゴエモン", "シモン", "フウマ", "マイキー", "モアイ", "コング"]
nes = nes_at(); fails = []


def check(ok, text):
    print("   %s %s" % ("OK" if ok else "NG", text))
    if not ok: fails.append(text)


class Link:
    def __init__(self, name, store=None):
        self.store = {"waiwai_ds": store or {"use": [0] * 8, "dmg": [0] * 8, "down": [0] * 8, "sw": 0, "last": -1}}
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "games", "waiwai", "harness.js"), G["theme_dist"], "?store=" + json.dumps(self.store)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
        self.queue = []; self.steps = []; self.writes = []; self.dbg = None; self.name = name; self.last = {}; self.t = 0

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
    def tap_char(self, c): return self.tap((c % 4) * 79.4 + 40, 114 + (c // 4) * 39 + 18)

    def picture(self, tab=0):
        out = os.path.join(SH, "_ds.png"); steps = self.steps + ([{"tap": [40 + 80 * tab, 230]}] if tab else [])
        r = shotmod.shot(GID, out, "tab=0&store=" + json.dumps(self.store), json.dumps(steps))
        ds = np.array(Image.open(out).convert("RGB").resize((320, 240), Image.NEAREST))
        img = np.zeros((240, 576, 3), np.uint8); img[:nes.frame.shape[0], :256] = nes.frame[:240]; img[:, 256:] = ds
        Image.fromarray(img).save(os.path.join(SH, "switch_%s.png" % self.name))
        return [tuple(w) for w in r["writes"]] == self.writes

    def close(self): self.node.stdin.close(); self.node.wait()


def all_rescued():
    """解析用の近道：全員を助けたことにして体力を満タンにする"""
    nes.poke(0x7D8, 0xFF)
    for i in range(8): nes.poke(0x7D0 + i, 14)


def look():
    """立ち姿と攻撃中の自機まわりの絵，交代に関わる RAM"""
    first = nes.frame[120:215, 40:140].copy()       # 交代した直後の立ち姿（動く前）
    nes.hold("right"); nes.run(8); nes.pad = 0; nes.run(30); idle = []      # 少し歩いて止まってから比べる
    for i in range(32): nes.run(1); idle.append(nes.frame[120:215, 40:140].copy())      # 立ち姿は動きがあるキャラもいるので 32 コマぶん取る
    a = idle; nes.hold("b"); nes.run(8); b = nes.frame[120:215, 40:140].copy(); nes.pad = 0; nes.run(40)
    r = nes.ram
    look.first = first
    return a, b, bytes(r[0x300:0x310]) + bytes(r[0x7C8:0x7CC]) + bytes(r[0x7EB:0x7EC])


def state(): r = nes.ram; return "選んだ %d 今 %d 合図 %d" % (r[0x7C8], r[0x7CA], r[0x66])
def fmt(ws): return " ".join("%04X=%02X" % w for w in ws)


def A():
    print("A. 8 人それぞれにタッチで交代し，本来の操作（上＋A）で同じキャラにしたときと比べる")
    load(nes, "st1"); all_rescued(); nes.run(10); S = nes.save_state(); F0 = nes.frames; sheet_rows = []
    for c in range(1, 8):
        nes.load_state(S); nes.run(1)
        for i in range(c): nes.hold("a", "up"); nes.run(6); nes.pad = 0; nes.run(40)
        ok_nat = nes.ram[0x7CA] == c; nes.run(F0 + 420 - nes.frames); n1, n2, nr = look()      # 背景の動きをそろえるため，同じコマ数まで待ってから比べる
        nf = look.first
        nes.load_state(S); nes.run(1); L = Link("A%d" % c); L.run(18); L.tap_char(c); L.run(30)
        ok = nes.ram[0x7CA] == c and nes.ram[0x7C8] == c and nes.ram[0x66] == 0
        nes.run(F0 + 420 - nes.frames); w1, w2, wr = look()
        if not (nf == look.first).all(): print("      （%s：交代した直後，動く前の立ち姿だけ本来の操作と違う．違う画素 %d）" % (NAMES[c], int((nf != look.first).any(-1).sum())))
        idle_ok = all(any((x == y).all() for y in n1) for x in w1)      # 書き込みで替えたときの立ち姿が，どれも本来の操作のときの立ち姿のどれかと同じ
        same = bool(idle_ok and (n2 == w2).all()) and nr == wr
        if not same: print("      立ち姿 %s，攻撃中の違う画素 %d，RAM %s" % (idle_ok, int((n2 != w2).any(-1).sum()), [i for i in range(len(nr)) if nr[i] != wr[i]]))
        check(ok_nat and ok and same, "%s：書き込み %s → %s，本来の操作と絵・RAM が%s" % (NAMES[c], fmt(L.writes), state(), "一致" if same else "不一致"))
        sheet_rows.append(np.concatenate([n1[0], n2, w1[0], w2], 1))
        if c == 3: nes.hold("b"); nes.run(8); check(L.picture(), "Chrome でも同じ書き込み"); nes.pad = 0
        L.close()
    Image.fromarray(np.concatenate(sheet_rows, 0)).save(os.path.join(SH, "switch_compare.png"))
    # コナミマンに戻る
    nes.load_state(S); nes.run(1); nes.hold("a", "up"); nes.run(6); nes.pad = 0; nes.run(40); L = Link("A0"); L.run(18); L.tap_char(0); L.run(30)
    check(nes.ram[0x7CA] == 0, "コナミマンに戻る：%s" % state()); L.close()


def B():
    print("B. 助けた仲間だけ（最初の状態：コナミマンとコナミレディ）")
    load(nes, "st1"); L = Link("B"); L.run(18)
    L.tap_char(4); L.run(12); check(not L.writes and nes.ram[0x7CA] == 0, "まだ助けていないフウマ：書き込みなし「%s」" % L.dbg["msg"])
    L.tap_char(0); L.run(12); check(not L.writes, "今のキャラ：書き込みなし「%s」" % L.dbg["msg"])
    L.tap_char(1); L.run(30); check(nes.ram[0x7CA] == 1, "コナミレディ：%s → %s" % (fmt(L.writes), state()))
    n = len(L.writes); L.tap(137, 202); L.run(30); check(nes.ram[0x7CA] == 0 and len(L.writes) == n + 2, "「ひとつ前のキャラへ」：%s" % state())
    L.tap(48, 202); L.run(30); check(nes.ram[0x7CA] == 1, "「いちばん元気な仲間へ」：%s" % state())
    L.picture(); L.close()


def C():
    print("C. 断る場面")
    load(nes, "st1"); nes.poke(0x7D1, 0); L = Link("C1"); L.run(18); L.tap_char(1); L.run(12)
    check(not L.writes, "たおれた仲間：書き込みなし「%s」" % L.dbg["msg"]); L.close()
    load(nes, "st1"); L = Link("C2"); L.run(18); L.run(5, "start"); L.run(40); L.tap_char(1); L.run(12)
    check(not L.writes and nes.ram[0x25] == 1, "状態画面を開いている：書き込みなし「%s」" % L.dbg["msg"]); L.picture(); L.close()
    for st, name in (("lab", "基地の廊下"), ("sel", "ステージ選択")):
        load(nes, st); L = Link("C"); L.run(18); L.tap_char(1); L.run(12)
        check(not L.writes, "%s：書き込みなし「%s」" % (name, L.dbg["msg"])); L.close()
    nes.lib.retro_reset(); nes.run(300); L = Link("C"); L.run(18); L.tap_char(1); L.tap(48, 202); L.run(12)
    check(not L.writes, "タイトル：書き込みなし「%s」" % L.dbg["msg"]); L.close()


def D():
    print("D. 動いている最中の交代，入れ違い")
    for name, btn in (("ジャンプ中", ("a",)), ("攻撃中", ("b",)), ("歩いている", ("right",))):
        load(nes, "st1"); L = Link("D"); L.run(18); L.run(6, *btn); L.tap_char(1); L.run(12, *btn); L.run(40)
        check(nes.ram[0x7CA] == 1 and nes.ram[0x7C8] == 1 and nes.ram[0x66] == 0, "%s：%s" % (name, state())); L.close()
    # タッチの直後（書き込みが届く前）に状態画面を開く → 合図が消えて替わらない → 下画面が $07C8 を元に戻す
    load(nes, "st1"); L = Link("D2"); L.run(18); L.tap_char(1); nes.hold("start"); nes.run(1); L.run(4, "start"); L.run(120)
    r = nes.ram; check(r[0x25] == 1 and r[0x7CA] == 0, "直後に状態画面を開いた（交代は起きていない）：%s 書き込み %s" % (state(), fmt(L.writes)))
    L.run(5, "start"); L.run(40); r = nes.ram; print("      閉じた直後：%s（ゲームが合図だけ消す）" % state())
    L.run(120); r = nes.ram; check(r[0x25] == 0 and r[0x7C8] == r[0x7CA] and r[0x66] == 0, "閉じたあと，下画面が食い違いを直す：%s「%s」 書き込み %s" % (state(), L.dbg["msg"], fmt(L.writes))); L.close()


def E():
    print("E. 記録：穴に落ちてやられる → 自動で次の仲間に替わる")
    load(nes, "st1"); L = Link("E"); L.run(18)
    for i in range(700):
        L.run(1, "right") if i % 40 < 34 else L.run(1, "right", "a")
        if nes.ram[0x7D0] == 0: break
    L.run(300); r = nes.ram
    check(r[0x7D0] == 0 and r[0x7CA] == 1, "コナミマンがやられてコナミレディに：%s" % state())
    check(L.dbg["down"][0] == 1 and L.dbg["dmg"][0] == 14 and L.dbg["last"] == 0, "記録：やられた回数 %s ダメージ %s ひとつ前 %s" % (L.dbg["down"][:2], L.dbg["dmg"][:2], L.dbg["last"]))
    L.tap_char(0); L.run(12); check(not L.writes, "たおれたコナミマンには替われない「%s」" % L.dbg["msg"])
    L.name = "E"; L.picture(2); L.close()


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "ABCDE"
    for k, f in (("A", A), ("B", B), ("C", C), ("D", D), ("E", E)):
        if k in which: f()
    print("\n結果：%s" % ("すべて OK" if not fails else "NG %d 件" % len(fails)))
    for f in fails: print("  NG:", f)
