"""ゲームボーイ版 ドラゴンクエストI・II の ROM の表を読む部品（NOTES.md に形の説明）"""
import struct
class Rom:
    AREA = 0x3F46
    def __init__(s, rom): s.r = rom
    def o(s, b, a): return a if a < 0x4000 else b * 0x4000 + a - 0x4000
    def b(s, b, a, n): o = s.o(b, a); return s.r[o:o + n]
    def w(s, b, a): return struct.unpack("<H", s.b(b, a, 2))[0]
    def areas(s):
        """場所の番号 → [(番地, バンク)]（階ごとの見出し）"""
        out = {}; k = 1; heads = []
        while True:
            q = s.r[s.AREA + 3 * k:s.AREA + 3 * k + 3]; a, bk = q[0] | q[1] << 8, q[2]
            if not (0x4000 <= a < 0x8000 and 0x50 <= bk < 0x7F): break
            heads.append((bk, a)); k += 1
        for i, (bk, a) in enumerate(heads):
            L = []; p = a; end = 0x8000
            while p < end:
                q = s.b(bk, p, 3); d = q[0] | q[1] << 8
                if not (0x4000 <= d < 0x8000 and q[2] == bk or 0x50 <= q[2] < 0x7F and 0x4000 <= d < 0x8000): break
                if d > p: end = min(end, d)
                L.append((q[2], d)); p += 3
            out[i + 1] = L
        return out
    def head(s, bk, a):
        q = s.b(bk, a, 11); return dict(w=q[0], h=q[1], d9=q[2] | q[3] << 8, d8=q[4], tiles=q[5] | q[6] << 8, attr=q[7] | q[8] << 8, db=q[9] | q[10] << 8, bank=bk, ch=a + 11)
    def grid(s, h):
        W, H = h["w"] * 16, h["h"] * 16; g = bytearray(W * H)
        for cy in range(h["h"]):
            for cx in range(h["w"]):
                p = s.w(h["bank"], h["ch"] + 2 * (cy * h["w"] + cx)); d = s.b(h["bank"], p, 256)
                for y in range(16): g[(cy * 16 + y) * W + cx * 16:(cy * 16 + y) * W + cx * 16 + 16] = d[y * 16:y * 16 + 16]
        return W, H, g

    # ---- 絵 ----
    def unpack(s, bk, a):
        """LZ の一種：長さ2・目印1・並び．目印のあとは（位置の下，上4ビット＝位置の上・下4ビット＝長さ−4（15 なら続きの1バイト＋0x13））．位置は書き先の頭から（絵の長さを越える時は 0x1000 を引く．負の所は 0）"""
        p = s.o(bk, a); r = s.r; n = r[p] | r[p + 1] << 8; m = r[p + 2]; p += 3; out = bytearray()
        while len(out) < n:
            c = r[p]; p += 1
            if c != m: out.append(c); continue
            q = r[p] | (r[p + 1] >> 4) << 8; k = (r[p + 1] & 15) + 4; p += 2
            if q >= n: q -= 0x1000
            if k == 0x13: k = r[p] + 0x13; p += 1
            for _ in range(k):
                if len(out) >= n: break
                out.append(out[q] if 0 <= q < len(out) else 0); q += 1
        return bytes(out)

    # ---- 敵 ----
    MONS = 122      # 1〜40＝I，41〜122＝II
    def mon(s, k):
        """k＝1〜．能力・もらえる物・絵（w×h マス，絵の番号，色の番号）"""
        q = s.b(0x34, 0x6ABE + 18 * (k - 1), 18); d = s.b(0x30, 0x731E + 3 * (k - 1), 3); c = s.b(0x30, 0x748C + 3 * (k - 1), 3)
        return dict(agi=q[0], atk=q[1], df=q[2], hp=q[3], raw=q, w=d[0], h=d[1], pic=c[1], pal=c[2], g=q[5] | (q[14] >> 6) << 8 | (q[15] >> 7) << 10, ex=q[16] | q[17] << 8)
    def monpic(s, m):
        p = m["pic"]; b, p = (0x31, p) if p < 0x3F else (0x32, p - 0x3F) if p < 0x76 else (0x33, p - 0x76)
        return s.unpack(b, s.w(b, 0x4001 + 2 * p)), s.b(0x33, 0x5216 + 8 * m["pal"], 8)
    # ---- 文 ----
    def text(s, b, a, end=0xF0):
        """F0 で終わる名前を1つ → (文, 次の番地)"""
        o = ""
        while True:
            c = s.b(b, a, 1)[0]; a += 1
            if c == end: break
            if c == 0xE5: o += KANJI[s.b(b, a, 1)[0]]; a += 1; continue
            o += FONT[c + 1] if c + 1 < len(FONT) else " " if c == 0xB0 else "<%02X>" % c
        import unicodedata
        return unicodedata.normalize("NFC", o.replace("゛", "\u3099").replace("゜", "\u309a")), a
    def names(s, b, a, n):
        o = []
        for _ in range(n): t, a = s.text(b, a); o.append(t)
        return o

    # ---- 人と宝箱（階ごとの物の並び）と，出来事の文 ----
    def things(s, k, f, game=None):
        """場所 k の f 階に置かれる物 [(種類, 絵, x, y, 出来事の番号, 動き)]．場面によって並びが替わるので，あるだけ集めて重なりを除く"""
        p = s.w(2, 0x57C6 + 2 * k) if k else s.w(2, 0x57C6); q = s.w(2, p + 2 * (f if k else game)); L = []; e = q + 2; lim = 0x8000
        while e < lim and len(L) < 24:
            a = s.w(2, e)
            if not 0x57C6 < a < 0x8000: break
            if a > q: lim = min(lim, a)
            o = []
            while s.b(2, a, 1)[0] != 0xFF and len(o) < 40: o.append(tuple(s.b(2, a, 6))); a += 6
            L.append(o); e += 2
        return L
    def script(s, k, i, n=80):
        bk, t = (0x11, 0x4052) if k < 14 else (0x12, 0) if k < 0x2E else (0x13, 0)
        if not t: t = s.w(bk, 0x4009)
        p = s.w(bk, s.w(bk, t + 2 * k) + 2 * i) if bk == 0x11 else s.w(bk, s.w(bk, t + 2 * k) + 2 * i); o = []
        for j in range(n): o.append(s.w(bk, p + 2 * j) if p + 2 * j < 0x7FFE else 0xFFFF)
        return o
    def gift(s, k, i):
        """出来事 i でもらえる物：(印の番号, 種類, 数)．g＝ゴールド，i＝道具（names の通し番号），c＝紋章，t＝わな，n＝からっぽ"""
        c = s.script(k, i); fl = c[1] if c[0] == 0xFF01 else None; KIND = {0xFF11: "g", 0xFF63: "g", 0xFF1E: "i", 0xFF3F: "i", 0xFF46: "c", 0xFF4F: "t"}; j = 0
        while j < len(c) - 1 and c[j] != 0xFFFF:
            if c[j] in KIND: return fl, KIND[c[j]], c[j + 1]
            j += 1
        return fl, "n", 0
    def floor(s, k, f, game=None):
        """足もとに落ちている（調べると出る）物 [(印の番号, x, y, 出来事の番号)]"""
        p = s.w(4, 0x4908 + 2 * k); p = s.w(4, p + 2 * (f if k else game)); o = []
        while s.w(4, p) != 0xFFFF and len(o) < 30: q = s.b(4, p, 7); o.append((q[0] | q[1] << 8, (q[2] | q[3] << 8) >> 4, (q[4] | q[5] << 8) >> 4, q[6])); p += 8
        return o

FONT = ("\0" "0123456789ABCDEFGHIJKLMNOPQRSTU" "VWXYZあいうえおかきくけこさしすせそたちつてとなにぬねのはひ" "ふへほまみむめもやゆよらりるれろわをんぁぃぅぇぉっゃゅょアイウエ"
        "オカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤ" "ユヨラリルレロワヲンァィゥェォッャュョ゛゜＊「」？！…。～ー／●" "★☾♥◆・：ЕЛ￣©▶ⅠⅡ＆")
KANJI = ("王子女上下大中小父年月日今人入足山少兵士方水火空世北西兄生心会舟" "申古全石災夫作木早目正平和手呪来私出光本当守向次々礼合元一二三十"
         "気力体伝先町休与何母去仲天地口名不明知分内村切衣相近羽代太赤止泊" "丈好以四海供変沈商沖立引灯台玉味半部化死回助共姫支亡耳神必巨虹忘"
         "広行板使見呼主店安失外用夕老治占乱自同住友冷込文由吹封忙取品久血" "決雨洞所彼果金盗恐辺歩研究沼命色無宝活幼犯杯財返枚求性攻効投東穴" "臣川決")
