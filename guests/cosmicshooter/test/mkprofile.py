"""profile.json を作る．番地は，作者のソース（src/stg.asm の .org $0000 の並び）から．同じソースを ca65・ld65 で組み立てると，公開 ROM と1バイトも違わない物ができた．0x1xxxx は画面の並び（右の欄の TOP の T があるかで題名と見分ける）"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(over=0, px=2, py=3, si=4, cnt=6, bomb=9, med=36, lv=38, lc=39, skip=40)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("sc", 22, 3, "bytes"), f("hi", 31, 3, "bytes"), f("ms", 41, 16, "bytes"), f("es", 57, 32, "bytes"), f("en", 89, 32, "bytes")]
json.dump({"id": "CSMS", "name": "Cosmic Shooter", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/cosmicshooter.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": [f("wnd", 0x12077, 1, "u8")]}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
