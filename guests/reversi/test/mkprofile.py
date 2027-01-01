"""profile.json を作る．番地は，作者のソース（reversi.asm の .rsset の並び）から数えた．同じソースを nesasm で組み立てると，見出しの1バイト（8 バイト目）のほかは公開 ROM と同じになる．
0x1xxxx は画面の並び（場面を見分けるためだけに読む）：盤の枠の角（題名の画面では別の字），結果の字"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(aif=0x02, tgt=0x06, bc=0x09, bx=0x0A, by=0x0B, bpass=0x0C, bp=0x0D, en=0x14, mode=0x21, round=0x29, wc=0x3F, wx=0x40, wy=0x41, wpass=0x42, wp=0x43)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("board", 0x380, 64, "bytes"), f("ev", 0x440, 64, "bytes")]
x = [f("frame", 0x12041, 1, "u8"), f("res", 0x121E9, 10, "bytes")]
json.dump({"id": "RVRS", "name": "Reversi", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/reversi.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": x}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
