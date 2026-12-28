"""確認用：番地を確かめ，主な画面を撮る → .cache/kage/shots/   （先に python3 tools/build.py kage）
実際に動かしたゲームの値を流す：開始直後 → 忍術（B 長押し）→ 敵に当たる．"""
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
    """電源投入 → タイトル → 1 人用 → ハヤテ → ステージ 1-1 で操作できる状態"""
    nes = Nes(game=GID); nes.run(480); nes.press("start", 5, 100); nes.press("start", 5, 100); nes.run(780); save(nes, "play"); return nes


if __name__ == "__main__":
    nes = boot(); S = nes.save_state(); v0 = vals(nes); print("開始直後", v0)
    # 忍術：体力 16・9・8 で B を 300 コマ押して離す
    for hp in (16, 9, 8):
        nes.load_state(S); nes.run(1); nes.poke(0x6F0, hp); nes.hold("b"); nes.run(300); nes.pad = 0; nes.run(60)
        print("体力 %d で B 長押し → %d" % (hp, nes.ram[0x6F0]))
    # 飛び道具：$0662 に 5 を入れて B → 4 に減る
    nes.load_state(S); nes.run(1); nes.poke(0x662, 5); nes.run(10); nes.press("b", 3, 20); print("飛び道具 5 → B →", nes.ram[0x662])
    # 実プレイ：忍術を使い，そのあと右へ歩いて敵に当たる
    nes.load_state(S); seq = [vals(nes)]; nes.hold("b")
    for f in range(360):
        if f == 300: nes.pad = 0
        nes.run(1)
        if f % 30 == 29: seq.append(vals(nes))
    go("main_start", "tab=0&streak=75", [{"v": v0}]); go("main_ninjutsu", "tab=0&streak=75", [{"v": v} for v in seq]); go("main_after", "tab=0&streak=81", [{"v": v} for v in seq] + [{"wait": 900}])
    nes.hold("right")
    for f in range(1500):
        nes.run(1)
        if f % 15 == 14: seq.append(vals(nes))
    nes.pad = 0; print("歩いたあと", seq[-1]); nes.screenshot(os.path.join(SH, "game.png"), 1)
    go("main_hit", "tab=0&streak=12", [{"v": v} for v in seq]); go("record_real", "tab=1&streak=12", [{"v": v} for v in seq])
    go("main_sub", "tab=0&streak=200", [{"v": {"hp": 12, "sub": 20}}], {"deaths": 3, "hits": 41, "nin": 2, "best": 185, "heal": 6})
    go("record_reset", "tab=1&streak=30", [{"v": {"hp": 12, "sub": 20}}, {"tap": [250, 198]}], {"deaths": 3, "hits": 41, "nin": 2, "best": 185, "heal": 6})
