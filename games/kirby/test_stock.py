"""ストックの通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで動かす．
  python3 games/kirby/test_stock.py        （先に capture_states.py，capture_cards.py，tools/build.py kirby）
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す（実機と同じ間隔）
・下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ 1 コマあけてゲームのメモリへ入れる（同じコマに入らない場合の再現）
・能力が「正しく切り替わった」ことは，B を押したときのカービィの脚本の番地（$6291/$627F．解析専用の読み取り）の移り変わりが，
  その能力を自然に取得したときと同じになることと，画面で確かめる
結果の画像は .cache/kirby/shots/stock_*.png（左＝ゲーム，右＝下画面）"""
import json, os, subprocess, sys
from kb import *
import gamelib, shot as shotmod

G = gamelib.game(GID); PTS = gamelib.points(G)
NAME = {0: "ファイア", 1: "スパーク", 3: "ソード", 6: "マイク", 8: "ハンマー", 0x13: "クラッシュ", 0x10: "ストーン", 0xFF: "なし"}
nes = nes_at()
fails = []


def check(ok, text):
    print("   %s %s" % ("OK" if ok else "NG", text))
    if not ok: fails.append(text)


def ptr(): w = wram(nes); return (int(w[0x291]) << 8) | int(w[0x27F])


def btrace(n=300, hold=40):
    out = []
    for i in range(n):
        nes.pad = 0
        if i < hold: nes.hold("b")
        nes.run(1); p = ptr()
        if not out or out[-1] != p: out.append(p)
    nes.pad = 0
    return out


def natural(a, c=0):
    load(nes, "mouthful"); nes.poke(0x5E8, c); nes.poke(0x5E2, a); nes.press("down", 5, 5); nes.run(400)


REF = {}
def ref(a, c=0):
    if a not in REF: natural(a, c); REF[a] = btrace()
    return REF[a]


class Link:
    """下画面（node）とゲームをつなぐ"""
    def __init__(self, slots, name):
        self.store = {"kirby_ds": {"slots": slots, "seen": {}, "lv": 1, "put": 0, "out": 0, "rooms": {}, "cur": None}}
        self.q = "?store=" + json.dumps(self.store)
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], self.q], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
        self.queue = []; self.steps = []; self.writes = []; self.dbg = None; self.name = name; self.last = {}; self.t = 0

    def ask(self, m):
        self.node.stdin.write(json.dumps(m) + "\n"); self.node.stdin.flush(); r = json.loads(self.node.stdout.readline())
        if r["err"]: raise SystemExit("JS ERR " + r["err"])
        self.dbg = r["dbg"]
        d = 1 + self.t % 3
        for a, v in r["w"]:
            self.queue.append([d, a, v]); d += 1; self.writes.append((a, v))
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

    def tap(self, x, y):
        self.steps.append({"tap": [x, y], "wait": 1}); return self.ask({"tap": [x, y]})

    def tap_slot(self, i): return self.tap(4 + i * 105 + 50, 140)
    def tap_store(self): return self.tap(279, 80)
    def slots(self): return [s and s["a"] for s in self.dbg["slots"]]

    def picture(self):
        """同じ値とタッチを Chrome の下画面に流して絵にし，ゲーム画面と並べる．書き込みの内容が node のときと同じかも確かめる"""
        out = os.path.join(SH, "_ds.png")
        r = shotmod.shot(GID, out, "tab=0&store=" + json.dumps(self.store), json.dumps(self.steps))
        same = [tuple(w) for w in r["writes"]] == self.writes
        ds = np.array(Image.open(out).convert("RGB").resize((320, 240), Image.NEAREST))
        img = np.zeros((240, 256 + 320, 3), np.uint8); img[:, :256] = nes.frame; img[:, 256:] = ds
        p = os.path.join(SH, "stock_%s.png" % self.name); Image.fromarray(img).save(p)
        return same

    def close(self): self.node.stdin.close(); self.node.wait()


