"""ポケットモンスター（赤・緑・青・ピカチュウ）の ROM から，下画面に要る表と絵を取り出す部品．4 本とも，この1つを使う（ほかの 3 本のフォルダの物は，ここへのつなぎ）．
番地は版ごとに ADDR に持つ．書き方は (バンク, バンクの中の CPU 番地)．見つけ方と確かめ方は NOTES.md"""
import numpy as np

ADDR = {
    "13652705": dict(ver="red", rod=(3, 0x6C24), hdr=(0, 0x1BCB), hbank=(3, 0x4883), tiles=(3, 0x4DF7), wild=(3, 0x4F61), base=(0xE, 0x4000), mew=(1, 0x4200), moves=(0xE, 0x5658), mname=(4, 0x4000), pname=(0xE, 0x5068), iname=(1, 0x433F), chart=(0xF, 0x6756), dex=(0x10, 0x679A), evos=(0xE, 0x7427), tm=(4, 0x6276), hs=(3, 0x4085), miss=(3, 0x427A), hitem=(0x1D, 0x7DA8), mpal=(0x1C, 0x6A1E), slots=(4, 0x7E37), font=(4, 0x4B19), pic=[(0x15, 1), (0x1F, 9), (0x4A, 10), (0x75, 11), (0x9A, 12), (0x100, 13)], tclass=(0xE, 0x5D1C), tdata=(0xE, 0x60AC), town=(0x1C, 0x58AF)),
    "E4468D14": dict(ver="blue", rod=(3, 0x6C49), hdr=(0, 0x167), hbank=(3, 0x4275), tiles=(3, 0x47E9), wild=(3, 0x4F61), base=(0xE, 0x43DE), mew=(1, 0x425B), moves=(0xE, 0x4000), mname=(4, 0x4000), pname=(0xE, 0x5446), iname=(1, 0x4733), chart=(0xF, 0x675B), dex=(0x10, 0x6784), evos=(0xE, 0x7427), tm=(4, 0x7C93), hs=(3, 0x4920), miss=(3, 0x4B15), hitem=(0x1D, 0x7DAB), mpal=(0x1C, 0x6A0D), slots=(4, 0x7E44), font=(4, 0x5E99), pic=[(0x15, 1), (0x1F, 9), (0x4A, 10), (0x74, 11), (0x99, 12), (0x100, 13)], tclass=(0xE, 0x5DB5), tdata=(0xE, 0x60AC), town=(0x1C, 0x589E)),
    "4EC85504": dict(ver="yellow", rod=(0x29, 0x4C7D), hdr=(0x3F, 0x41F2), hbank=(0x3F, 0x43E4), tiles=(3, 0x4554), wild=(3, 0x4B91), base=(0xE, 0x43DE), mew=None, moves=(0xE, 0x4000), mname=(4, 0x4000), pname=(0xE, 0x5462), iname=(1, 0x45C4), chart=(0xF, 0x68EA), dex=(0x10, 0x682D), evos=(0xE, 0x759C), tm=(4, 0x686C), hs=(3, 0x4697), miss=(3, 0x488E), hitem=(0x1D, 0x7C83), mpal=(0x1C, 0x664F), slots=(4, 0x7E2D), font=(4, 0x4A19), pic=[(0x1F, 9), (0x4A, 10), (0x74, 11), (0x99, 12), (0x100, 13)], tclass=(0xE, 0x5D34), tdata=(0xE, 0x6142), town=(0x1C, 0x53CA)),
}
ADDR["BAEACD2B"] = dict(ADDR["13652705"], ver="green")
# [multi] 別の版の表の場所（この印の間は，基準の版の素材の版の計算に入らない＝足しても，使う人の端末で基準の版を作り直させない）
# 1.1版・1.2版：表の中身は同じで，この表だけ場所がずれている
for k, o in (("B77BE1E0", "13652705"), ("37AE8DC4", "BAEACD2B")): ADDR[k] = dict(ADDR[o], hdr=(0, 0x1BB9), chart=(0xF, 0x675D))
for k in ("A2545D33", "FD3DA7FF"): ADDR[k] = dict(ADDR["4EC85504"], tiles=(3, 0x454B), wild=(3, 0x4B88), hs=(3, 0x468E), miss=(3, 0x4885), mpal=(0x1C, 0x665A))
# [/multi]

