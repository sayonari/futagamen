"""profile.json を作る．番地は，作者のソース（v0.4.0-alpha）の変数の並びから見当を付け，1コマずつ動かした値を計算（sim.js）と照らして確かめた（verify.py）"""
import json, os
U = dict(t=0x01, x1=0x3D, y1=0x3E, f1=0x41, x2=0x44, y2=0x45, f2=0x48, st=0xBD, lv=0xBE, balls=0xBF, pl=0xC1, lives=0xC2, pct=0xC3)
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in U.items()] + [f("cnt", 0xC4, 2, "u16_le"), f("score", 0xC6, 2, "u16_le"), f("ball", 0x49, 100, "bytes"), f("line", 0xAD, 16, "bytes"), f("field", 0x300, 704, "bytes")]
json.dump({"id": "JEZNES", "name": "JezNES", "platform": "NES", "gameIds": ["13142CA5"], "dataPoints": d}, open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.json"), "w"), ensure_ascii=False, indent=1)
