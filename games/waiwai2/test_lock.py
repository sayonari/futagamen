"""通し試験：本物のゲーム（Mesen）と本物の下画面プログラム（node で dist の app.js）をつないで動かす．
  python3 games/waiwai2/test_lock.py     （先に capture_states.py，capture_assets.py，tools/build.py waiwai2）
・6 コマ（約 0.1 秒）ごとに RAM の値を下画面へ渡す．下画面が出した書き込みは 1〜3 コマ遅らせ，1 バイトずつ 1 コマあけて入れる
・変身アイテムを取る場面を自動操作で作れなかったので，「3 人の絵が順に光る」状態は，アイテムを取ったときの処理（PRG $820F〜）と同じ値
  （$07E6＝1，$07E8＝0，$07E4＝1）を解析用に書いて始めている．変身そのものは本来の操作（上を押しながら A）で行う
結果の画像：.cache/waiwai2/shots/lock_*.png（左＝ゲーム，右＝下画面）"""
import json, os, subprocess, sys
from w2 import *
import gamelib, shot as shotmod

G = gamelib.game(GID); PTS = gamelib.points(G)
NAMES = ["リックル", "ゴエモン", "ウパ", "ビル", "フウマ", "シモン"]
nes = nes_at(); fails = []


def check(ok, text):
    print("   %s %s" % ("OK" if ok else "NG", text))
    if not ok: fails.append(text)


class Link:
    def __init__(self, name):
        self.store = {"waiwai2_ds": {"tf": [0] * 6, "time": [0] * 6, "deaths": 0, "wdeath": {}, "seen": {}, "locks": 0, "best": 0}}
        self.node = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "?store=" + json.dumps(self.store)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.node.stdout.readline().strip() == "ready"
        self.queue = []; self.steps = []; self.writes = []; self.dbg = None; self.name = name; self.last = {}; self.t = 0; self.hl = []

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
            nes.poke(0x7E2, 16)                    # 試験の間に敵にやられないよう体力を保つ（解析用）
            nes.pad = 0
            if buttons: nes.hold(*buttons)
            nes.run(1); self.t += 1; self.hl.append(int(nes.ram[0x7E4]))
            if self.t % 6 == 0:
                ram = nes.ram; v = gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())
                d = {k: x for k, x in v.items() if self.last.get(k) != x}; self.last = v
                self.steps.append({"v": d, "wait": 1}); self.ask({"v": v})
        nes.pad = 0

    def tap(self, x, y): self.steps.append({"tap": [x, y], "wait": 1}); return self.ask({"tap": [x, y]})
    def tap_slot(self, i): return self.tap(2 + i * 106 + 52, 168)

    def picture(self):
        out = os.path.join(SH, "_ds.png")
        r = shotmod.shot(GID, out, "tab=0&store=" + json.dumps(self.store), json.dumps(self.steps))
        ds = np.array(Image.open(out).convert("RGB").resize((320, 240), Image.NEAREST))
        img = np.zeros((240, 576, 3), np.uint8); img[:nes.frame.shape[0], :256] = nes.frame[:240]; img[:, 256:] = ds
        Image.fromarray(img).save(os.path.join(SH, "lock_%s.png" % self.name))
        return [tuple(w) for w in r["writes"]] == self.writes

    def close(self): self.node.stdin.close(); self.node.wait()


def roulette():
    """変身アイテムを取った直後と同じ値を書く（解析用）"""
    nes.poke(0x7E8, 0); nes.poke(0x7E4, 1); nes.poke(0x7E6, 1)


def state(): r = nes.ram; return "光 %d 進み %02X 変身 %s 枠 %d 残り %d" % (r[0x7E4], r[0x7E8], "中" if r[0x18E] & 4 else "なし", r[0x56E], r[0x1A5])


def A():
    print("A. ロックなし：3 人の絵が順に光る")
    load(nes, "s1_team0"); L = Link("A"); L.run(18); roulette(); L.run(240)
    seq = [L.hl[i] for i in range(18, len(L.hl)) if L.hl[i] != L.hl[i - 1]]
    check(len(seq) >= 4 and set(seq) == {1, 2, 3} and not L.writes, "光る番号の移り変わり %s，書き込みなし" % seq[:8]); L.close()


