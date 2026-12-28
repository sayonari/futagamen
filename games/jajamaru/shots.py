"""確認用：主な画面を撮る → .cache/jajamaru/shots/   （先に python3 tools/build.py jajamaru）
実際に動かしたゲームの値を流す：開始直後 → 自動操作でしばらく遊ぶ（敵を倒す・やられる）．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from gl import *
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game(GID); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({GID + "_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot(GID, os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


def boot():
    nes = Nes(game=GID); nes.run(480); nes.press("start", 5, 100); nes.press("start", 5, 100); nes.run(780); save(nes, "play"); return nes


if __name__ == "__main__":
    nes = boot(); seq = [vals(nes)]; print("開始直後", seq[0])
    for i in range(3600):                    # 左右に動きながら跳ぶ・手裏剣を投げる
        b = ["right" if (i // 240) % 2 == 0 else "left"] + (["a"] if i % 70 < 12 else []) + (["b"] if i % 10 < 3 else [])
        nes.hold(*b); nes.run(1)
        if i % 30 == 29: seq.append(vals(nes))
    nes.pad = 0; print("遊んだあと", seq[-1]); nes.screenshot(os.path.join(SH, "game.png"), 1)
    steps = [{"v": v} for v in seq]
    go("main_start", "tab=0", steps[:1]); go("main_real", "tab=0", steps); go("record_real", "tab=1", steps)
    v = dict(seq[-1], scene=6, items=7, petals=3, time=25)
    go("main_full", "tab=0", [{"v": dict(v, items=3, petals=2)}, {"v": v}]); go("record_store", "tab=1", [{"v": v}], {"deaths": {"0": 1, "3": 4, "6": 2}, "seen": {"0": 1, "1": 1, "2": 1, "3": 1, "4": 1, "5": 1, "6": 1}, "total": 7, "far": 6, "petals": 5, "items": [1, 2, 0, 3], "bonus": 1})
