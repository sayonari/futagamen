"""確認用：主な画面を撮る → .cache/adventureisland/shots/  （先に python3 tools/build.py adventureisland）
実際に動かしたゲームの RAM の値を流す：開始直後 → 自動操作で進めて石斧を取る → スケボー（書き込みで再現）→ 体力切れでやられる．"""
import json, os, pickle, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from al import *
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
    nes = Nes(game=GID); nes.run(360); nes.press("start", 5, 60); nes.run(420); save(nes, "start"); return nes


if __name__ == "__main__":
    nes = boot(); seq = [vals(nes)]
    for i in range(1800):                       # 右へ走りながら跳ぶ・投げる（途中で1回やられ，そのあと最初の卵から石斧を取る）
        nes.hold(*(["right"] + (["a"] if i % 50 < 14 else []) + (["b"] if i % 12 < 3 else []))); nes.run(1)
        if i % 30 == 29: seq.append(vals(nes))
    nes.pad = 0; print("実プレイの値", seq[-1]); nes.screenshot(os.path.join(SH, "game_axe.png"), 1)
    steps = [{"v": v} for v in seq]
    go("main_start", "tab=0", steps[:2]); go("main_axe", "tab=0", steps); go("record_real", "tab=1", steps)
    nes.poke(0x6E, 1); nes.run(30); s2 = steps + [{"v": vals(nes)}]; nes.screenshot(os.path.join(SH, "game_skate.png"), 1)
    go("main_skate", "tab=0", s2)
    nes.poke(0x6E, 0); nes.poke(0x76, 1); nes.run(200); s3 = s2 + [{"v": vals(nes)}]
    go("main_low", "tab=0", s3)
    for f in range(900):
        nes.run(1)
        if f % 30 == 0: s3.append({"v": vals(nes)})
    print("体力切れのあと", vals(nes)); go("main_dead", "tab=0", s3); go("record_dead", "tab=1", s3)
    go("tips_hidden", "tab=2&tips=0", steps[:1]); go("tips_shown", "tab=2&tips=0", steps[:1] + [{"tap": [270, 30]}])
    store = {"deaths": {"1-1": 3, "1-2": 1, "2-4": 7}, "clear": {"1-1": 1, "1-2": 1, "1-3": 1, "1-4": 1, "2-1": 1}, "seen": {"1-1": 1, "1-2": 1, "1-3": 1, "1-4": 1, "2-1": 1, "2-2": 1, "2-4": 1}, "total": 11, "far": 7, "tips": 0}
    v = dict(seq[-1]); v.update({"area": 1, "round": 3, "weapon": 2, "energy": 14})
    go("record_store", "tab=1", [{"v": v}], store); go("main_fire", "tab=0", [{"v": v}], store)
    go("record_reset", "tab=1", [{"v": v}, {"tap": [250, 198]}], store)
