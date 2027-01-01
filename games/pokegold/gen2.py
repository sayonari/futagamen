"""ポケットモンスター（金・銀・クリスタル）の ROM から，下画面に要る表と絵を取り出す部品．3 本とも，この1つを使う．番地は版ごとに ADDR に持つ（バンク, CPU 番地）．見つけ方と確かめ方は NOTES.md"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import numpy as np
from gen1 import CH, kana, text, s8

GOLD = dict(base=(0x14, 0x5AA9), moves=(0x10, 0x5C6C), mname=(0x10, 0x563E), pname=(0x14, 0x7A09), iname=(1, 0x7293), chart=(0xD, 0x4CFD), evos=(0x10, 0x695F), groups=(0x25, 0x40ED), wild=(0xA, 0x6C1B), tiles=(5, 0x562B), pics=(0x12, 0x4000), land=(0x24, 0x64B6), pal=(2, 0x6CC3), palbank=2, unown=(0x1F, 0x4000), fish=(0x24, 0x6946), trees=(0x2E, 0x63E6), tmon=(0x2E, 0x6470), fruit=(0x11, 0x4091), day=(2, 0x7724), sign={6: "P", 11: "M"}, font=(0x3E, 0x42F2), fix={0x13: 0x1F, 0x14: 0x20, 0x1F: 0x2E})
ADDR = {"524478D4": dict(GOLD, ver="gold"), "BE1B928A": dict(GOLD, ver="silver", iname=(1, 0x7258)),
        "270C4ECC": dict(GOLD, ver="crystal", base=(0x14, 0x54BA), moves=(0x10, 0x5C69), mname=(0x10, 0x563B), pname=(0x14, 0x741A), iname=(1, 0x70FA), chart=(0xD, 0x4BB1), evos=(0x10, 0x6753), groups=(0x25, 0x4000), wild=(0xA, 0x660C), tiles=(0x13, 0x5405), pics=(0x48, 0x4000), land=(0x24, 0x6557), pal=(2, 0x688B), palbank=0x13, unown=(0x49, 0x4000), fish=(0x24, 0x69FB), trees=(0x2E, 0x423E), tmon=(0x2E, 0x42C8), fruit=(0x11, 0x4097), day=(2, 0x7316), sign={7: "P", 12: "M"}, font=(0x3E, 0x4200), fix=None)}
# [multi] 別の版の表の場所（この印の間は，基準の版の素材の版の計算に入らない＝足しても，使う人の端末で基準の版を作り直させない）
ADDR.update({"4EF7F2A5": ADDR["524478D4"], "0AEA5383": ADDR["BE1B928A"]})      # 1.1版：表の場所は 1.0版と同じ
# [/multi]


def unlz(b, o):
    """金銀の圧縮をほどく → バイト列"""
    out = bytearray()
    while b[o] != 0xFF:
        c = b[o] >> 5; n = (b[o] & 31) + 1
        if c == 7: c = b[o] >> 2 & 7; n = ((b[o] & 3) << 8 | b[o + 1]) + 1; o += 1
        o += 1
        if c == 0: out += b[o:o + n]; o += n
        elif c == 1: out += bytes([b[o]]) * n; o += 1
        elif c == 2: out += (bytes(b[o:o + 2]) * (n // 2 + 1))[:n]; o += 2
        elif c == 3: out += bytes(n)
        else:
            if b[o] & 0x80: p = len(out) - (b[o] & 0x7F) - 1; o += 1
            else: p = b[o] << 8 | b[o + 1]; o += 2
            for i in range(n):
                v = out[p - i] if c == 6 else out[p + i]; out.append(int("{:08b}".format(v)[::-1], 2) if c == 5 else v)
    return bytes(out)


class Rom:
    def __init__(self, rom, crc): self.b = bytes(rom); self.A = ADDR[crc.upper()]
    def off(self, p): return p[1] if p[1] < 0x4000 else p[0] * 0x4000 + p[1] - 0x4000
    def at(self, k): return self.off(self.A[k])
    def w(self, o): return self.b[o] | self.b[o + 1] << 8
    def far(self, o): return self.off((self.b[o], self.w(o + 1)))
    def strings(self, o, n):
        out = []
        for _ in range(n): out.append(text(self.b, o)); o = self.b.index(b"\x50", o) + 1
        return out

    def mons(self):
        b, w = self.b, self.w; out = []
        for d in range(1, 252):
            o = self.at("base") + (d - 1) * 32; assert b[o] == d; q = self.off((self.A["evos"][0], w(self.at("evos") + (d - 1) * 2))); ev = []; lv = []
            while b[q]:
                if b[q] == 5: ev.append((5, b[q + 1], b[q + 3], b[q + 2])); q += 4
                else: ev.append((b[q], b[q + 1], b[q + 2])); q += 3
            q += 1
            while b[q]: lv.append((b[q], b[q + 1])); q += 2
            out.append(dict(dex=d, name=text(b, self.at("pname") + (d - 1) * 5, 5), base=list(b[o + 1:o + 7]), type=[b[o + 7], b[o + 8]], catch=b[o + 9], exp=b[o + 10], growth=b[o + 22], tm=list(b[o + 24:o + 32]), evo=ev, learn=lv, dim=b[o + 17] & 15))
        return out
    def moves(self):
        o = self.at("moves"); nm = self.strings(self.at("mname"), 251); return [[nm[i]] + list(self.b[o + i * 7 + 1:o + i * 7 + 7]) for i in range(251)]
    def chart(self):
        o = self.at("chart"); out = []
        while self.b[o] != 0xFF:
            if self.b[o] == 0xFE: o += 1; continue      # みやぶる の後ろの分も，表の続き
            out.append(list(self.b[o:o + 3])); o += 3
        return out
    def pic(self, d):
        """正面の絵 → (高さ, 幅) の色番号"""
        o = self.at("pics") + (d - 1) * 6; b = self.b
        if d == 201: o = self.at("unown")      # アンノーンは A の形
        bk = b[o]; bk = self.A["fix"].get(bk, bk) if self.A["fix"] else bk + 0x36; a = np.frombuffer(unlz(b, self.off((bk, self.w(o + 1)))), np.uint8); n = self.dims[d]; a = a[:n * n * 16].reshape(n, n, 8, 2); p = np.unpackbits(a[..., 0:1], axis=3) | np.unpackbits(a[..., 1:2], axis=3) << 1; return p.transpose(1, 2, 0, 3).reshape(n * 8, n * 8)
    def tilesets(self, n):
        out = []; o = self.at("tiles"); b = self.b
        for i in range(n):
            q = o + i * 15; g = unlz(b, self.far(q)); pm = self.off((self.A["palbank"], self.w(q + 13))); out.append(dict(gfx=g, blk=b[self.far(q + 3):][:2048], coll=b[self.far(q + 6):][:512], pal=b[pm:pm + 128]))
        return out

    # ---- 地図 ----
    def maps(self):
        """{(組, 番号): 中身}"""
        b, w = self.b, self.w; bk = self.A["groups"][0]; g = self.at("groups"); P = [w(g + i * 2) for i in range(26)]; out = {}
        for i in range(26):
            q = self.off((bk, P[i])); n = (P[i + 1] - P[i]) // 9 if i < 25 else 11
            for k in range(n):
                e = q + k * 9; o = self.off((b[e], w(e + 3)))
                if not (0 < b[e] < 128 and 0x4000 <= w(e + 3) < 0x8000 and 0 < b[o + 1] < 65 and 0 < b[o + 2] < 65): continue
                m = dict(id=(i + 1, k + 1), t=b[e + 1], env=b[e + 2], land=b[e + 5], pal=b[e + 7], fish=b[e + 8], border=b[o], h=b[o + 1], w=b[o + 2]); m["blk"] = b[self.far(o + 3):][:m["w"] * m["h"]]; sb = b[o + 6]; ev = self.off((sb, w(o + 9))); con = {}; c = o + 12
                for bit, d in ((8, "n"), (4, "s"), (2, "w"), (1, "e")):
                    if b[o + 11] & bit: con[d] = ((b[c], b[c + 1]), s8(b[c + 8]), s8(b[c + 9])); c += 12
                m["con"] = con; z = ev + 2; warps = []; objs = []; bgs = []
                for _ in range(b[z]): warps.append((b[z + 2], b[z + 1], (b[z + 4], b[z + 5]))); z += 5
                z += 1; z += 1 + b[z] * 8
                nb = b[z]; z += 1
                for _ in range(nb):
                    if b[z + 2] == 7: h = self.off((sb, w(z + 3))); bgs.append((b[z + 1], b[z], b[h + 2], w(h)))      # 隠れた道具：横，縦，道具，印の番号
                    z += 5
                no = b[z]; z += 1
                for _ in range(no):
                    t = b[z + 7] & 15; ptr = self.off((sb, w(z + 9))); objs.append(dict(spr=b[z], y=b[z + 1] - 4, x=b[z + 2] - 4, type=t, see=b[z + 8], ptr=ptr, flag=w(z + 11), a=bytes(b[ptr:ptr + 6]))); z += 13
                m["warps"], m["objs"], m["hid"] = warps, objs, bgs; out[m["id"]] = m
        return out
    def lands(self, n):
        o = self.at("land"); out = []
        for i in range(n):
            p = self.w(o + i * 4 + 2); s = ""; q = self.off((0x24, p))
            while self.b[q] != 0x50 and len(s) < 30: s += {0x1F: " ", 0x22: " ", 0x35: "ばんどうろ"}.get(self.b[q], CH.get(self.b[q], "<%02X>" % self.b[q])); q += 1
            out.append(kana(s))
        return out

    def wild(self):
        """(草 {地図: ([朝昼夜の出会いやすさ], [3 つの時間の [(レベル, 番号)] 7 枠])}，水 {地図: (出会いやすさ, [(レベル, 番号)] 3 枠)})"""
        b = self.b; o = self.at("wild"); G, W = {}, {}
        for t in range(4):
            while b[o] != 0xFF:
                m = (b[o], b[o + 1])
                if t in (0, 2): G[m] = (list(b[o + 2:o + 5]), [[(b[o + 5 + (k * 7 + i) * 2], b[o + 6 + (k * 7 + i) * 2]) for i in range(7)] for k in range(3)]); o += 47
                else: W[m] = (b[o + 2], [(b[o + 3 + i * 2], b[o + 4 + i * 2]) for i in range(3)]); o += 9
            o += 1
        return G, W
    def fish(self):
        """つりの組 13 個 → [[ボロ，いい，すごい] ごとに [(256 分のいくつ, 番号, レベル, 夜の番号, 夜のレベル)]]"""
        b, w = self.b, self.w; o = self.at("fish"); bk = self.A["fish"][0]; T = o + 487; out = []
        for g in range(13):
            r = []
            for j in range(3):
                q = self.off((bk, w(o + g * 7 + 1 + j * 2))); l = []; prev = 0
                while True:
                    p, sp, lv = b[q:q + 3]; q += 3; n = (p + 1 if p == 255 else p) - prev; prev = p
                    if sp: l.append((n, sp, lv, sp, lv))
                    else: l.append((n,) + tuple(b[T + lv * 4:T + lv * 4 + 4]))
                    if p == 255: break
                r.append(l)
            out.append(r)
        return out
    def headbutt(self):
        """({地図: 組の番号}, [組ごとの [(100 分のいくつ, 番号, レベル)]（ふつうの木）])"""
        b, w = self.b, self.w; o = self.at("trees"); M = {}; S = []; bk = self.A["trees"][0]
        while b[o] != 0xFF: M[(b[o], b[o + 1])] = b[o + 2]; o += 3
        for i in range(max(M.values()) + 1):
            q = self.off((bk, w(self.at("tmon") + i * 2))); l = []
            while b[q] != 0xFF and len(l) < 8: l.append(tuple(b[q:q + 3])); q += 3
            S.append(l)
        return M, S
    GYMS = [(1, 2), (2, 2), (4, 7), (5, 1), (7, 6), (8, 5), (10, 7), (11, 3), (12, 11), (14, 4), (17, 8), (21, 21), (22, 5), (23, 4), (25, 4)]      # ジム（場所と，中のトレーナーの数で確かめた）
    def tms(self): o = self.off((4, 0x5A00)); return list(self.b[o:o + 57])      # わざマシン 50，ひでんマシン 7
    def glyphs(self):
        o = self.at("font"); a = np.frombuffer(self.b[o:o + 128 * 8], np.uint8).reshape(-1, 8, 1); return np.unpackbits(a, axis=2)
