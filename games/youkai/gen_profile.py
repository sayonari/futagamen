"""profile.json を書き出す（u8 だけ）．  python3 games/youkai/gen_profile.py"""
import json, os, re
P = []
def u8(i, a): P.append({"id": i, "type": "u8", "size": 1, "addresses": {"default": "0x%04X" % a}})
u8("power", 0x3C3); u8("stage", 0xD0)
for i in range(5): u8("pi%d" % i, 0x3CE + i)        # PIOUS の桁（文字コード．$30〜$39．0＝空き）．pi0＝百の位 … pi4＝百万の位
u8("pend", 0x3CD); u8("pend2", 0x3D3)              # これから PIOUS に足される分（1 コマに 1 ずつ＝100 ずつ移される）
for i in range(5): u8("mo%d" % i, 0x3DA + i)        # MONEY の桁（同じ形式）
for i in range(12): u8("it%d" % i, 0x3F1 + i)       # 持ち物 11 種と おふだ の数（$03F1〜$03FC）
prof = {"id": "YOUKAI", "name": "Youkai Douchuuki (Japan)", "platform": "NES", "gameIds": ["C811DC7A"], "dataPoints": P}
prof["extPoints"] = [{'id': 'piQueue', 'type': 'bytes', 'size': 7, 'addresses': {'default': '0x03CD'}}]
s = json.dumps(prof, ensure_ascii=False, indent=2)
s = re.sub(r'\{\s*"id": "([^"]+)",\s*"type": "([^"]+)",\s*"size": (\d+),\s*"addresses": \{\s*"default": "([^"]+)"\s*\}\s*\}', r'{ "id": "\1", "type": "\2", "size": \3, "addresses": { "default": "\4" } }', s)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "profile.json"), "w").write(s + "\n"); print(len(P), "点")
