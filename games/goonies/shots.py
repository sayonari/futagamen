"""確認用：主な画面を全部撮る → .cache/goonies/shots/  （先に python3 tools/build.py goonies）
  python3 games/goonies/shots.py
実際に動かしたゲームの RAM の値（開始直後，爆弾で牢屋を開けてなかまを助けた後，ステージ3 に置いた状態）を流す．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from gl import *
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game("goonies"); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({"goonies_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot("goonies", os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


if __name__ == "__main__":
    nes = start_state(); S = nes.save_state()
    v0 = vals(nes)
    # 実プレイ：爆弾を持たせ，目の前の牢屋を爆破してなかまを助ける → 右へ歩く
    seq = [dict(v0)]
    nes.poke(0x5F3, 1); nes.hold("right"); nes.run(12); nes.pad = 0; nes.run(5)
    nes.hold("down", "b"); nes.run(6); nes.pad = 0; nes.run(10); nes.hold("left"); nes.run(40); nes.pad = 0; nes.run(200)
    nes.hold("right"); nes.run(45); nes.pad = 0; nes.run(60); seq.append(vals(nes))
    nes.hold("right"); nes.run(120); nes.pad = 0; nes.run(5); seq.append(vals(nes))
    steps = [{"v": v} for v in seq]
    print("実プレイの値", {k: seq[-1][k] for k in ("mode", "area", "page", "scroll", "px", "py", "life", "lives", "goonies", "keys", "bombs", "t0", "t1", "s0", "s1", "s2")})
    go("map_real_all", "tab=0&hide=1", steps)
    go("map_real_near", "tab=0&zoom=1&hide=1", steps)
    go("map_real_hint", "tab=0&hide=0", steps)
    go("map_real_near_hint", "tab=0&zoom=1&hide=0", steps)
    go("item_real", "tab=1", steps)
    go("hint_real_hidden", "tab=2&hide=1", steps)
    go("hint_real_reveal", "tab=2&hide=1", steps + [{"tap": [160, 100]}])
    go("hint_real_shown", "tab=2&hide=1", steps + [{"tap": [270, 30]}])
    go("record_real", "tab=3", steps)
    # ステージ3（エリア4）の裏側に置いた状態（ページを書き換えて描き直させた実機の値）
    nes.load_state(S); nes.run(1); nes.poke(0x80, 0x8A); nes.poke(0x81, 0); nes.poke(0x01, 0); nes.poke(0x00, 4); nes.run(200)
    v3 = vals(nes); v3.update({"items": 0x15, "keys": 2, "goonies": 2, "dia": 13, "bombs": 2, "sling": 37, "fdia": 0x29, "life": 9})
    store = {"hide": False, "seen": {"1": {"106": 1, "107": 1, "108": 1}, "4": {"36": 1, "37": 1, "45": 1, "46": 1, "47": 1, "136": 1, "137": 1, "138": 1}},
             "dead": {"4": [[700, 300], [300, 1100], [900, 1000]], "1": [[400, 150]]}, "deaths": {"1": 1, "4": 3, "2": 2}, "clear": {"1": 2, "2": 1, "3": 1},
             "best": {"1": 131, "2": 204, "3": 77}, "rescued": {"1": 1, "2": 1}, "total": 6}
    s3 = [{"v": v3}, {"v": {}}]
    go("map_st3_all", "tab=0", s3, store)
    go("map_st3_near", "tab=0", s3 + [{"tap": [100, 100]}], store)
    go("item_st3", "tab=1", s3 + [{"tap": [6 + 2 * 44 + 20, 150]}], store)
    go("hint_st3", "tab=2", s3, store)
    go("record_st3", "tab=3", s3, store)
    go("record_reset1", "tab=3", s3 + [{"tap": [270, 200]}], store)
    go("record_reset2", "tab=3", s3 + [{"tap": [270, 200]}, {"tap": [270, 200]}], store)
    # やられた（残り人数が減る）→ 記録に入るか
    dead = dict(seq[-1]); dead["lives"] = seq[-1]["lives"] - 1
    go("record_death", "tab=3", steps + [{"v": dead}])
    # 鍵 3 本で出口を開ける（実機：鍵を 3 本にして出口の鍵穴に重ねる）→ クリアの記録
    nes.load_state(S); nes.run(1); nes.poke(0x5DF, 3); nes.poke(0x471, 0x54); nes.poke(0x461, 0xA0); ex = [vals(nes)]
    for _ in range(4): nes.run(6); ex.append(vals(nes))
    nes.run(700); ex.append(vals(nes))
    print("出口", [(e["keys"], e["exit"], e["t1"], e["t0"]) for e in ex])
    go("record_clear", "tab=3", [{"v": e} for e in ex])
    # ステージ5（パチンコで出す）・2周目・タイトル
    for a, pg, nm in ((7, 0xBA, "st5"), (2, 0x15, "st2"), (5, 0x3F, "st4"), (9, 0x62, "st6"), (3, 0x19, "warp")):
        nes.load_state(S); nes.run(1); nes.poke(0x80, pg); nes.poke(0x81, 0); nes.poke(0x01, 0); nes.poke(0x00, 4); nes.run(200)
        v = vals(nes); assert v["area"] == a, (a, v["area"])
        go("map_%s_hint" % nm, "tab=0&hide=0", [{"v": v}, {"v": {}}])
        go("hint_%s" % nm, "tab=2&hide=0", [{"v": v}, {"v": {}}])
    v = vals(nes); v["loop"] = 1
    go("hint_loop2", "tab=2&hide=0", [{"v": v}, {"v": {}}])
    go("title", "tab=0", [{"v": {"mode": 0}}])
    go("title_hint", "tab=2", [{"v": {"mode": 0}}])
