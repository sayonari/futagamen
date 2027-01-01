"""profile.json を作る．番地は，作者のソース（src/00index.asm の .org $0000 の並び）から．同じソースを ca65・ld65 で組み立てると，公開 ROM と1バイトも違わない物ができた．0x1xxxx は画面の並び（海の絵があるかで題名と見分ける）"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(wave=0x01, over=0x02, px=0x03, shot=0x06, shx=0x07, shy=0x08, kill=0x5B, medal=0x5D, ready=0x6D)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("e", 0x0A, 32, "bytes"), f("ei", 0x2A, 32, "bytes"), f("sc", 0x66, 3, "bytes"), f("hi", 0x86, 3, "bytes")]
json.dump({"id": "BMRN", "name": "Battle Marine", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/battlemarine.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": [f("sea", 0x12200, 1, "u8")]}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
