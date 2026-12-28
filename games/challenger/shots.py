"""確認用：主な画面を全部撮る → .cache/challenger/shots/  （先に python3 tools/build.py challenger）
  python3 games/challenger/shots.py
実際に動かしたゲームの RAM の値を順に流す：シーン1 → シーン2 で歩く → 洞窟 0 に歩いて入る → キーワードを取る → 出口 → シーン2．"""
import json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT_ = os.path.join(HERE, "..", "..")
sys.path.insert(0, os.path.join(ROOT_, "tools")); sys.path.insert(0, HERE)
import shot as shotmod, gamelib
from verify import *
SH = os.path.join(C, "shots"); os.makedirs(SH, exist_ok=True)
G = gamelib.game("challenger"); PTS = gamelib.points(G)


def vals(nes):
    r = nes.ram
    return gamelib.decode(PTS, lambda a, n: bytes(r[a:a + n]))


def go(name, query, steps, store=None):
    q = query + ("&store=" + urllib.parse.quote(json.dumps({"challenger_ds": store}, separators=(",", ":"))) if store else "")
    r = shotmod.shot("challenger", os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])


if __name__ == "__main__":
    nes = start_state(); seq = [vals(nes)]                       # シーン1
    s1 = [{"v": seq[0]}, {"v": {}}]
    nes.load_state(pickle.load(open(os.path.join(C, "scene2.pkl"), "rb"))); assert live(nes.ram); S = nes.save_state()     # 主ループの途中のコマ（goto が使える）
    seq.append(vals(nes))
    for b, n in (("left", 60), ("up", 60), ("left", 200), ("up", 200)): walk(nes, b, n); nes.poke(0xA9, 16); seq.append(vals(nes))     # 敵に当たって倒れないよう体力だけ戻す
    walked = [{"v": v} for v in seq]
    x, y = ENT[0]; goto(nes, S, x, y + 40, hide=False); seq.append(vals(nes)); walk(nes, "up", 150); nes.run(300); seq.append(vals(nes))
    incave = [{"v": v} for v in seq]
    for f in range(40): nes.poke(0x8F, 24); nes.poke(0x91, 112); nes.poke(0x85, 99); nes.run(1)
    seq.append(vals(nes))
    for f in range(1500):
        if f < 200: nes.poke(0x8F, 0xEC); nes.poke(0x91, 0x70)
        nes.run(1)
        if nes.ram[0xB4] == 0x10 and f > 50: break
    nes.run(100); seq.append(vals(nes))
    after = [{"v": v} for v in seq]
    print("実プレイの最後の値", {k: seq[-1][k] for k in ("scene", "fourway", "xl", "xh", "yl", "yh", "time", "lives", "level", "gauge", "k0", "k1", "k2", "c0", "c1", "sc0", "sc1")})
    go("s1_map", "tab=0", s1); go("s1_treasure", "tab=1", s1); go("s1_record", "tab=2", s1)
    go("s2_map_all", "tab=0", walked); go("s2_map_near", "tab=0&zoom=1", walked)
    go("s2_map_hide", "tab=0", walked + [{"tap": [250, 200]}]); go("s2_treasure", "tab=1", walked); go("s2_treasure_hide", "tab=1&hide=1", walked)
    go("s3_map", "tab=0", incave); go("s3_map_near", "tab=0&zoom=1", incave); go("s3_treasure", "tab=1", incave)
    go("after_map", "tab=0", after); go("after_near", "tab=0&zoom=1", after); go("after_treasure", "tab=1", after); go("after_record", "tab=2", after)
    # やられた（実機：時間切れ）
    nes.load_state(S); d = [vals(nes)]; nes.poke(0x85, 1)
    for f in range(1200):
        nes.run(1)
        if nes.ram[0x87] != 4: break
    nes.run(200); d.append(vals(nes))
    go("death_record", "tab=2", [{"v": v} for v in d]); go("death_map", "tab=0&zoom=1", [{"v": v} for v in d])
    # 3 つそろった状態（持っている印を書き換えた実機の値）・記録がたまった状態
    nes.load_state(S); nes.poke(0xB5, 1); nes.poke(0xB6, 1); nes.poke(0xB7, 1); goto_v = vals(nes); goto_v.update({"k0": 1, "k1": 1, "k2": 1, "c0": 255, "c3": 255, "c7": 255})
    store = {"hide": False, "seen": {str(i): 1 for i in (89, 88, 87, 80, 79, 78, 71, 70, 69, 62, 61, 60, 52, 51, 43, 42, 34, 33, 25, 24, 16, 15, 7, 6)},
             "dead": [[1900, 2100], [1500, 1700], [800, 900], [1200, 400]], "deaths": {"1": 3, "2": 4, "3": 2, "4": 1}, "caves": 5, "rounds": 1, "top": 2, "total": 10}
    all3 = [{"v": goto_v}, {"v": {}}]
    go("all3_map", "tab=0", all3, store); go("all3_near", "tab=0&zoom=1", all3, store); go("all3_treasure", "tab=1", all3, store); go("all3_record", "tab=2", all3, store)
    go("reset1", "tab=2", all3 + [{"tap": [270, 200]}], store); go("reset2", "tab=2", all3 + [{"tap": [270, 200]}, {"tap": [270, 200]}], store)
    # ピラミッド（シーン4）・タイトル
    nes.load_state(S); nes.poke(0xAC, 2); nes.poke(0xAD, 10); nes.poke(0x1FE, 0x75); nes.poke(0x1FF, 0xBC); nes.run(500)
    go("s4_map", "tab=0", [{"v": goto_v}, {"v": vals(nes)}], store)
    go("title", "tab=0", [{"v": {"scene": 0x20, "lives": 0}}]); go("title_treasure", "tab=1", [{"v": {"scene": 0x20, "lives": 0}}])
