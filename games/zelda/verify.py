"""確認用：エミュレータで実際に動かした RAM の値を 2画面目に流して撮る／2画面目が書こうとした値をエミュレータへ入れて確かめる．
  python3 games/zelda/verify.py play    … 実際に歩いた記録（洞窟・地上の移動・迷宮1）を流して4タブを撮る → .cache/zelda/shots/real_*.png
  python3 games/zelda/verify.py write   … B の道具の持ち替え：下画面のタッチ → 書き込み内容 → nes.poke → B を押して画面で確認 → .cache/zelda/shots/write_check.png
先に python3 tools/build.py zelda を実行しておく．"""
import json, sys
from zl import *
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib, shot as shotmod

G = gamelib.game("zelda"); PTS = gamelib.points(G); SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)


def values(nes):
    ram = nes.ram
    return gamelib.decode(PTS, lambda a, n: ram[a:a + n])


class Rec:
    """約 0.1 秒（6 コマ）ごとの値を，変わった分だけ記録する"""
    def __init__(self, nes): self.nes = nes; self.steps = []; self.last = {}

    def run(self, n, *buttons):
        if buttons: self.nes.hold(*buttons)
        for i in range(n):
            self.nes.run(1)
            if self.nes.frames % 6 == 0:
                v = values(self.nes); d = {k: x for k, x in v.items() if self.last.get(k) != x}
                self.last = v; self.steps.append({"v": d, "wait": 1})
        self.nes.pad = 0


def play():
    nes = start_state(); rec = Rec(nes); shots = []

    def until(cond, what, *buttons, n=600):
        for _ in range(n // 6):
            rec.run(6, *buttons)
            if cond(nes.ram): rec.run(30); return
        nes.screenshot(os.path.join(SH, "fail.png"), 1)
        raise AssertionError(what + " にならない（mode=%d level=%d room=%02X）" % (nes.ram[0x12], nes.ram[0x10], nes.ram[0xEB]))

    def place(x, y):        # リンクを置き直す．マス目の途中で置くと画面の端で止まるので，マス内のずれ（$0394）も消す
        nes.poke(0x70, x); nes.poke(0x84, y); nes.poke(0x394, 0)

    def at(room, level=0): return lambda r: r[0x12] == 5 and r[0xEB] == room and r[0x10] == level
    # 出発点の洞窟で剣をもらう
    place(0x40, 0x5D); until(lambda r: r[0x12] == 11, "洞窟", "up")
    rec.run(60); place(0x78, 0x9D); until(lambda r: r[0x657] == 1, "剣", "up"); rec.run(150)
    shots.append(nes.frame.copy())
    until(at(0x77), "洞窟の外", "down")
    # 左へ1画面，戻って上へ1画面，また戻る
    place(0x08, 0x8D); until(at(0x76), "左の画面", "left")
    until(at(0x77), "出発点", "right")
    place(0x78, 0x45); until(at(0x67), "上の画面", "up")
    shots.append(nes.frame.copy())
    until(at(0x77), "出発点", "down")
    # 迷宮1の入口の画面へ（解析用の近道：画面番号を書いて右端から歩いて入る）→ 入口へ
    nes.poke(0xEB, 0x36); place(0xF0, 0x8D); until(at(0x37), "迷宮1の入口の画面", "right")
    place(0x70, 0x7D); until(at(0x73, 1), "迷宮1", "up")
    # 迷宮1：左の部屋 → 戻る → 右の部屋 → 戻る → 左の部屋でやられる
    place(0x28, 0x8D); until(at(0x72, 1), "左の部屋", "left")
    place(0xD8, 0x8D); until(at(0x73, 1), "最初の部屋", "right")
    place(0xD8, 0x8D); until(at(0x74, 1), "右の部屋", "right")
    shots.append(nes.frame.copy())
    place(0x18, 0x8D); until(at(0x73, 1), "最初の部屋", "left")
    place(0x28, 0x8D); until(at(0x72, 1), "左の部屋", "left")
    nes.poke(0x66F, 0x20); nes.poke(0x670, 1); place(0x78, 0x8D)
    until(lambda r: r[0x12] == 17, "やられる", n=6000)
    shots.append(nes.frame.copy())
    montage(shots, 4, os.path.join("shots", "real_game.png"))
    v = values(nes)
    print("最後の値:", {k: v[k] for k in ("mode", "level", "room", "sword", "hearts", "deaths0", "bsel")}, "記録した段数", len(rec.steps))
    data = json.dumps(rec.steps, separators=(",", ":"))
    for tab, name in enumerate(["map", "level", "item", "record"]):
        r = shotmod.shot("zelda", os.path.join(SH, "real_%s.png" % name), "tab=%d" % tab, data)
        if r and r["errors"]: print(r["errors"])


def write():
    nes = start_state()
    for a, v in [(0x657, 1), (0x658, 4), (0x659, 1), (0x65A, 1), (0x65B, 1), (0x65C, 1), (0x65D, 1), (0x65E, 1), (0x65F, 1), (0x674, 1), (0x66D, 50)]: nes.poke(a, v)
    nes.run(10); S = nes.save_state(); v = values(nes); frames = []
    # 道具タブの各マスの中心（app.js の配置と同じ）
    for i, slot in enumerate([0, 1, 2, 4, 5, 6, 7, 8]):
        x, y = 10 + (i & 3) * 58 + 27, 24 + (i >> 2) * 55 + 25
        r = shotmod.shot("zelda", os.path.join(SH, "write_tap%d.png" % slot), "tab=2", json.dumps([{"v": v}, {"v": {}}, {"tap": [x, y]}]))
        nes.load_state(S); nes.run(1)
        for addr, val in r["writes"]: nes.poke(addr, val)
        nes.run(10); a = nes.frame.copy(); nes.press("b", 3, 16); b = nes.frame.copy()
        print("マス %d → 書き込み %s → $0656=%d" % (slot, " ".join("%04X=%02X" % (x_, y_) for x_, y_ in r["writes"]), nes.ram[0x656]))
        assert r["writes"] == [[0x656, slot]]
        frames.append(np.concatenate([a[:64], b[64:]]))
    # 地図・迷宮の下に並ぶ道具袋からも同じように持ち替えられる
    for tab in (0, 1):
        for i, slot in enumerate([0, 1, 2, 4, 5, 6, 7, 8]):
            r = shotmod.shot("zelda", os.path.join(SH, "write_belt.png"), "tab=%d" % tab, json.dumps([{"v": v}, {"v": {}}, {"tap": [5 + i * 39 + 18, 180]}]))
            assert r["writes"] == [[0x656, slot]], (tab, slot, r["writes"])
    print("地図・迷宮の画面の道具袋からの持ち替え 16 通り 一致")
    # 持っていない道具は選べない（書き込みが出ない）
    v2 = dict(v); v2["candle"] = 0
    r = shotmod.shot("zelda", os.path.join(SH, "write_notowned.png"), "tab=2", json.dumps([{"v": v2}, {"v": {}}, {"tap": [10 + 3 * 58 + 27, 49]}]))
    print("持っていない道具をタッチ → 書き込み", r["writes"]); assert r["writes"] == []
    montage(frames, 4, os.path.join("shots", "write_check.png"))


if __name__ == "__main__":
    {"play": play, "write": write}[sys.argv[1]]()
