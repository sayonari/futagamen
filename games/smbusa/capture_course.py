"""20 のコースの全部の区画の地図と，落ちている物・敵の絵をゲーム自身から集める → .cache/smbusa/course/（ROM 由来の絵なので git には入れない）． python3 games/smbusa/capture_course.py
区画へ入る：いまの区画の行き先の表（$051D〜．画面ごとに コース，区画<<4|画面）を書きかえ，場面を変える印 $0627 を 1 にする → ゲームが地形を作業用メモリ $6000〜（1 画面 15×16 マス）に開く
地形の絵：マスの番号の上 2 ビット＝色，4 枚の絵の番号は ROM の固定の所の表．敵：$7B00〜（画面ごとに 数，[種類, 横<<4|縦]…）"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from usa import boot, choose, CACHE
import gamelib
OUT = os.path.join(CACHE, "course")
PAL = "666666002a881412a73b00a45c007e6e0040670600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d003887000c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8fffbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000"
RGB = np.array([[int(PAL[i * 6 + j:i * 6 + j + 2], 16) for j in (0, 2, 4)] for i in range(64)], np.uint8)
def full(n): n.poke(0x4C2, 0x3F); n.poke(0x4C3, 2); n.poke(0x4ED, 5)


def enter(n, st, l, a, p=0, wait=110):
    n.load_state(st); n.run(1); full(n)
    for i in range(10): n.poke(0x51D + 2 * i, l); n.poke(0x51E + 2 * i, a << 4 | p)
    n.poke(0x534, 1); n.poke(0x635, min(6, l // 3)); n.poke(0x627, 1)
    for _ in range(wait): n.run(1); full(n)


def men(n, near=None):
    """人物の表を，くっついた物ごとの絵にする → [(x, y, 絵)]"""
    c = np.frombuffer(bytes(n.vpeek(0, 0x2000)), np.uint8).reshape(512, 2, 8, 1); b = np.unpackbits(c, axis=3); T = (b[:, 0] + b[:, 1] * 2).astype(np.uint8); P = [int(v) & 63 for v in n.vpeek(0x3F10, 16)]; q = n.ram[0x200:0x300].reshape(64, 4)
    L = [(int(s[3]), int(s[0]) + 1, int(s[1]), int(s[2])) for s in q if s[0] < 0xE8 and not (s[3] < 24 and 40 < s[0] < 120) and (near is None or -6 <= int(s[3]) - near[0] <= 14 and abs(int(s[0]) + 1 - near[1]) <= 4)]; G = []
    for s in L:
        m = [g for g in G if any(abs(s[0] - t[0]) <= 8 and abs(s[1] - t[1]) <= 16 for t in g)]; g = [s]
        for k in m: g += k; G.remove(k)
        G.append(g)
    out = []
    for g in G:
        x0, y0 = min(s[0] for s in g), min(s[1] for s in g); w, h = max(s[0] for s in g) + 8 - x0, max(s[1] for s in g) + 16 - y0
        if w > 64 or h > 64: continue
        im = np.zeros((h, w, 4), np.uint8)
        for x, y, t, a in sorted(g, key=lambda s: -L.index(s)):
            m = np.vstack([T[(t & 1) * 256 + (t & 254)], T[(t & 1) * 256 + (t & 254) + 1]]); m = m[:, ::-1] if a & 64 else m; m = m[::-1] if a & 128 else m
            for v in (1, 2, 3): im[y - y0:y - y0 + 16, x - x0:x - x0 + 8][m == v] = tuple(RGB[P[(a & 3) * 4 + v]]) + (255,)
        ys, xs = np.nonzero(im[..., 3])
        if len(ys) > 20: out.append((x0 + int(xs.min()), y0 + int(ys.min()), im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]))
    return out


def watch(n, pics, only=None, alone=False):
    """いま画面にいる物（$90＋番号 種類，$51＋番号 1＝いる）の絵を集める"""
    G = None; cx, cy = int(n.ram[0x4BE]) * 256 + int(n.ram[0x4C0]), int(n.ram[0xCA]) * 240 + int(n.ram[0xCB])
    for i in range(9):
        t = int(n.ram[0x90 + i])
        if not n.ram[0x51 + i] or t >= 0x46 and t < 0x5C or t > 0x70 or only and t not in only: continue
        x, y = int(n.ram[0x15 + i]) * 256 + int(n.ram[0x29 + i]) - cx, int(n.ram[0x1F + i]) * 256 + int(n.ram[0x33 + i]) - cy
        G = men(n, (x, y)) if alone else G or men(n)
        me = int(n.ram[0x14]) * 256 + int(n.ram[0x28]) - cx, int(n.ram[0x1E]) * 256 + int(n.ram[0x32]) - cy
        for x0, y0, im in G:
            if not alone and abs(x0 - me[0]) < 9 and abs(y0 - me[1]) < 12: continue      # 自分
            if abs(x0 + im.shape[1] / 2 - x - 8) < 12 and abs(y0 + im.shape[0] / 2 - y - 8) < 14: e = pics.setdefault(t, {}).setdefault(im.tobytes() + bytes(im.shape[:2]), [0, im]); e[0] += 1; break


def enemies(raw, pages):
    i = 0; out = []
    for p in range(pages):
        c = raw[i]
        if not 0 < c < 42: break
        for k in range(i + 1, i + c, 2): out.append([p, raw[k + 1] >> 4, raw[k + 1] & 15, raw[k]])
        i += c
    return out


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True); n = boot(); S0 = n.save_state(); ST = []
    for w in range(7):          # ワールドごとに，選ぶ画面で コースの番号を書いて始める（敵の絵の組が そのワールドの物になる）
        n.load_state(S0); n.run(1); c0 = 16 if w == 5 else 3 * w; n.poke(0x531, c0); n.poke(0x4E7, c0); n.poke(0x635, w);          # 6-1 は 流砂の上で始まるので 6-2 から
        n.press("a", 5, 250)
        n.run(240)
        full(n); ST.append(n.save_state())
    st = ST[0]; prg = gamelib.prg(gamelib.rom_bytes(gamelib.game("smbusa"))); f0 = n.frames
    # 4 枚の表：1-1 の最初の画面で，同じ番号のマスがいつも同じ 4 枚になる組を作り，ROM の中で探す
    enter(n, st, 0, 2); M = np.frombuffer(bytes(n.peek(0x6000, 240)), np.uint8).reshape(15, 16); QT = None
    for nt in range(4):
        N = np.frombuffer(bytes(n.vpeek(0x2000 + nt * 0x400, 0x3C0)), np.uint8).reshape(30, 32); K = {int(M[y, x]): bytes(int(v) for v in N[y * 2:y * 2 + 2, x * 2:x * 2 + 2].ravel()) for y in range(14) for x in range(16)}
        T = [{o for o in range(0x1C000, 0x1FF00) if all(prg[o + (k & 63) * 4:o + (k & 63) * 4 + 4] == K[k] for k in K if k >> 6 == b)} for b in range(4)]; base = [o for o in sorted(T[1]) if o + 0xEC in T[2] and o + 0x19C in T[3] and o - 0x8C in T[0]]
        if len(base) == 1: QT = (base[0] - 0x8C, base[0], base[0] + 0xEC, base[0] + 0x19C)
    assert QT, "マスの表が見つからない"
    D = {"area": {}, "men": {}}; pics = {}
    for l in range(20):
        Q = [0]; seen = {0}
        while Q:
            a = Q.pop(0); enter(n, ST[l // 3], l, a); q = n.ram; assert q[0x531] == l and q[0x532] == a, (l, a); pages = int(q[0x53F]) + 1; hz = int(q[0xEC]); ptr = [int(v) for v in q[0x51D:0x531]][:pages * 2]
            M = np.frombuffer(bytes(n.peek(0x6000, pages * 240)), np.uint8).reshape(pages, 15, 16); pal = [int(v) & 63 for v in n.vpeek(0x3F00, 16)]; b = np.unpackbits(np.frombuffer(bytes(n.vpeek(0x1000, 0x1000)), np.uint8).reshape(256, 2, 8, 1), axis=3); C = b[:, 0] + b[:, 1] * 2; im = np.zeros((pages, 240, 256, 3), np.uint8)
            for p, y, x in np.ndindex(pages, 15, 16):
                t = int(M[p, y, x]); o = QT[t >> 6] + (t & 63) * 4; c = RGB[[pal[0]] + pal[(t >> 6) * 4 + 1:(t >> 6) * 4 + 4]]
                for k in range(4): im[p, y * 16 + k // 2 * 8:y * 16 + k // 2 * 8 + 8, x * 16 + k % 2 * 8:x * 16 + k % 2 * 8 + 8] = c[C[prg[o + k]]]
            Image.fromarray(np.concatenate(im, 1 if hz else 0)).quantize(16, dither=Image.Dither.NONE).save(os.path.join(OUT, "%d_%d.png" % (l, a)), optimize=True)
            E = enemies(bytes(n.peek(0x7B00, 0x100)), pages); D["area"]["%d_%d" % (l, a)] = {"n": pages, "h": hz, "ptr": ptr, "m": ["".join("%02x" % v for v in M[p].ravel()) for p in range(pages)], "en": E}
            for p in range(pages):
                if ptr[2 * p] == l and ptr[2 * p + 1] >> 4 not in seen and ptr[2 * p + 1] >> 4 < 10: seen.add(ptr[2 * p + 1] >> 4); Q.append(ptr[2 * p + 1] >> 4)
    print("区画", len(D["area"]), "コマ", n.frames - f0, flush=True)
    # 草から出る物：1-1 の草の番号を書きかえ，ぬいて投げる
    for t in range(0x43, 0x4D):
        enter(n, st, 0, 2); n.wpoke(0x6000 + 12 * 16 + 8, t); n.poke(0x28, 128); n.poke(0x32, 172); n.run(40); n.press("b", 6, 0)
        for k in range(110):
            full(n); n.run(1)
            if k == 70: n.hold("up", "b")
            if k == 76: n.pad = 0
            if (4 if t in (0x43, 0x4A) else 20) < k < 70: watch(n, pics, range(0x32, 0x46), True)
    # 裏の世界の キノコ：薬の草（$49）と キノコの印（$41）を 1-1 に置き，薬を投げて 扉に入る
    enter(n, st, 0, 2); n.wpoke(0x6000 + 12 * 16 + 8, 0x49); n.wpoke(0x6000 + 12 * 16 + 6, 0x41); n.poke(0x28, 128); n.poke(0x32, 172); n.run(40); n.press("b", 6, 70); n.press("b", 6, 60)
    for _ in range(150):
        d = [i for i in range(9) if n.ram[0x51 + i] and n.ram[0x90 + i] == 0x3C]
        if n.ram[0x628] == 2: watch(n, pics, (0x3F,), True); n.pad = 0
        elif d: v = int(n.ram[0x29 + d[0]]) - int(n.ram[0x28]); n.hold("right" if v > 2 else "left" if v < -2 else "up")
        n.run(1)
    n.pad = 0; W = {}
    for k, A in D["area"].items():
        for p, x, y, t in A["en"]:
            if (t < 0x46 or 0x5C <= t < 0x70) and y < 14: W.setdefault(t, []).append((k, p, x, y))
    for t, L in sorted(W.items()):
        for k, p, x, y in L[:2]:
            if t in pics and sum(e[0] for e in pics[t].values()) > 25: break
            l, a = map(int, k.split("_")); hz = D["area"][k]["h"]; enter(n, ST[l // 3], l, a, max(0, p - 1), 70); pos = int(n.ram[0x14 if hz else 0x1E]) * 256 + (120 if hz else 100); end = D["area"][k]["n"] * (256 if hz else 240) - 130
            for i in range(230):          # 自分の位置を書いて空中を運び，画面を流す（敵は画面のはしで出る）
                pos = min(end, pos + 3) if i < 150 else pos; q = pos // 256, pos % 256
                for b, v in zip((0x14, 0x28, 0x1E, 0x32) if hz else (0x1E, 0x32, 0x14, 0x28), q + ((0, 36) if hz else (0, 120))): n.poke(b, v)
                full(n); n.run(1)
                if i % 2 == 0: watch(n, pics)
    x = y = row = 0; S = np.zeros((1200, 400, 4), np.uint8); P = {}; ic = {}
    for t, d in pics.items(): top = max(e[0] for e in d.values()); ic["o%02x" % t] = min((e for e in d.values() if e[0] >= top * (.6 if t > 0x31 else .3)), key=lambda e: e[1].shape[0] * e[1].shape[1])[1]
    for k in sorted(ic, key=lambda k: -ic[k].shape[0]):
        h, w = ic[k].shape[:2]
        if x + w > 400: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = ic[k]; P[k] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(OUT, "men.png"), optimize=True); D["men"] = P; json.dump(D, open(os.path.join(OUT, "data.json"), "w")); print("絵", sorted(P), "無い種類", sorted({hex(t) for t in W} - {hex(int(k[1:], 16)) for k in P}), "コマ", n.frames - f0)
