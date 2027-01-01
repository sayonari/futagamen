"""profile.json を作る．番地は，作者のソース（コミット 71a3412）の globals.s の並びと nrom128.cfg の頭の番地（ZP $08，RAM $0300）から数え，動かして確かめた（verify.py）"""
import json, os
f = lambda i, a, n, t: {"id": i, "type": t, "size": n, "addresses": {"default": "0x%04X" % a}}
d = [f(k, a, 1, "u8") for k, a in dict(px=0x19, py=0x1A, pd=0x1B, bn=0x402, en=0x4AC, wave=0x5FA, t=0x5FB, ix=0x602, iy=0x604, it=0x605, have=0x606, rapid=0x607, shield=0x608, bomb=0x609, life=0x60A, inv=0x60B, menu=0x60D).items()]
d += [f("bx", 0x403, 48, "bytes"), f("by", 0x433, 48, "bytes"), f("bd", 0x463, 48, "bytes"), f("ex", 0x4C5, 48, "bytes"), f("ey", 0x50D, 48, "bytes"), f("ed", 0x53D, 24, "bytes"), f("ea", 0x56D, 24, "bytes"), f("score", 0x5FD, 4, "bytes")]
json.dump({"id": "LUNARLIM", "name": "Lunar Limit", "platform": "NES", "gameIds": ["15FB4D82"], "dataPoints": d}, open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "profile.json"), "w"), ensure_ascii=False, indent=1)
