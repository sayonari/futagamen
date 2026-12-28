"""profile.json を作る．番地は，作者のソース（lan_master_src.zip）の game.asm にある equ の値．値の動きは nesrun.py で確かめた．
0x1xxxx は画面の並び（PPU）．場面を見分けるためだけに読む：左上の1枚（題名は 0，盤は $80），枠の角，枠の中の字，合言葉の数字"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(time=0xD4, tdiv=0xD2, level=0xD7, onl=0xD6, terms=0xCC, loop=0xB7, sfx=0xDE, bgm=0xDD, mcur=0xEE, sx=0xE6, sy=0xE5, rot=0xD3, rlo=0xCD, rhi=0xCE)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("map", 0x300, 256, "bytes"), f("code", 0xD9, 4, "bytes")]
x = [f("page", 0x12000, 1, "u8"), f("mcor", 0x12169, 1, "u8"), f("tcor", 0x12167, 1, "u8"), f("ttxt", 0x121A9, 2, "bytes"), f("cnum", 0x12297, 4, "bytes")]
json.dump({"id": "LANM", "name": "Lan Master", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/lanmaster.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": x}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
