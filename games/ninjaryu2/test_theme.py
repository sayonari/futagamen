"""通し試験：下画面のプログラム（dist の app.js）をエミュレータにつないで動かす（tools/harness.js．画面なし）．  python3 games/ninjaryu1/test_theme.py
6コマごとに実際の RAM の値を下画面へ渡し，下画面が出した書き込みを次のコマの前にゲームへ入れる．
1) 忍術を2つ手に入れる（アイテムを自機の位置に置いて，ゲーム自身に取らせる）→ 最初から持っている手裏剣と合わせて3つストックされる
2) 手裏剣を投げた直後にもう一方をタッチ → 弾が消えるまで待ってから書き込みが出る → ゲームの忍術が替わり，使える
3) 時間切れでやられる → 忍術は消えるがストックは残る．やられた回数が 1 増える
4) ストックをタッチ → 忍術が戻る"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib

G = gamelib.game(GID); PTS = gamelib.points(G); KEY = GID + "_ds"
from capture_items import give
A_ART, A_BUSY, A_NP, A_LIVES, A_HUD = 0x7D, 0x49, 0xAE, 0xA5, 0x463
TIMEOUT = [(0xB1, 1), (0xB0, 1)]           # 残り時間を 1 にする書き込み
FIRST, SECOND = 1, 2                       # 風車手裏剣，火炎の術
TAP = {0: (32, 100), 1: (96, 100), 2: (160, 100)}  # ストックのボタンの位置
COST = {0: 5, 1: 10, 2: 8}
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
    print("1) ストック", s["stock"], "いまの忍術 $%02X" % nes.ram[A_ART]); assert sorted(s["stock"]) == [0, 1, 2] and nes.ram[A_ART] == FIRST
    # 2) 使った直後にタッチ
    use(); assert nes.ram[A_BUSY] & 7, "弾が出ていない"
    n0 = len(writes); s, d = step(1, tap=TAP[SECOND]); waited = 0
    assert d["pending"] is not None and len(writes) == n0, "弾が残っているのに書いた"
    while (nes.ram[A_ART] != SECOND or writes_q) and waited < 80: step(1); waited += 1
    step(2)
    print("2) 待った回数", waited, "書き込み %d バイト" % (len(writes) - n0), "$7D=%02X 画面上部の絵の動き $0463=%02X $49=%02X" % (nes.ram[A_ART], nes.ram[A_HUD], nes.ram[A_BUSY]))
    assert nes.ram[A_ART] == SECOND and nes.ram[A_HUD] == 0x10 + SECOND and len(writes) - n0 == 25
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
    print("4) タッチの書き込み %d バイト $7D=%02X $0463=%02X" % (len(writes) - n0, nes.ram[A_ART], nes.ram[A_HUD]))
    assert nes.ram[A_ART] == target and nes.ram[A_HUD] == 0x10 + target
    np0 = int(nes.ram[A_NP]); nes.poke(A_NP, 40); use(); step(4); print("   使う：忍力 40 → %d" % nes.ram[A_NP]); assert 40 - nes.ram[A_NP] == COST[target]
    print("ok")


if __name__ == "__main__":
    main()