# 文字：番号 → 字（濁点つきは1つの番号）
s8 = lambda v: v - 256 if v > 127 else v
CH = {}
for start, s in ((0x05, "ガギグゲゴザジズゼゾダヂヅデド"), (0x19, "バビブボ"), (0x26, "がぎぐげござじずぜぞだぢづでど"), (0x3A, "ばびぶベぼ"), (0x40, "パピプポぱぴぷペぽ"), (0x80, "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフホマミムメモヤユヨラルレロワヲンッャュョィあいうえおかきくけこさしすせそたちつてとなにぬねのはひふヘほまみむめもやゆよらリるれろわをんっゃゅょー゜゛？！。ァゥェ"), (0xEF, "♂円×．／ォ♀0123456789")):
    for i, c in enumerate(s): CH[start + i] = c
CH.update({0x7F: "　", 0x54: "ポケモン", 0x5B: "パソコン", 0x5C: "わざマシン", 0x5D: "トレーナー", 0x5E: "ロケットだん"})


def text(b, o, n=99):
    s = ""
    for i in range(n):
        if b[o + i] == 0x50: break
        s += CH.get(b[o + i], "<%02X>" % b[o + i])
    return kana(s)


def kana(s):
    """「リ・ヘ・ベ・ペ」は，ゲームの中ではひらがなと同じ字．となりの字に合わせて直す"""
    out = list(s)
    for i, c in enumerate(out):
        if c in "リヘベペ":
            near = [x for x in (out[i - 1] if i else "", s[i + 1] if i + 1 < len(s) else "") if "ぁ" <= x <= "ヺ"]
            if near and "ぁ" <= near[0] <= "ゖ": out[i] = chr(ord(c) - 0x60)
    return "".join(out)


