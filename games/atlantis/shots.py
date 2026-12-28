"""確認用：主な画面を全部撮る → .cache/atlantis/shots/  （先に python3 tools/build.py atlantis）
  python3 games/atlantis/shots.py
実際に動かしたゲームの RAM の値を順に流す．ゾーン移動は，入口番号（$0196）を書き換えてゲームのゾーン移動の処理を通したもの
（扉に入ったときと同じ値の変わり方をする．扉そのものは開けていない）．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_ = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT_, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from verify import *
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game("atlantis"); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({"atlantis_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot("atlantis", os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


if __name__ == "__main__":
    D, T = doors()
    nes = Nes(game="atlantis"); nes.run(300); title = vals(nes)                       # タイトル画面
    nes.run(1500); demo = vals(nes)                                                   # デモ
    nes.load_state(pickle.load(open(os.path.join(C, "start.pkl"), "rb"))); nes.run(1)
    seq = [title, vals(nes)]
    # 1 面 → 2 面 → 3 面 → 4 面 → 7 面 → 8 面（表の行き先の入口へ順に移る）
    for e in (0x12, 0x14, 0x49, 0x1C, 0x04):
        nes.poke(0x196, e); nes.poke(0x1C2, 0xFF); nes.run(60); seq.append(vals(nes))     # ゾーン名の画面
        for f in range(400):
            nes.run(1)
            if nes.ram[0x148] == 0: break
        nes.run(30); seq.append(vals(nes))
    steps = [{"v": v} for v in seq]
    print("実プレイの最後の値", {k: seq[-1][k] for k in ("zone", "entry", "lives", "t0", "t1", "t2", "chests", "demo", "p5", "p9", "pa", "pb")})
    for h in (1, 0):
        go("zone_h%d" % h, "tab=0&hide=%d" % h, steps); go("map_h%d" % h, "tab=1&hide=%d" % h, steps)
    go("zone_reveal", "tab=0&hide=1", steps + [{"tap": [160, 150]}])
    go("map_sel", "tab=1&hide=1", steps + [{"tap": [5 + 0 * 31 + 15, 23 + 7]}])                 # 1 面を選ぶ（記録では戻れない）
    go("map_sel_rom", "tab=1&hide=0", steps + [{"tap": [5 + 9 * 31 + 15, 23 + 9 * 14 + 7]}])    # FINAL までの道順（ヒントあり）
    go("map_sel_back", "tab=1&hide=0", steps + [{"tap": [5 + 0 * 31 + 15, 23 + 7]}])
    go("item_none", "tab=2", steps); go("record1", "tab=3", steps)
    # やられた（実機：時間切れ）
    d = [vals(nes)]; nes.poke(0x1D0, 0); nes.poke(0x1D1, 0); nes.poke(0x1D2, 1)
    for f in range(900):
        nes.run(1)
        if nes.ram[0x194] != d[0]["lives"]: break
    nes.run(300); d.append(vals(nes))
    go("death_zone", "tab=0&hide=1", steps + [{"v": v} for v in d]); go("death_record", "tab=3", steps + [{"v": v} for v in d]); go("death_map", "tab=1", steps + [{"v": v} for v in d])
    # アイテムを持った状態（印を書き換えた実機の値）
    for k in (0, 4, 5, 7): nes.poke(0x450 + k, 0xFF)
    nes.run(10); it = vals(nes)
    go("item_some", "tab=2&hide=0", steps + [{"v": it}, {"tap": [6 + 6 * 39 + 18, 60]}]); go("item_lamp", "tab=2&hide=1", steps + [{"v": it}, {"tap": [20, 60]}])
    # 記録がたまった状態
    edges = {}
    for a, b, n in ((0, 1, 5), (1, 2, 3), (2, 3, 2), (3, 6, 2), (6, 7, 1), (7, 9, 1), (1, 8, 1), (8, 7, 1), (0, 10, 2), (10, 51, 1), (3, 24, 1), (24, 36, 1), (36, 41, 1), (7, 14, 1), (14, 19, 1), (19, 20, 1), (2, 5, 1)): edges["%d>%d" % (a, b)] = n
    store = {"hide": True, "seen": {str(n): 1 for n in (0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 14, 19, 20, 24, 36, 41, 51)}, "edges": edges,
             "deaths": {"0": 2, "3": 5, "7": 1, "41": 3, "24": 2, "19": 4}, "from": {"7": 6, "6": 3}, "total": 17, "top": 52}
    last = [{"v": seq[-1]}, {"v": {}}]
    go("full_zone", "tab=0", last, store); go("full_map", "tab=1", last, store); go("full_map_sel", "tab=1", last + [{"tap": [5 + 0 * 31 + 15, 23 + 2 * 14 + 7]}], store)
    go("full_record", "tab=3", last, store); go("full_reset1", "tab=3", last + [{"tap": [270, 200]}], store); go("full_reset2", "tab=3", last + [{"tap": [270, 200]}, {"tap": [270, 200]}], store)
    go("full_map_hint", "tab=1&hide=0", last, store)
    # FINAL・裏 FINAL・BLACK HOLE の手前・タイトル・デモ
    for nm, e in (("final", 0x78), ("ura", 0xE8), ("z69", 0x0D), ("z20", 0xE9), ("z99", 0x73)):
        nes.load_state(pickle.load(open(os.path.join(C, "start.pkl"), "rb"))); nes.run(1); warp(nes, e); v = vals(nes)
        go("zone_%s" % nm, "tab=0&hide=0", [{"v": v}, {"v": {}}]); go("map_%s" % nm, "tab=1&hide=0", [{"v": v}, {"v": {}}])
    go("title", "tab=0", [{"v": title}]); go("title_map", "tab=1", [{"v": title}]); go("demo", "tab=0", [{"v": demo}])
