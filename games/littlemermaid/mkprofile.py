"""profile.json を番地表から作る（python3 games/littlemermaid/mkprofile.py）"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
P = [("mode", 0x10), ("sub", 0x9C), ("stage", 0xE9), ("lives", 0xB0), ("hp", 0xB1), ("hpmax", 0xBA), ("pow", 0x3D), ("rng", 0x3E),
     ("fork", 0xB2), ("pipe", 0xB3), ("rp", 0xB4), ("gp", 0xB5)]
P += [("s%d" % i, 0x500 + i) for i in range(7)]          # 得点 7 桁（1桁1バイト）
P += [("p%d" % i, 0x507 + i) for i in range(16)]         # 宝物 4 種の点（4 桁ずつ）
prof = {"id": "LITTLEMERMAID", "name": "Little Mermaid - Ningyo Hime (Japan)", "platform": "NES", "gameIds": ["64C0FA3B"],
        "dataPoints": [{"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}} for i, a in P],
        "credits": [{"name": "実測", "reason": "番地はすべてエミュレータで実測（資料なし）"}]}
json.dump(prof, open(os.path.join(HERE, "profile.json"), "w"), ensure_ascii=False, indent=1)
