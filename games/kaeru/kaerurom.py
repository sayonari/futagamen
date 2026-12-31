"""「カエルの為に鐘は鳴る」の ROM の読み取り（番地は逆アセンブルして確かめた物．NOTES.md）．numpy と標準の物だけで動く"""
import numpy as np


class Rom:
    def __init__(s, rom): s.r = rom
    def b(s, bank, a, n): p = (bank * 0x4000 + (a & 0x3FFF)) if a >= 0x4000 else a; return s.r[p:p + n]
    def w(s, bank, a): q = s.b(bank, a, 2); return q[0] | q[1] << 8
    def area(s, a):
        """場所 a（0〜15）→ 部屋の表の番地，横から見る場面か，横と縦の部屋数，絵の組"""
        q = s.b(7, 0x4000 + 8 * a, 8); return {"p": q[0] | q[1] << 8, "side": q[2], "w": q[3], "h": q[4], "set": q[5]}
    def rooms(s, a):
        """場所 a の部屋：(横, 縦) → 中身"""
        A = s.area(a); o = {}
        for y in range(A["h"]):
            for x in range(A["w"]): o[x, y] = s.room(8 if a else 7, s.w(7, A["p"] + 2 * (y * A["w"] + x)))
        return o
    def room(s, bank, p):
        v = []; c = None
        for _ in range(8):      # [並び 2，印]，印が $FF でなければ [次 2] が続く．印が立っていると，次へ進む
            q = s.b(bank, p, 5); i = q[0] | q[1] << 8
            if q[2] == 255: v.append((c, i, p + 3)); break
            v.append((c, i, p + 5)); c = q[2]; p = q[3] | q[4] << 8
        return v
    def layout(s, i):
        """部屋の並び 10×9（16×16 のかたまりの番号）"""
        a = s.w(7, 0x4648 + 2 * i) + 0x4000; bank = 0x18; p = 0x4B26
        while i >= s.w(7, p): bank += 1; p += 2
        return np.frombuffer(bytes(s.b(bank, a, 90)), np.uint8).reshape(9, 10)
    def ok(s, v): return all(i < 612 for _, i, _ in v) and v[-1][2] and len(v) < 7
    def blocks(s, st, cs):
        """絵の組 st と，部屋ごとの組 cs → かたまりごとの絵の番号 4 枚（左上，右上，左下，右下）"""
        t1 = s.w(0, 0x34F2 + 2 * st); t2 = s.w(0, 0x3501 + 2 * cs); n = s.r[0x34FC + st]; q = lambda a, k: list(s.b(0x17, a + 4 * k, 4))
        return [q(t1, k) if k < n else q(t2, k - n) for k in range(256)]
    def gfx(s, st, cs, rest):
        """8×8 の絵 256 枚．$00〜$3F は st，$C0〜$FF は cs，残りは rest（共通）"""
        g = bytearray(rest); a = s.w(0, 0x349E + 2 * st); g[0:0x400] = s.b(0x16, a, 0x400); a = s.w(0, 0x34A8 + 2 * cs); g[0xC00:0x1000] = s.b(0x16 if cs >= 16 else 0x15, a, 0x400); return bytes(g)
    def parts(s, a, p):
        """部屋の中身：絵の組，敵の組，出入口（8 バイトずつ），人や物（6 バイトずつ：印，番号，向きなど，横，縦，…），あとの表"""
        bk = 8 if a else 7; d = {"cs": s.b(bk, p, 1)[0], "c3": s.b(bk, p + 1, 1)[0]}; n = s.b(bk, p + 2, 1)[0]; p += 3; d["warp"] = [tuple(s.b(bk, p + 8 * i, 8)) for i in range(n)]; p += 8 * n
        n = s.b(bk, p, 1)[0]; p += 1; d["ob"] = [tuple(s.b(bk, p + 6 * i, 6)) for i in range(n)]; p += 6 * n
        if a == 0: d["enc"] = s.b(bk, p, 1)[0]; p += 1
        n = s.b(bk, p, 1)[0]; p += 1; d["re"] = [tuple(s.b(bk, p + 4 * i, 4)) for i in range(n)] if n < 9 else ["?"]; return d
    def kind(s, i): return s.b(7, 0x5D70 + 16 * i, 16)
    def foe(s, i): t = s.kind(i); return {"pw": t[8], "sp": t[9], "df": t[10], "fst": t[11], "hp": t[14]}
    def common(s): g = bytearray(4096); g[0x400:0x600] = s.b(0x13, 0x43E0, 0x200); g[0x800:0x900] = s.b(0x13, 0x5370, 0x100); g[0x900:0xBC0] = s.b(0x13, 0x4120, 0x2C0); return bytes(g)
FOE = [v for v in range(0x5C, 0x80) if v not in (0x65, 0x68, 0x6A, 0x73, 0x76, 0x78, 0x7B, 0x7C, 0x7E)] + [0x8F]
