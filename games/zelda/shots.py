"""確認用：作りものの記録と値で，主な画面を全部撮る → .cache/zelda/shots/  （先に python3 tools/build.py zelda）
  python3 games/zelda/shots.py [en]"""
import json, os, sys, urllib.parse
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot as shotmod
SH = os.path.join(ROOT, ".cache", "zelda", "shots"); os.makedirs(SH, exist_ok=True)

caves = {str(0x77): 0x6A, str(0x66): 0x78, str(0x25): 0x77, str(0x4A): 0x77, str(0x0A): 0x6C, str(0x2F): 0x6B, str(0x1F): 0x70, str(0x0E): 0x72, str(0x0F): 0x7C,
         str(0x0C): 0x78, str(0x04): 0x74, str(0x75): 0x73, str(0x70): 0x76, str(0x64): 0x74, str(0x2C): 0x6B, str(0x1C): 0x6F, str(0x14): 0x71}
rooms = [0x73, 0x72, 0x74, 0x63, 0x53, 0x52, 0x54, 0x43, 0x42, 0x44, 0x45, 0x33, 0x23, 0x22, 0x35, 0x36]
links = ["%d-%d" % (min(a, b), max(a, b)) for a, b in [(0x73, 0x72), (0x73, 0x74), (0x73, 0x63), (0x63, 0x53), (0x53, 0x52), (0x53, 0x54), (0x53, 0x43), (0x43, 0x42), (0x43, 0x44), (0x44, 0x45), (0x43, 0x33), (0x33, 0x23), (0x23, 0x22), (0x35, 0x36), (0x45, 0x35)]]
F = {"caves": caves, "ent": {"1": 0x37, "2": 0x3C, "3": 0x74}, "marks": {str(0x46): 1, str(0x67): 1}, "dead": {"0:%d" % 0x56: 2, "0:%d" % 0x79: 1, "1:%d" % 0x53: 3, "1:%d" % 0x44: 1},
     "lv": {"1": {"rooms": {str(r): 1 for r in rooms}, "links": {k: 1 for k in links}, "warps": {"%d-%d" % (0x22, 0x36): 1}, "marks": {str(0x52): 2, str(0x54): 3, str(0x33): 1, str(0x45): 4}, "clear": 1},
            "3": {"rooms": {str(0x4D): 1, str(0x3D): 1}, "links": {"%d-%d" % (0x3D, 0x4D): 1}, "warps": {}, "marks": {}}}, "last": 0x67, "lastLv": 1}
STORE = {"v": 1, "files": {"s0q0": F}}
V = {"mode": 5, "level": 0, "room": 0x67, "x": 0x90, "y": 0x6D, "hearts": 0x74, "partial": 0x40, "rupees": 87, "keys": 2, "bombs": 6, "maxbombs": 8, "sword": 2, "boom": 1, "bow": 1, "arrow": 1,
     "candle": 1, "recorder": 1, "food": 1, "letter": 1, "bsel": 4, "raft": 1, "ladder": 1, "ring": 1, "triforce": 3, "map": 1, "compass": 1, "deaths0": 7, "shield": 1}


def cell(c, r): return [round(4.85 + (c + .5) * 19.39, 1), round(16.97 + (r + .5) * 13.33, 1)]      # 地上の全体図の，左から c，上から r 番目の画面
def pocket(i): return [10 + (i & 3) * 58 + 27, 24 + (i >> 2) * 55 + 25]                            # 道具タブのポケット
MARK = [170, 198]                                             # 選んだ画面の欄のボタン


LANG = "&lang=en" if "en" in sys.argv[1:] else ""


def go(name, query, steps, store=STORE):
    if LANG: name += "_en"
    q = query + LANG + ("&store=" + urllib.parse.quote(json.dumps(store, separators=(",", ":"))) if store else "")
    r = shotmod.shot("zelda", os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])
    return r


if __name__ == "__main__":
    two = [{"v": V}, {"v": {}}]
    go("map_now", "tab=0", two)
    go("map_sel", "tab=0", two + [{"tap": cell(5, 2)}])                 # F-3（店の洞窟）を選ぶ
    go("map_mark", "tab=0", two + [{"tap": cell(9, 5)}, {"tap": MARK}, {"tap": cell(6, 5)}])   # J-6 を選んで印，G-6（やられた所）を選ぶ
    go("map_cave", "tab=0", two + [{"v": {"mode": 16}}, {"v": {"mode": 11, "cave": 0x79}}, {"v": {}}])   # 洞窟に入った → メモされる
    inlv = dict(V); inlv.update({"level": 1, "room": 0x44, "x": 0x40, "y": 0x9D})
    go("level_now", "tab=1", [{"v": inlv}, {"v": {}}])
    go("level_mark", "tab=1", [{"v": inlv}, {"v": {}}, {"tap": [160, 130]}])                 # 部屋をタッチして印を切り替える
    go("level_other", "tab=1", [{"v": inlv}, {"v": {}}, {"tap": [311, 29]}, {"tap": [311, 29]}])   # > を2回 → LEVEL-3
    go("level_empty", "tab=1&lv=5", two)
    go("level_9", "tab=1&lv=9", [{"v": dict(V, map9=1)}, {"v": {}}])
    go("item_now", "tab=2", two)
    go("item_tap", "tab=2", two + [{"tap": pocket(1)}])                              # 爆弾へ持ちかえ
    go("item_notowned", "tab=2", two + [{"tap": pocket(7)}])                # ロッド（持っていない）
    go("item_paused", "tab=2", [{"v": dict(V, mode=1)}, {"v": {}}, {"tap": pocket(1)}])   # 選択画面では書かない
    go("item_all", "tab=2", [{"v": dict(V, mboom=1, arrow=2, candle=2, potion=2, rod=1, book=1, ring=2, mkey=1, bracelet=1, sword=3, triforce=255, hearts=0xFF, partial=0xFF, rupees=255, bsel=2, bombs=16, maxbombs=16)}, {"v": {}}])
    go("record_now", "tab=3", two)
    go("record_page2", "tab=3", two + [{"tap": [270, 192]}])
    go("record_reset1", "tab=3", two + [{"tap": [80, 192]}])
    go("record_reset2", "tab=3", two + [{"tap": [80, 192]}, {"tap": [80, 192]}])
    go("record_quest2", "tab=3", [{"v": dict(V, slot=1, quest1=1, deaths1=3)}, {"v": {}}])
    go("empty_first", "tab=0", [{"v": {"mode": 0}}], None)                                    # 初めて起動したとき（タイトル画面）
