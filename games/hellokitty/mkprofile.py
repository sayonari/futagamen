"""profile.json を番地表から作る（python3 games/hellokitty/mkprofile.py）"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
P = [("scene", 0x56), ("dying", 0xA5), ("stage", 0xA2), ("lraw", 0xA7), ("l10", 0xAF), ("l1", 0xB0), ("bal", 0x3B1), ("bcnt", 0xC6)]
P += [("s%d" % i, 0xC0 + i) for i in range(6)]          # 得点 6 桁（タイル番号＝数字＋4）
P += [("b%d" % i, 0xCD + i) for i in range(3)]          # 集めた風船 3 桁（同上）
prof = {"id": "HELLOKITTY", "name": "Hello Kitty World (Japan)", "platform": "NES", "gameIds": ["67D5C3F9"],
        "dataPoints": [{"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}} for i, a in P],
        "credits": [{"name": "実測", "reason": "番地はすべてエミュレータで実測（資料なし）"}]}
json.dump(prof, open(os.path.join(HERE, "profile.json"), "w"), ensure_ascii=False, indent=1)