def B():
    print("B. 絵をタッチして止め，上を押しながら A で変身")
    for team in (0, 1):
        for i in range(3):
            load(nes, "s1_team%d" % team); c = int(nes.ram[0x7F0 + i]); L = Link("B%d%d" % (team, i)); L.run(18); roulette(); L.run(24 + 17 * i)
            L.tap_slot(i); n0 = len(L.hl); L.run(180)
            held = L.hl[n0 + 12:]; ok_hold = all(h == i + 1 for h in held)
            check(ok_hold and L.dbg["lock"] == i, "%s：3 秒間ずっと光ったまま（書き込み %d 回）「%s」" % (NAMES[c], len(L.writes) // 2, L.dbg["msg"]))
            L.run(6, "up"); L.run(6, "up", "a"); L.run(90)
            r = nes.ram
            check((r[0x18E] & 4) and r[0x56E] == i and r[0x1A5] >= 50 and r[0x7E6] == 0, "%s に変身：%s" % (NAMES[c], state()))      # 残りは 60 から．敵に当たると 5 減る
            check(L.dbg["tf"][c] == 1 and L.dbg["lock"] == -1, "下画面：変身の記録 %s，ロックは外れる" % L.dbg["tf"])
            if team == 0 or i == 1: L.picture()
            L.close()


def C():
    print("C. 先に予約しておく → 光り始めたらそこで止まる")
    load(nes, "s1_team0"); L = Link("C"); L.run(18); L.tap_slot(2); L.run(30)
    check(not L.writes and L.dbg["lock"] == 2, "光っていない間は書き込みなし「%s」" % L.dbg["msg"])
    roulette(); n0 = len(L.hl); L.run(180)
    check(all(h == 3 for h in L.hl[n0 + 14:]), "光り始めてから 0.25 秒以内にシモンで止まり，そのまま：%s" % state())
    L.tap_slot(2); L.run(120); seq = set(L.hl[-100:]); check(L.dbg["lock"] == -1 and len(seq) > 1, "もう一度タッチでロックを外すと，また順に光る %s" % sorted(seq)); L.close()


def D():
    print("D. 断る場面／残り時間／やられた記録")
    for st, name in (("map", "マップ"), ("csel", "キャラクター選択")):
        load(nes, st); L = Link("D"); L.run(18); L.tap_slot(0); L.run(12)
        check(not L.writes and L.dbg["lock"] == -1, "%s：書き込みなし「%s」" % (name, L.dbg["msg"])); L.close()
    load(nes, "s1_team0"); L = Link("D1"); L.run(18); roulette(); L.run(12); L.run(6, "up"); L.run(6, "up", "a"); L.run(60)
    L.picture(); log = [(0, int(nes.ram[0x1A5]))]
    for i in range(1, 4000):
        L.run(1); t = int(nes.ram[0x1A5])
        if t != log[-1][1]: log.append((i, t))
        if not (nes.ram[0x18E] & 4): break
    ones = [b[0] - a[0] for a, b in zip(log, log[1:]) if a[1] - b[1] == 1]; fives = sum(1 for a, b in zip(log, log[1:]) if a[1] - b[1] >= 5)
    check(ones and 55 <= sorted(ones)[len(ones) // 2] <= 65, "残り時間は約 60 コマ（1 秒）ごとに 1 減る（1 ずつ減った回数 %d，間隔の中央 %d コマ．敵に当たって 5 以上減った回数 %d）" % (len(ones), sorted(ones)[len(ones) // 2] if ones else 0, fives))
    L.run(30); check(nes.ram[0x1A5] == 0 and not (nes.ram[0x18E] & 4), "時間切れでリックルに戻る：%s" % state()); L.close()


if __name__ == "__main__":
    which = sys.argv[1] if len(sys.argv) > 1 else "ABCD"
    for k, f in (("A", A), ("B", B), ("C", C), ("D", D)):
        if k in which: f()
    print("\n結果：%s" % ("すべて OK" if not fails else "NG %d 件" % len(fails)))
    for f in fails: print("  NG:", f)
