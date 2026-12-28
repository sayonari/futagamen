"""通し試験：下画面のプログラム（dist の app.js）をエミュレータにつないで動かす（tools/harness.js．画面なし）．  python3 games/ninjaryu1/test_theme.py
6コマごとに実際の RAM の値を下画面へ渡し，下画面が出した書き込みを次のコマの前にゲームへ入れる．
1) 忍術を2つ手に入れる（アイテムを自機の位置に置いて，ゲーム自身に取らせる）→ 最初から持っている手裏剣と合わせて3つストックされる
2) 術を使った直後に，走りながらもう一方をタッチ → その忍術のアイテムが自機の位置に出て，ゲームが取る → 忍術が替わり，使える
3) 時間切れでやられる → 忍術は消えるがストックは残る．やられた回数が 1 増える
4) ストックをタッチ → 忍術が戻る"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib

G = gamelib.game(GID); PTS = gamelib.points(G); KEY = GID + "_ds"
from capture_items import give
A_ART, A_NP, A_LIVES = 0x9F, 0xCD, 0xC4
TIMEOUT = [(0xD0, 1), (0xCF, 1)]           # 残り時間を 1 にする書き込み
FIRST, SECOND = 1, 3                       # 火炎の術，真空斬り
TAP = {0: (32, 100), 1: (96, 100), 3: (224, 100)}  # ストックのボタンの位置
COST = {0: 10, 1: 8, 3: 10}
STATE = "play"; ACT = 0


class Harness:
    def __init__(self):
        self.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "?tab=0"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.p.stdout.readline().strip() == "ready"

    def send(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); r = json.loads(self.p.stdout.readline())
        assert not r["err"], r["err"]
        return r


def main():
    nes = nes_at(STATE); h = Harness(); writes = []

    def step(n=1, tap=None, pad=()):
        r = None
        for i in range(n):
            nes.pad = 0
            if pad: nes.hold(*pad)
            for k in range(6):                      # 書き込みは1コマに1バイトずつ入れる（いちばん遅い想定）
                if writes_q: nes.poke(*writes_q.pop(0))
                nes.run(1)
            ram = nes.ram
            r = h.send({"v": gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes()), "store": True})
            for a, v in r["w"]: writes_q.append((a, v)); writes.append((a, v))
            if tap and i == 0:
                r2 = h.send({"tap": list(tap)})
                for a, v in r2["w"]: writes_q.append((a, v)); writes.append((a, v))
                r["dbg"] = r2["dbg"]
        return json.loads(r["store"].get(KEY, "{}")), r["dbg"]

    def use():
        nes.hold("up"); nes.run(3); nes.hold("up", "b"); nes.run(4); nes.pad = 0; nes.run(2)

    writes_q = []
    step(3); nes.poke(A_NP, 40)
    give(nes, SECOND); step(4); give(nes, FIRST); s, d = step(4)
    print("1) ストック", s["stock"], "いまの忍術 $%02X" % nes.ram[A_ART]); assert sorted(s["stock"]) == [0, 1, 3] and nes.ram[A_ART] == FIRST
    # 2) 術を使った直後に，右へ走りながらタッチ（アイテムが自機の位置に出て，ゲームが取る）
    use()
    n0 = len(writes); s, d = step(1, tap=TAP[SECOND], pad=("right",)); waited = 0
    while nes.ram[A_ART] != SECOND and waited < 30: step(1, pad=("right",)); waited += 1
    step(3)
    print("2) 待った回数", waited, "書き込み", ["%04X=%02X" % w for w in writes[n0:]], "$9F=%02X" % nes.ram[A_ART])
    assert nes.ram[A_ART] == SECOND
    np0 = int(nes.ram[A_NP]); use(); step(4)
    print("   持ち替えたあと使う：忍力 %d → %d" % (np0, nes.ram[A_NP])); assert np0 - nes.ram[A_NP] == COST[SECOND]
    # 3) 時間切れ
    step(12); lives = int(nes.ram[A_LIVES])
    for a, v in TIMEOUT: nes.poke(a, v)
    s, d = step(130)
    print("3) 残機 %d → %d，やられたあとの忍術 $%02X，やられた回数 %s，ストック %s" % (lives, nes.ram[A_LIVES], nes.ram[A_ART], s["deaths"], s["stock"]))
    assert nes.ram[A_LIVES] == lives - 1 and s["deaths"][ACT] == 1 and sum(s["deaths"]) == 1 and len(s["stock"]) == 3
    # 4) ストックから別の忍術へ
    target = FIRST if nes.ram[A_ART] != FIRST else 0
    n0 = len(writes); step(1, tap=TAP[target]); step(8)
    print("4) タッチの書き込み", ["%04X=%02X" % w for w in writes[n0:]], "$9F=%02X" % nes.ram[A_ART])
    assert nes.ram[A_ART] == target
    nes.poke(A_NP, 40); use(); step(4); print("   使う：忍力 40 → %d" % nes.ram[A_NP]); assert 40 - nes.ram[A_NP] == COST[target]
    print("ok")


if __name__ == "__main__":
    main()
