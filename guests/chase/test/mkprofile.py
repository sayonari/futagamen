"""profile.json を作る．番地は，作者のソース（game.c と crt0.s のゼロページの並び）から順番と大きさを出し，頭が $29 であることを，速さ 32・10 と人数の並びで探して確かめた．迷路 $032B も，動かして宝石の数で確かめた．
0x1xxxx は画面の並び（場面を見分けるためだけに読む）"""
import json, os, zlib
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B = 0x29
U = dict(wait=6, all=49, total=90, got=91, level=92, lives=93, done=94, paused=95, clear=96, fc=97)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, B + a, 1, "u8") for k, a in U.items()] + [f("px", B + 50, 8, "bytes"), f("py", B + 58, 8, "bytes"), f("dir", B + 66, 4, "bytes"), f("cnt", B + 70, 8, "bytes"), f("pw", B + 86, 4, "bytes"), f("map", 0x32B, 208, "bytes")]
x = [f("hud", 0x12042, 1, "u8"), f("t1", 0x12186, 4, "bytes")]
json.dump({"id": "CHSE", "name": "Chase", "platform": "NES", "gameIds": ["%08X" % zlib.crc32(open(R + "/chase.nes", "rb").read()[16:])], "dataPoints": d, "extPoints": x}, open(R + "/profile.json", "w"), ensure_ascii=False, indent=1)
