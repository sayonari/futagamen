"""確認用：主な画面を撮り，武器のタッチ切りかえを実機（エミュレータ）で確かめる → .cache/dracula/shots/
  python3 games/dracula/shots.py   （先に python3 tools/build.py dracula）
切りかえの確認：下画面が書こうとした内容（shot.py が表示する番地と値）をそのまま poke し，ため撃ちで弾が変わるのを画面で見る．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from dk import *
from PIL import Image
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game(GID); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({GID + "_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot(GID, os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"]); return r["writes"]


def boot():
    """電源投入 → タイトル → 「さいしょからスタート」→ 棺おけから出て操作できる状態"""
    nes = Nes(game=GID); nes.run(600); nes.press("start", 5, 100); nes.press("start", 5, 100); nes.press("a", 5, 60); nes.run(1200)
    for i in range(6): nes.press("a", 5, 115)
    nes.run(840); save(nes, "start"); return nes


if __name__ == "__main__":
    nes = boot(); S = nes.save_state(); v0 = vals(nes); print("開始直後の値", v0)
    go("main_start", "tab=0", [{"v": v0}])
    go("main_notowned", "tab=0", [{"v": v0}, {"tap": [10 + 101 + 40, 100]}])          # ステージ1でホーミングをタッチ → 断る
    # ステージ5 の値（面番号を書いた実機の値）でタッチ切りかえ：ホーミング，さくれつ，コーモリ，れいとう
    nes.poke(0x3C, 4); v4 = vals(nes); strips = []
    for k, name in ((1, "homing"), (2, "bomb"), (3, "bat"), (4, "ice")):
        w = go("main_tap_" + name, "tab=0", [{"v": v4}, {"tap": [10 + (k % 3) * 101 + 40, 90 + (k // 3) * 34 + 10]}])
        nes.load_state(S); nes.run(1)
        for a, val in w: nes.poke(a, val)                     # 下画面が書こうとした内容をそのまま入れる
        nes.run(10); nes.hold("b"); nes.run(100); nes.pad = 0; nes.run(14)
        strips.append(nes.frame[96:236].copy()); print("  書き込み後 $AC =", nes.ram[0xAC])
        if k == 1: v_after = vals(nes); go("main_after_homing", "tab=0", [{"v": v4}, {"v": dict(v4, weapon=v_after["weapon"])}])
    Image.fromarray(np.concatenate(strips, axis=1)).save(os.path.join(SH, "game_weapons.png"))
    go("main_hp1", "tab=0", [{"v": dict(v0, hp=1, hpmax=5, stage=2, weapon=3)}])
    dead = dict(v0, lives=v0["lives"] - 1)
    go("record_death", "tab=1", [{"v": v0}, {"v": dead}])
    go("record_store", "tab=1", [{"v": dict(v0, stage=4)}], {"deaths": {"0": 2, "1": 5, "3": 1}, "seen": {"0": 1, "1": 1, "2": 1, "3": 1, "4": 1}, "total": 8, "far": 4, "switches": 12})
    go("main_menu", "tab=0", [{"v": dict(v0, mode=4)}, {"tap": [50, 100]}])
