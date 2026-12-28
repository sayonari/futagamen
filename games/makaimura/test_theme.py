"""下画面のプログラム（dist の app.js）に，実際のゲームの値を流して記録が正しく付くかを見る（tools/harness.js を使う．画面なし）．
  python3 games/makaimura/test_theme.py
1) 右へ歩いてゾンビに当たる → 鎧なしになる（下画面の中の判定は画面で確認ずみ．ここでは残機と記録を見る）
2) そのまま時間切れでやられる → ステージ1 のやられた回数が 1，やられた場所が 1 つ，歩いたマスが記録される"""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ml import *
import gamelib

G = gamelib.game(GID); PTS = gamelib.points(G)


class Harness:
    def __init__(self):
        self.p = subprocess.Popen(["node", os.path.join(ROOT, "tools", "harness.js"), G["theme_dist"], "?tab=0"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.p.stdout.readline().strip() == "ready"

    def send(self, m):
        self.p.stdin.write(json.dumps(m) + "\n"); self.p.stdin.flush(); return json.loads(self.p.stdout.readline())


def vals(nes):
    ram = nes.ram; return gamelib.decode(PTS, lambda a, s: ram[a:a + s].tobytes())


if __name__ == "__main__":
    nes = nes_at("t1"); h = Harness(); r = None
    nes.hold("right")
    for i in range(25): nes.run(6); r = h.send({"v": vals(nes)})
    nes.pad = 0; nes.poke(0x6F6, 0); nes.poke(0x6FA, 0); nes.poke(0x6FC, 1)
    for i in range(160): nes.run(6); r = h.send({"v": vals(nes), "store": True})
    assert not r["err"], r["err"]
    s = json.loads(r["store"]["makaimura_ds"])
    print("やられた回数", s["deaths"], "やられた場所", s["spots"], "歩いたマス", s["seen"], "残機 $719 =", nes.ram[0x719])
    assert s["deaths"] == [1, 0, 0, 0, 0, 0, 0] and len(s["spots"]["s0"]) == 1 and "0,0" in s["seen"]["s0"]
    # タッチで短剣へ → 書き込みが出て，実際に入れると替わる
    r = h.send({"tap": [2 + 63 + 30, 50]})
    print("タッチ（短剣）の書き込み", r["w"])
    assert r["w"] == [[0x553, 0], [0xC5, 0x42], [0x53A, 0x42]]
    print("ok")