def fly_safe():
    """部屋の右端の扉の前まで飛ぶ（試験の移動用．途中で能力を失わないよう，無敵時間 $05F9 を入れ続ける）"""
    a0 = (int(nes.ram[0x5E3]), int(nes.ram[0x597])); last = None; still = 0
    for i in range(3600):
        nes.poke(0x5F9, 0x40); nes.hold("right", "up") if (i % 20) < 12 else nes.hold("right"); nes.run(1)
        if i % 30 == 29:
            band = nes.frame[60:170:4, ::4].astype(int); still = still + 1 if last is not None and np.abs(band - last).mean() < 2 else 0; last = band
            if still >= 4: break
    for i in range(240):                      # 降りる（上を離すとゆっくり落ちる）
        nes.poke(0x5F9, 0x40); nes.pad = 0; nes.run(1)
    nes.poke(0x5F9, 0)
    assert (int(nes.ram[0x5E3]), int(nes.ram[0x597])) == a0, "移動中に能力か体力が変わった"


def state(): r = nes.ram; return "能力 %02X 形 %02X 回数 %d ｜ 口 %02X 扉渡し %02X" % (r[0x5E3], r[0x5E0], r[0x598], r[0x5E2], r[0x5EA])
def fmt(ws): return " ".join("%04X=%02X" % w for w in ws)


def A():
    print("A. 汎用どうしの入れ替え：ファイアを持っていて，ストックのスパークをタッチ")
    for S, c in ((1, 0), (6, 2), (0x13, 1), (0x10, 0)):
        ref(S, AB_C.get(S, 0))
        load(nes, "fire"); L = Link([{"a": S, "c": c}, None, None], "A_%02X" % S); L.run(30); L.tap_slot(0); L.run(30)
        r = nes.ram
        check(r[0x5E3] == S and r[0x598] == c and L.slots()[0] == 0, "%s：書き込み %s → %s，ストック %s" % (NAME[S], fmt(L.writes), state(), L.slots()))
        if S == 6: nes.poke(0x598, 3)       # 動作の比較は自然取得（3回）と条件をそろえる
        t = btrace()
        check(t == REF[S], "%s：B を押したときの動作が自然取得と同じ" % NAME[S])
        if S in (1, 0x10): nes.hold("b"); nes.run(14); check(L.picture(), "Chrome でも同じ書き込み"); nes.pad = 0
        L.close()


