"""確認用：作りものの記録と値で，主な画面を全部撮る → .cache/zelda/shots/  （先に python3 tools/build.py zelda）
  python3 games/zelda/shots.py"""
import json, os, sys, urllib.parse
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
sys.path.insert(0, os.path.join(ROOT, "tools"))
import shot as shotmod
SH = os.path.join(ROOT, ".cache", "zelda", "shots"); os.makedirs(SH, exist_ok=True)

ow = {str(s): 1 for s in [0x77, 0x76, 0x75, 0x67, 0x66, 0x65, 0x57, 0x56, 0x47, 0x37, 0x38, 0x48, 0x58, 0x68, 0x78, 0x79, 0x7A, 0x6A, 0x5A, 0x4A, 0x3C, 0x3B, 0x4B, 0x25, 0x26, 0x27, 0x36, 0x46, 0x64, 0x74, 0x70, 0x71, 0x72, 0x73, 0x0A, 0x1A, 0x2A, 0x2F, 0x1F, 0x0E, 0x0F, 0x0C, 0x1C, 0x2C, 0x04, 0x14, 0x24]}
caves = {str(0x77): 0x6A, str(0x66): 0x78, str(0x25): 0x77, str(0x4A): 0x77, str(0x0A): 0x6C, str(0x2F): 0x6B, str(0x1F): 0x70, str(0x0E): 0x72, str(0x0F): 0x7C,
         str(0x0C): 0x78, str(0x04): 0x74, str(0x75): 0x73, str(0x70): 0x76, str(0x64): 0x74, str(0x2C): 0x6B, str(0x1C): 0x6F, str(0x14): 0x71}
rooms = [0x73, 0x72, 0x74, 0x63, 0x53, 0x52, 0x54, 0x43, 0x42, 0x44, 0x45, 0x33, 0x23, 0x22, 0x35, 0x36]
links = ["%d-%d" % (min(a, b), max(a, b)) for a, b in [(0x73, 0x72), (0x73, 0x74), (0x73, 0x63), (0x63, 0x53), (0x53, 0x52), (0x53, 0x54), (0x53, 0x43), (0x43, 0x42), (0x43, 0x44), (0x44, 0x45), (0x43, 0x33), (0x33, 0x23), (0x23, 0x22), (0x35, 0x36), (0x45, 0x35)]]
F = {"ow": ow, "caves": caves, "ent": {"1": 0x37, "2": 0x3C, "3": 0x74}, "marks": {str(0x46): 1, str(0x67): 1}, "dead": {"0:%d" % 0x56: 2, "0:%d" % 0x79: 1, "1:%d" % 0x53: 3, "1:%d" % 0x44: 1},
     "lv": {"1": {"rooms": {str(r): 1 for r in rooms}, "links": {k: 1 for k in links}, "warps": {"%d-%d" % (0x22, 0x36): 1}, "marks": {str(0x52): 2, str(0x54): 3, str(0x33): 1, str(0x45): 4}, "clear": 1},
            "3": {"rooms": {str(0x4D): 1, str(0x3D): 1}, "links": {"%d-%d" % (0x3D, 0x4D): 1}, "warps": {}, "marks": {}}}, "last": 0x67, "lastLv": 1}
STORE = {"v": 1, "files": {"s0q0": F}, "hide": False}
V = {"mode": 5, "level": 0, "room": 0x67, "x": 0x90, "y": 0x6D, "hearts": 0x74, "partial": 0x40, "rupees": 87, "keys": 2, "bombs": 6, "maxbombs": 8, "sword": 2, "boom": 1, "bow": 1, "arrow": 1,
     "candle": 1, "recorder": 1, "food": 1, "letter": 1, "bsel": 4, "raft": 1, "ladder": 1, "ring": 1, "triforce": 3, "map": 1, "compass": 1, "deaths0": 7, "shield": 1}


def go(name, query, steps, store=STORE):
    q = query + ("&store=" + urllib.parse.quote(json.dumps(store, separators=(",", ":"))) if store else "")
    r = shotmod.shot("zelda", os.path.join(SH, name + ".png"), q, json.dumps(steps, separators=(",", ":")))
    print(name, "書き込み", r["writes"], "エラー", r["errors"])
    return r


if __name__ == "__main__":
    two = [{"v": V}, {"v": {}}]
    go("map_now", "tab=0", two)
    go("map_sel", "tab=0", two + [{"tap": [5 * 20 + 10, 14 + 2 * 14 + 7]}])                 # F-3（店の洞窟）を選ぶ
    go("map_mark", "tab=0", two + [{"tap": [9 * 20 + 10, 14 + 5 * 14 + 7]}, {"tap": [150, 200]}, {"tap": [6 * 20 + 5, 14 + 5 * 14 + 7]}])   # J-6 を選んで印，G-6（やられた所）を選ぶ
    go("map_hide", "tab=0", two + [{"tap": [220, 200]}])                                      # 歩いていない所をかくす
    go("map_hide_unseen", "tab=0", two + [{"tap": [220, 200]}, {"tap": [12 * 20 + 5, 14 + 6 * 14 + 7]}])
    go("map_cave", "tab=0", two + [{"v": {"mode": 16}}, {"v": {"mode": 11, "cave": 0x79}}, {"v": {}}])   # 洞窟に入った → メモされる
    inlv = dict(V); inlv.update({"level": 1, "room": 0x44, "x": 0x40, "y": 0x9D})
    go("level_now", "tab=1", [{"v": inlv}, {"v": {}}])
    go("level_mark", "tab=1", [{"v": inlv}, {"v": {}}, {"tap": [160, 130]}])                 # 部屋をタッチして印を切り替える
    go("level_other", "tab=1", [{"v": inlv}, {"v": {}}, {"tap": [107, 27]}, {"tap": [107, 27]}])   # > を2回 → LEVEL-3
    go("level_empty", "tab=1&lv=5", two)
    go("level_9", "tab=1&lv=9", [{"v": dict(V, map9=1)}, {"v": {}}])
    go("item_now", "tab=2", two)
    go("item_tap", "tab=2", two + [{"tap": [6 + 48 + 23, 50]}])                              # 爆弾へ持ちかえ
    go("item_notowned", "tab=2", two + [{"tap": [6 + 3 * 48 + 23, 50 + 43]}])                # ロッド（持っていない）
    go("item_paused", "tab=2", [{"v": dict(V, mode=1)}, {"v": {}}, {"tap": [6 + 48 + 23, 50]}])   # 選択画面では書かない
    go("item_all", "tab=2", [{"v": dict(V, mboom=1, arrow=2, candle=2, potion=2, rod=1, book=1, ring=2, mkey=1, bracelet=1, sword=3, triforce=255, hearts=0xFF, partial=0xFF, rupees=255, bsel=2, bombs=16, maxbombs=16)}, {"v": {}}])
    go("record_now", "tab=3", two)
    go("record_page2", "tab=3", two + [{"tap": [30, 200]}])
    go("record_reset1", "tab=3", two + [{"tap": [250, 200]}])
    go("record_reset2", "tab=3", two + [{"tap": [250, 200]}, {"tap": [250, 200]}])
    go("record_quest2", "tab=3", [{"v": dict(V, slot=1, quest1=1, deaths1=3)}, {"v": {}}])
    go("empty_first", "tab=0", [{"v": {"mode": 0}}], None)                                    # 初めて起動したとき（タイトル画面）
