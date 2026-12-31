"""profile.json を作る： python3 games/dq12gb/dev/mkprofile.py"""
import json, os
P = [("mode", "u8", 0xC871), ("gm", "u8", 0xC8E6), ("area", "u8", 0xC91F), ("floor", "u8", 0xC920), ("hx", "u16_le", 0xFF92), ("hy", "u16_le", 0xFF95), ("wx", "u16_le", 0xC926), ("wy", "u16_le", 0xC928), ("pc", "u8", 0xCAF3), ("m0", "u8", 0xCAF4), ("m1", "u8", 0xCAF5), ("m2", "u8", 0xCAF6),
     ("gold", "u16_le", 0xCA84), ("gold2", "u8", 0xCA86), ("crest", "u8", 0xCB0F), ("shipf", "u8", 0xCB07), ("shipx", "u16_le", 0xCB09), ("shipy", "u16_le", 0xCB0C), ("repel", "u8", 0xC9D5), ("bz", "u8", 0xC9D7), ("reph", "u8", 0x05001295)]
B = [("ch", 0xC9DC, 126), ("flag", 0x0500122E, 32), ("foe", 0x05001329, 144)]
sz = {"u8": 1, "u16_le": 2}
d = {"id": "DQ12GB", "name": "Dragon Quest I & II (JP, GB)", "platform": "GB", "gameIds": ["A053B42E"], "dataPoints": [{"id": i, "type": t, "size": sz[t], "addresses": {"default": "0x%04X" % a}} for i, t, a in P] + [{"id": i, "type": "bytes", "size": n, "addresses": {"default": "0x%04X" % a}} for i, a, n in B]}
s = json.dumps(d, ensure_ascii=False, indent=1); import re
s = re.sub(r"\{\s+\"id\": (\"\w+\"),\s+\"type\": (\"\w+\"),\s+\"size\": (\d+),\s+\"addresses\": \{\s+\"default\": (\"\w+\")\s+\}\s+\}", r'{ "id": \1, "type": \2, "size": \3, "addresses": { "default": \4 } }', s)
open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.json"), "w").write(s + "\n")
