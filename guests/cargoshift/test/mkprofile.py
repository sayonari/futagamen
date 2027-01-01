"""profile.json を作る．番地は，作者のソース（886fab9）を cc65 2.18 で組み立て，公開 ROM と1バイトも違わない物ができたときの札（build/cargo_shift.lbl，.map）から．main.c の static は，下の順に並ぶことを動かして確かめた"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
U = dict(mode=0x3C5, wait=0x3C6, lock=0x3C7, anim=0x3C8, player=0x425, level=0x426, solved=0x427, count=0x4A9)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("steps", 0x3D1, 2, "u16_le"), f("pushes", 0x3D3, 2, "u16_le"), f("board", 0x3D5, 80, "bytes")]
json.dump({"id": "CRGO", "name": "Cargo Shift", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/cargoshift.nes", "rb").read()[16:])], "dataPoints": d}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
