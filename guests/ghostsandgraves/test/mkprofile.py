"""profile.json を作る．番地は，作者のソース（release_1.0.3＝コミット 73551ab）を ca65 で組み立てて出したラベル（組み立てた ROM は公開 ROM と1バイトも違わない）"""
import json, os
P = [("cols", 0x3C, 10), ("rows", 0x46, 11), ("board", 0x66E, 110), ("ans", 0x600, 110), ("time", 0x28, 4)]
U = dict(type=0x31, h=0x36, w=0x37, ok=0x5D, cx=0x60, cy=0x61, wait=0x70, twait=0x78, step=0x79, prev=0x7A, scr=0x7B, tmode=0x2C, all=0x1C)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f(k, a, n, "bytes") for k, a, n in P]
x = [f("world", 0x6000, 1, "u8"), f("level", 0x6001, 1, "u8"), f("tut", 0x6002, 1, "u8"), f("magic", 0x6003, 1, "u8")]
json.dump({"id": "GAGV", "name": "Ghosts And Graves", "platform": "NES", "gameIds": ["793B09F7"], "dataPoints": d, "extPoints": x}, open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.json"), "w"), ensure_ascii=False, indent=1)
