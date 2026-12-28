"""profile.json を番地表から作る（python3 games/donaldland/mkprofile.py）"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
P = [("mode", 0xEC), ("pause", 0xDF), ("world", 0x51), ("life", 0x62C), ("lives", 0x62D), ("m", 0x61E),
     ("sc0", 0x61B), ("sc1", 0x61C), ("sc2", 0x61D), ("t0", 0xEA), ("t1", 0xEB)]
prof = {"id": "DONALDLAND", "name": "Donald Land (Japan)", "platform": "NES", "gameIds": ["D17B76DA"],
        "dataPoints": [{"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}} for i, a in P],
        "credits": [{"name": "実測", "reason": "番地はすべてエミュレータで実測（資料なし）"}]}
json.dump(prof, open(os.path.join(HERE, "profile.json"), "w"), ensure_ascii=False, indent=1)