class Rom:
    def __init__(self, rom, crc):
        self.b = bytes(rom); self.A = ADDR[crc.upper()]
    def off(self, p): return p[1] if p[0] == 0 else p[0] * 0x4000 + p[1] - 0x4000
    def at(self, k): return self.off(self.A[k])
    def w(self, o): return self.b[o] | self.b[o + 1] << 8
    def strings(self, o, n):
        out = []
        for _ in range(n): s = text(self.b, o); out.append(s); o = self.b.index(b"\x50", o) + 1
        return out

    # ---- 地図 ----
    def maps(self, n=248):
        b, w, out = self.b, self.w, []; hdr, bank = self.at("hdr"), self.at("hbank"); hs = self.at("hs"); miss = self.at("miss"); ts = {}
        # 消えたり出たりする物の番号（拾ったかどうかの印は，この表の並び順）
        o = miss; i = 0; flag = {}
        while b[o] != 0xFF: flag[(b[o], b[o + 1])] = i; i += 1; o += 3
        for m in range(n):
            bk = b[bank + m]; p = w(hdr + m * 2); o = self.off((bk, p)); t, h, wd = b[o], b[o + 1], b[o + 2]
            if m in self.UNUSED or bk == 0 or bk >= len(b) >> 14 or not 0x4000 <= p < 0x7FF0 or t > 24 or not (0 < h <= 80 and 0 < wd <= 64 and 0x4000 <= w(o + 3) < 0x8000): out.append(None); continue
            blk = b[self.off((bk, w(o + 3))):][:wd * h]; tp = self.off((bk, w(o + 5))) if w(o + 5) >= 0x4000 else None; con = {}; q = o + 10
            for k, d in ((8, "n"), (4, "s"), (2, "w"), (1, "e")):
                if b[o + 9] & k: con[d] = (b[q], s8(b[q + 7]), s8(b[q + 8])); q += 11
            q = self.off((bk, w(q))); border = b[q]; q += 1; warps = []; objs = []
            for _ in range(b[q]): warps.append((b[q + 2], b[q + 1], b[q + 4])); q += 4
            q += 1; q += 1 + b[q] * 3
            nobj = b[q]; q += 1
            for k in range(nobj):
                e = dict(n=k + 1, spr=b[q], y=b[q + 1] - 4, x=b[q + 2] - 4, id=b[q + 5]); q += 6
                if e["id"] & 0x40: e["cls"], e["no"] = b[q], b[q + 1]; q += 2; e["id"] &= 0x3F
                elif e["id"] & 0x80: e["item"] = b[q]; q += 1; e["id"] &= 0x3F
                e["flag"] = flag.get((m, k + 1), -1)
                if "cls" in e and tp is not None:      # トレーナー：話した時のプログラムから，勝った印の番地と，見つかる距離を得る
                    z = self.off((bk, w(tp + 2 * (e["id"] - 1)))) if w(tp + 2 * (e["id"] - 1)) >= 0x4000 else 0
                    if z and b[z] == 8:
                        for d in range(1, 12):
                            if b[z + d] == 0x21 and b[z + d + 3] in (0xCD, 0x18, 0xC3) and 0x4000 <= w(z + d + 1) < 0x8000:
                                y = self.off((bk, w(z + d + 1)))
                                if 0xD6C6 <= w(y + 2) < 0xD806 and b[y] < 64: e["won"] = (w(y + 2), b[y]); e["see"] = b[y + 1] >> 4
                                break
                objs.append(e)
            out.append(dict(m=m, t=t, w=wd, h=h, blk=blk, con=con, warps=warps, objs=objs, border=border))
        return out
    UNUSED = {0x0B, 0x69, 0x6A, 0x6B, 0x6D, 0x6E, 0x6F, 0x70, 0x72, 0x73, 0x74, 0x75, 0xCC, 0xCD, 0xCE, 0xE7, 0xED, 0xEE, 0xF1, 0xF2, 0xF3, 0xF4}

    def tilesets(self):
        out = []; o = self.at("tiles"); b, w = self.b, self.w
        for i in range(24 + (self.A["ver"] == "yellow")):
            q = o + i * 12; out.append(dict(blk=b[self.off((b[q], w(q + 1))):][:2048], gfx=b[self.off((b[q], w(q + 3))):][:1536], coll=self._list(w(q + 5)), grass=b[q + 10]))
        return out
    def _list(self, p):      # 歩けるマスの一覧（$FF で終わり）
        o = p if p < 0x4000 else self.off((1, p)); e = self.b.index(b"\xFF", o); return list(self.b[o:min(e, o + 64)])

    def hidden(self):
        """隠れている道具：[(地図, x, y, 道具の番号)]．並び順がそのまま「拾った」印の番号"""
        o = self.at("hitem"); b = self.b; out = []
        while b[o] != 0xFF:
            m, y, x = b[o:o + 3]; o += 3; it = 0
            for bk in [0x11] + list(range(0x3F, 0x11, -1)):
                if (bk + 1) * 0x4000 > len(b): continue
                s = bk * 0x4000
                while True:
                    s = b.find(bytes([y, x]), s + 1, (bk + 1) * 0x4000)
                    if s < 0: break
                    if b[s + 3] == 0x1D and (not hasattr(self, "_hp") or b[s + 4:s + 6] == self._hp):
                        if not hasattr(self, "_hp"): self._hp = b[s + 4:s + 6]
                        it = b[s + 2]; break
                if it: break
            out.append((m, x, y, it))
        return out

    def wild(self):
        out = []; b, w = self.b, self.w; o = self.at("wild")
        for m in range(248):
            q = self.off((self.A["wild"][0], w(o + m * 2))); r = []
            for _ in range(2):
                rate = b[q]; q += 1
                if rate: r.append((rate, [(b[q + i * 2], b[q + i * 2 + 1]) for i in range(10)])); q += 20
                else: r.append(None)
            out.append(r)
        return out
    def slots(self):      # 10 枠の出やすさ（256 分のいくつ）
        o = self.at("slots"); c = [self.b[o + i * 2] for i in range(10)]; return [c[0] + 1] + [c[i] - c[i - 1] for i in range(1, 10)]

    def rods(self):
        """すごいつりざおで釣れるもの → {地図: [(256 分のいくつ, レベル, 中の番号)]}"""
        b = self.b; o = self.at("rod"); out = {}
        while b[o] != 0xFF:
            if self.A["ver"] == "yellow": out[b[o]] = [(p, b[o + 2 + i * 2], b[o + 1 + i * 2]) for i, p in enumerate((0x66, 0x4C, 0x33, 0x1B))]; o += 9; continue
            q = self.off((3, self.w(o + 1))); n = b[q]; out[b[o]] = [(256 / n, b[q + 1 + i * 2], b[q + 2 + i * 2]) for i in range(n)]; o += 3
        return out

    # ---- ポケモン ----
    def mons(self):
        """中の番号（1〜190）の順に．図鑑の番号 0 は，けつばん"""
        b, w = self.b, self.w; out = []
        for i in range(1, 191):
            dex = b[self.at("dex") + i - 1]; nm = text(b, self.at("pname") + (i - 1) * 5, 5)
            if not dex: out.append(None); continue
            o = self.at("base") + (dex - 1) * 28 if dex < 151 or not self.A["mew"] else self.at("mew"); assert b[o] == dex, (i, dex)
            q = self.off((0xE, w(self.at("evos") + (i - 1) * 2))); ev = []; lv = []
            while b[q]:
                if b[q] == 2: ev.append((2, b[q + 1], b[q + 3])); q += 4
                else: ev.append((b[q], b[q + 1], b[q + 2])); q += 3
            q += 1
            while b[q]: lv.append((b[q], b[q + 1])); q += 2
            bk = next(k for lim, k in self.A["pic"] if (i <= lim if lim == 0x15 and i == 0x15 else i < lim and lim != 0x15))
            if i == 0xB6 and self.A["ver"] in ("blue", "yellow"): bk = 0xB
            out.append(dict(dex=dex, name=nm, base=list(b[o + 1:o + 6]), type=[b[o + 6], b[o + 7]], catch=b[o + 8], exp=b[o + 9], start=[x for x in b[o + 15:o + 19] if x], growth=b[o + 19], tm=b[o + 20:o + 27], evo=ev, learn=lv, pic=self.off((bk, w(o + 11))), dim=b[o + 10], pal=b[self.at("mpal") + dex]))
        return out
    def moves(self):
        o = self.at("moves"); nm = self.strings(self.at("mname"), 165); return [[nm[i]] + list(self.b[o + i * 6 + 1:o + i * 6 + 6]) for i in range(165)]
    def chart(self):
        o = self.at("chart"); out = []
        while self.b[o] != 0xFF: out.append(list(self.b[o:o + 3])); o += 3
        return out
    def pals(self):      # スーパーゲームボーイの色（4 色ずつ）
        o = self.at("mpal") + 152; v = np.frombuffer(self.b[o:o + 37 * 8], "<u2").astype(int); c = np.stack([v & 31, v >> 5 & 31, v >> 10 & 31], -1); return (c * 255 // 31).reshape(-1, 4, 3)
    def towns(self):
        """地図の番号 → 場所の名前"""
        b, w = self.b, self.w; o = self.at("town"); out = [text(b, self.off((0x1C, w(o + i * 3 + 1)))) for i in range(37)]; o += 37 * 3
        while b[o] != 0xFF and len(out) < 256:
            nm = text(b, self.off((0x1C, w(o + 2)))); out += [nm] * (b[o] - len(out)); o += 4
        return out
    def party(self, cls, no):
        """トレーナーの手持ち [(レベル, 中の番号)]"""
        b = self.b; c = cls - 200; o = self.off((0xE, self.w(self.at("tdata") + (c - 1) * 2)))
        for _ in range(no - 1): o = b.index(b"\0", o) + 1
        if b[o] != 0xFF: lv = b[o]; o += 1; out = []; 
        else:
            o += 1; out = []
            while b[o]: out.append((b[o], b[o + 1])); o += 2
            return out
        while b[o]: out.append((lv, b[o])); o += 1
        return out

    # ---- 絵 ----
    def pic(self, o):
        """圧縮された絵 → (高さ, 幅) の色番号 0〜3"""
        b = self.b; pos = [o * 8]
        def bit(): p = pos[0]; pos[0] += 1; return b[p >> 3] >> (7 - (p & 7)) & 1
        def bits(n):
            v = 0
            for _ in range(n): v = v << 1 | bit()
            return v
        w, h = bits(4), bits(4); order = bit(); size = w * h * 32; planes = [None, None]      # 2 ドットずつの数
        def rle():
            out = []; mode = bit()
            while len(out) < size:
                if mode:
                    while len(out) < size:
                        v = bits(2)
                        if not v: break
                        out.append(v)
                else:
                    n = 0
                    while bit(): n += 1
                    out += [0] * ((2 << n) - 1 + bits(n + 1))
                mode ^= 1
            a = np.array(out[:size], np.uint8).reshape(w * 4, h * 8).T; r = np.zeros((h * 8, w * 8), np.uint8); r[:, ::2] = a >> 1; r[:, 1::2] = a & 1; return r
        diff = lambda a: (np.cumsum(a, 1) & 1).astype(np.uint8)
        planes[order] = rle(); mode = 0
        if bit(): mode = 1 + bit()
        planes[1 - order] = rle(); f, s = order, 1 - order
        if mode == 0: planes[f], planes[s] = diff(planes[f]), diff(planes[s])
        else:
            planes[f] = diff(planes[f])
            if mode == 2: planes[s] = diff(planes[s])
            planes[s] ^= planes[f]
        return planes[0] | planes[1] << 1
    def glyphs(self):
        o = self.at("font"); a = np.frombuffer(self.b[o:o + 128 * 8], np.uint8).reshape(-1, 8, 1); return np.unpackbits(a, axis=2)


# ---- 素材づくりで使う，世代に共通の部品 ----
def outside(a):
    """外側の白（色 0）だけを透明にするための印"""
    h, w = a.shape; m = np.zeros((h + 2, w + 2), bool); m[0] = m[-1] = True; m[:, 0] = m[:, -1] = True; f = np.zeros_like(m); f[1:-1, 1:-1] = a == 0; f[0] = f[-1] = True; f[:, 0] = f[:, -1] = True
    while True:
        n = m.copy(); n[1:] |= m[:-1]; n[:-1] |= m[1:]; n[:, 1:] |= m[:, :-1]; n[:, :-1] |= m[:, 1:]; n &= f
        if (n == m).all(): return m[1:-1, 1:-1]
        m = n


def world(maps, start=0):
    """つながっている外の地図を，1枚の座標（歩くマス）に並べる → {地図: (x, y)}"""
    at = {start: (0, 0)}; q = [start]
    while q:
        m = q.pop(0); x, y = at[m]; a = maps[m]
        for d, (t, ya, xa) in a["con"].items():
            if t in at or not (maps.get(t) if isinstance(maps, dict) else maps[t]): continue
            b = maps[t]; at[t] = {"n": (x - xa, y - b["h"] * 2), "s": (x - xa, y + a["h"] * 2), "w": (x - b["w"] * 2, y - ya), "e": (x + a["w"] * 2, y - ya)}[d]; q.append(t)
    x0 = min(v[0] for v in at.values()); y0 = min(v[1] for v in at.values()); return {m: (v[0] - x0, v[1] - y0) for m, v in at.items()}
