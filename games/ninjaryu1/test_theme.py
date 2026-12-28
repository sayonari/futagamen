"""通し試験：下画面のプログラム（dist の app.js）をエミュレータにつないで動かす（tools/harness.js．画面なし）．  python3 games/ninjaryu1/test_theme.py
6コマごとに実際の RAM の値を下画面へ渡し，下画面が出した書き込みを次のコマの前にゲームへ入れる．
1) 忍術を2つ手に入れる（ゲームがアイテムを取ったときと同じ値を $C9 に入れる）→ 2つともストックされる
2) 手裏剣を投げた直後にもう一方をタッチ → 弾が消えるまで待ってから書き込みが出る → ゲームの忍術が替わり，使える
3) 時間切れでやられる → 忍術は消えるがストックは残る．やられた回数が 1 増える
4) ストックをタッチ → 忍術が戻る"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib

G = gamelib.game(GID); PTS = gamelib.points(G); KEY = GID + "_ds"
A_ART, A_BUSY, A_NP, A_LIVES = 0xC9, 0xC8, 0x64, 0x76
TIMEOUT = [(0x63, 1), (0x62, 2)]           # 残り時間を 1 にする書き込み
FIRST, SECOND = 0x81, 0x82                 # 手裏剣，風車手裏剣
TAP = {0x81: (40, 100), 0x82: (120, 100)}  # ストックのボタンの位置
STATE = "lv00"; ACT = 0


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
            nes.run(6); ram = nes.ram
            r = h.send({"v": gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes()), "store": True})
            for a, v in r["w"]: nes.poke(a, v); writes.append((a, v))
            if tap and i == 0:
                r2 = h.send({"tap": list(tap)})
                for a, v in r2["w"]: nes.poke(a, v); writes.append((a, v))
                r["dbg"] = r2["dbg"]
        return json.loads(r["store"].get(KEY, "{}")), r["dbg"]

    step(3)
    nes.poke(A_NP, 40)
    nes.poke(A_ART, SECOND); nes.poke(A_BUSY, 0); step(3)
    nes.poke(A_ART, FIRST); nes.poke(A_BUSY, 0); s, d = step(3)
    print("1) ストック", ["%02X" % x for x in s["stock"]]); assert sorted(s["stock"]) == sorted([FIRST, SECOND])
    # 2) 投げた直後にタッチ
    nes.hold("up"); nes.run(4); nes.hold("up", "b"); nes.run(4); nes.pad = 0; nes.run(2)
    assert nes.ram[A_BUSY], "弾が出ていない"
    n0 = len(writes); s, d = step(1, tap=TAP[SECOND]); waited = 0
    assert d["pending"] is not None and len(writes) == n0, "弾が残っているのに書いた"
    while nes.ram[A_ART] != SECOND and waited < 40: step(1); waited += 1
    print("2) 待った回数", waited, "書き込み", ["%04X=%02X" % w for w in writes[n0:]], "$C9=%02X $C8=%02X" % (nes.ram[A_ART], nes.ram[A_BUSY]))
    assert nes.ram[A_ART] == SECOND and writes[n0:] == [(A_ART, SECOND)]
    np0 = int(nes.ram[A_NP]); nes.hold("up"); nes.run(4); nes.hold("up", "b"); nes.run(4); nes.pad = 0; step(4)
    print("   持ち替えたあと使う：忍力 %d → %d" % (np0, nes.ram[A_NP])); assert nes.ram[A_NP] < np0
    # 3) 時間切れ
    step(8); lives = int(nes.ram[A_LIVES])
    for a, v in TIMEOUT: nes.poke(a, v)
    s, d = step(130)
    print("3) 残機 %d → %d，$C9=%02X，やられた回数 %s，ストック %s" % (lives, nes.ram[A_LIVES], nes.ram[A_ART], s["deaths"], ["%02X" % x for x in s["stock"]]))
    assert nes.ram[A_LIVES] == lives - 1 and s["deaths"][ACT] == 1 and sum(s["deaths"]) == 1 and len(s["stock"]) == 2
    # 4) ストックから戻す
    n0 = len(writes); step(1, tap=TAP[FIRST]); step(2)
    print("4) タッチの書き込み", ["%04X=%02X" % w for w in writes[n0:]], "$C9=%02X" % nes.ram[A_ART])
    assert nes.ram[A_ART] == FIRST
    print("ok")


if __name__ == "__main__":
    main()