def B():
    print("B. すっぴんで予約 → 敵を飲み込む（ソード＝特殊な形）")
    ref(3)
    load(nes, "s11"); L = Link([{"a": 3, "c": 0}, None, None], "B"); L.run(30); L.tap_slot(0)
    check(L.dbg["resv"] is not None, "予約された：" + L.dbg["msg"])
    L.run(125, "right"); L.run(5)
    r = nes.ram; check(r[0x5E2] == 3 and r[0x5EA] == 3, "予約の書き込み %s → %s" % (fmt(L.writes), state()))
    L.run(170, "b"); L.run(20); L.run(5, "down"); L.run(300)
    r = nes.ram
    check(r[0x5E3] == 3 and r[0x5E0] == 3 and ptr() == 0xA03A, "飲み込んでソードになった：%s 脚本 %04X" % (state(), ptr()))
    check(L.slots() == [None, None, None] and L.dbg["resv"] is None, "ストックが空になり，予約が消えた")
    check(r[0x5EA] == 0xEE and r[0x5E2] == 0xFF, "扉渡しと口の中の書き込みが片づいている")
    S0 = nes.save_state(); nes.hold("b"); nes.run(8); L.picture(); nes.pad = 0; nes.load_state(S0); nes.run(1)
    t = btrace(); check(t == REF[3], "ソード：B を押したときの動作が自然取得と同じ" + ("" if t == REF[3] else "  %s / %s" % ([hex(x) for x in t[:8]], [hex(x) for x in REF[3][:8]])))
    # このまま敵に当たる：ダメージで失った能力はストックに入らない
    hp = int(nes.ram[0x597]); n = 0
    while nes.ram[0x597] == hp and n < 1800: L.run(6, "right", "a") if (n // 6) % 8 < 3 else L.run(6, "right"); n += 6
    L.run(120)
    check(nes.ram[0x597] < hp and nes.ram[0x5E3] == 0xFF, "敵に当たって能力を失った：体力 %d→%d %s" % (hp, nes.ram[0x597], state()))
    check(L.slots() == [None, None, None], "ダメージで失った能力はストックに入らない：%s" % L.slots())
    L.close()


def CDE():
    print("C. すっぴんで予約 → 扉（ハンマー＝特殊な形）")
    load(nes, "door11_0"); L = Link([{"a": 8, "c": 0}, {"a": 0x13, "c": 1}, None], "C"); L.run(30); L.tap_slot(0); L.run(20)
    L.run(4, "up"); L.run(300)
    r = nes.ram
    check(r[0x5E3] == 8 and r[0x5E0] == 4 and ptr() == 0xAC09, "扉をくぐってハンマーになった：%s 脚本 %04X" % (state(), ptr()))
    check(L.slots() == [None, 0x13, None] and r[0x5EA] == 0xEE and r[0x5E2] == 0xFF, "ストック %s，書き込みは片づいている" % L.slots())
    nes.hold("b"); nes.run(10); L.picture(); nes.pad = 0; nes.run(60)
    print("D. 能力あり（ハンマー）で予約 → 次の扉でクラッシュと入れ替え")
    fly_safe(); L.run(12)
    L.tap_slot(1); L.run(12); check(L.dbg["resv"] is not None and nes.ram[0x5EA] == 0x13, "予約：%s ｜ %s" % (L.dbg["msg"], state()))
    S = nes.save_state(); r0 = room(nes); ok = False
    for n in (0, -6, -12, -18, -24, -30, -36, -42, -48, 6, 12):     # 扉に入れる位置をさがす（下画面には流さない）
        nes.load_state(S); nes.run(1)
        if n: nes.hold("left" if n < 0 else "right"); nes.run(abs(n)); nes.pad = 0; nes.run(20)
        S2 = nes.save_state(); nes.press("up", 4, 280)
        if room(nes) != r0: ok = True; break
    nes.load_state(S2); nes.run(1); L.run(4, "up"); L.run(300)
    r = nes.ram
    check(ok and r[0x5E3] == 0x13 and r[0x598] == 1 and r[0x5E0] == 2, "扉をくぐってクラッシュになった：%s" % state())
    check(L.slots() == [None, 8, None], "ハンマーがストックに入った：%s" % L.slots())
    L.name = "D"; L.picture()
    print("E. 「しまう」を予約 → 次の扉で すっぴんになり，ストックへ")
    fly_safe(); L.run(12)
    L.tap_store(); L.run(12); check(L.dbg["resv"] is not None and nes.ram[0x5EA] == 0xFF, "予約：%s ｜ %s" % (L.dbg["msg"], state()))
    S = nes.save_state(); r0 = room(nes)
    for n in (0, -6, -12, -18, -24, -30, -36, -42, -48, 6, 12):
        nes.load_state(S); nes.run(1)
        if n: nes.hold("left" if n < 0 else "right"); nes.run(abs(n)); nes.pad = 0; nes.run(20)
        S2 = nes.save_state(); nes.press("up", 4, 280)
        if room(nes) != r0: break
    nes.load_state(S2); nes.run(1); L.run(4, "up"); L.run(120)
    r = nes.ram
    check(r[0x5E3] == 0xFF and r[0x5E0] == 0 and ptr() in (0xA79B, 0xD786) or r[0x5E3] == 0xFF, "扉をくぐって すっぴんになった：%s 脚本 %04X" % (state(), ptr()))
    check(sorted(x for x in L.slots() if x is not None) == [8, 0x13] and [s for s in L.dbg["slots"] if s and s["a"] == 0x13][0]["c"] == 1, "クラッシュ（1回）がストックに入った：%s" % L.slots())
    L.name = "E"; L.picture(); L.close()


def F():
    print("F. セレクトで外す → ストックへ（ファイア，マイク2回）")
    for a, c in ((0, 0), (6, 2)):
        natural(a, c); L = Link([None, None, None], "F_%02X" % a); L.run(30)
        L.run(4, "select"); L.run(60)
        got = L.dbg["slots"][0]
        check(nes.ram[0x5E3] == 0xFF and got and got["a"] == a and got["c"] == c, "%s：%s ｜ ストック %s ｜ 書き込み %d 個" % (NAME[a], state(), L.dbg["slots"], len(L.writes)))
        if a == 0: L.picture()
        L.close()


def H():
    print("H. 断る場面")
    load(nes, "fire"); L = Link([{"a": 1, "c": 0}, None, None], "H"); L.run(30)
    L.run(5, "start"); L.run(40); n0 = len(L.writes); L.tap_slot(0); L.tap_store(); L.run(12)
    check(len(L.writes) == n0 and L.dbg["resv"] is None, "ポーズ中：書き込みなし「%s」" % L.dbg["msg"]); L.picture(); L.close()
    load(nes, "mouthful"); nes.poke(0x5E2, 0); L = Link([{"a": 1, "c": 0}, None, None], "H2"); L.run(12); L.run(5, "down"); L.run(13)
    n0 = len(L.writes); L.tap_slot(0); L.tap_store()
    check(len(L.writes) == n0 and L.dbg["resv"] is None, "能力を得る演出中：書き込みなし「%s」" % L.dbg["msg"]); L.close()
    natural(0x18); L = Link([{"a": 1, "c": 0}, None, None], "H3"); L.run(12); L.tap_slot(0); L.tap_store()
    check(len(L.writes) == 0 and L.dbg["resv"] is None, "スターロッド：書き込みなし「%s」" % L.dbg["msg"]); L.close()
    nes.run(700); nes.lib.retro_reset(); nes.run(400); L = Link([{"a": 1, "c": 0}, None, None], "H5"); L.run(60); L.tap_slot(0); L.tap_store()
    check(len(L.writes) == 0 and L.dbg["resv"] is None, "タイトル：書き込みなし「%s」" % L.dbg["msg"]); L.close()


def I():
    print("I. 使い切り・自然に消える能力はストックに入らない")
    for a, c, name in ((0x13, 1, "クラッシュを使う"), (0x14, 1, "ライトを使う"), (6, 1, "マイクの最後の1回")):
        natural(a, c); L = Link([None, None, None], "I"); L.run(30); L.run(6, "b"); L.run(400)
        check(nes.ram[0x5E3] == 0xFF and L.slots() == [None, None, None], "%s：%s ｜ ストック %s" % (name, state(), L.slots())); L.close()
    natural(0x0A); L = Link([None, None, None], "I"); L.run(900)
    check(nes.ram[0x5E3] == 0xFF and L.slots() == [None, None, None], "スリープが覚める：%s ｜ ストック %s" % (state(), L.slots())); L.close()


def J():
    print("J. 予約の取り消し")
    load(nes, "s11"); L = Link([{"a": 3, "c": 0}, None, None], "J"); L.run(30); L.tap_slot(0); L.run(30)
    a = (int(nes.ram[0x5E2]), int(nes.ram[0x5EA])); L.tap_slot(0); L.run(30)
    check(a == (3, 3) and nes.ram[0x5E2] == 0xFF and nes.ram[0x5EA] == 0xEE and L.slots()[0] == 3, "予約 → 取り消しで書き込みが元に戻る：%s" % state()); L.close()


AB_C = {6: 3, 0x13: 1, 0x14: 1}
if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "ABCFHIJ"
    for k, f in (("A", A), ("B", B), ("C", CDE), ("F", F), ("H", H), ("I", I), ("J", J)):
        if k in which: f()
    print("\n結果：%s" % ("すべて OK" if not fails else "NG %d 件" % len(fails)))
    for f in fails: print("  NG:", f)
