"""profile.json を作る： python3 games/dq3gb/dev/mkprofile.py"""
import json, os, re
P = [("mode", "u8", 0xCCB6), ("area", "u8", 0xCC78), ("floor", "u8", 0xCC7A), ("hy", "u8", 0xCC7C), ("hx", "u8", 0xCC7D), ("time", "u8", 0xCC14), ("pc", "u8", 0xC553), ("gold", "u16_le", 0xC4DC), ("gold2", "u8", 0xC4DE), ("ride", "u8", 0xC2C1), ("bz", "u8", 0xC2BF)]
B = [("ch", 0xC55A, 288), ("fl0", 0xCBBB, 80), ("foe", 0x05003400, 256), ("bp", 0x05003380, 128)]
sz = {"u8": 1, "u16_le": 2}
d = {"id": "DQ3GB", "name": "Dragon Quest III (JP, GBC)", "platform": "GB", "gameIds": ["21078C16"], "dataPoints": [{"id": i, "type": t, "size": sz[t], "addresses": {"default": "0x%04X" % a}} for i, t, a in P] + [{"id": i, "type": "bytes", "size": n, "addresses": {"default": "0x%04X" % a}} for i, a, n in B]}
s = json.dumps(d, ensure_ascii=False, indent=1)
s = re.sub(r"\{\s+\"id\": (\"\w+\"),\s+\"type\": (\"\w+\"),\s+\"size\": (\d+),\s+\"addresses\": \{\s+\"default\": (\"\w+\")\s+\}\s+\}", r'{ "id": \1, "type": \2, "size": \3, "addresses": { "default": \4 } }', s)
open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.json"), "w").write(s + "\n")
