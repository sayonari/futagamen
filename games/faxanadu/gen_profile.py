"""profile.json を書き出す（u8 と u16_le だけ）．  python3 games/faxanadu/gen_profile.py"""
import json, os, re
P = []
def u8(i, a): P.append({"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}})
def u16(i, a): P.append({"id": i, "type": "u16_le", "size": 2, "addresses": {"default": "0x%04X" % a}})
u8("area", 0x24); u8("scr", 0x63); u8("px", 0x9E); u8("py", 0xA1)
u8("hp", 0x431); u8("mp", 0x39A); u16("exp", 0x390); u16("gold", 0x392); u8("gold2", 0x394); u8("rank", 0x437)
for i, n in enumerate(("ew", "ea", "es", "em", "ei")): u8(n, 0x3BD + i)          # 装備中（$FF＝なし）
for i in range(4): u8("w%d" % i, 0x39D + i)
for i in range(4): u8("a%d" % i, 0x3A1 + i)
for i in range(4): u8("s%d" % i, 0x3A5 + i)
for i in range(4): u8("m%d" % i, 0x3A9 + i)
for i in range(8): u8("i%d" % i, 0x3AD + i)
for i, n in enumerate(("nw", "na", "ns", "nm", "ni")): u8(n, 0x3C2 + i)          # 持っている数
u8("sp", 0x42C)                                                          # 特別な持ち物の印（ビット 7＝エルフの指輪）
prof = {"id": "FAXANADU", "name": "Faxanadu (Japan)", "platform": "NES", "gameIds": ["A80FA181"], "dataPoints": P}
prof["extPoints"] = [{'id': 'pwScript', 'type': 'u16_le', 'size': 2, 'addresses': {'default': '0xdb'}}, {'id': 'pwStep', 'type': 'u8', 'size': 1, 'addresses': {'default': '0xdd'}}, {'id': 'dialog', 'type': 'u8', 'size': 1, 'addresses': {'default': '0x201'}}, {'id': 'pwRemain', 'type': 'u8', 'size': 1, 'addresses': {'default': '0x4cb'}}, {'id': 'pwPageCount', 'type': 'u8', 'size': 1, 'addresses': {'default': '0x207'}}, {'id': 'checkpoint', 'type': 'u8', 'size': 1, 'addresses': {'default': '0x439'}}, {'id': 'pwNt', 'type': 'bytes', 'size': 960, 'addresses': {'default': '0x12000'}}, {'id': 'pwFont', 'type': 'bytes', 'size': 4096, 'addresses': {'default': '0x11000'}}]
s = json.dumps(prof, ensure_ascii=False, indent=2)
s = re.sub(r'\{\s*"id": "([^"]+)",\s*"type": "([^"]+)",\s*"size": (\d+),\s*"addresses": \{\s*"default": "([^"]+)"\s*\}\s*\}', r'{ "id": "\1", "type": "\2", "size": \3, "addresses": { "default": "\4" } }', s)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile.json"), "w").write(s + "\n"); print(len(P), "点")
