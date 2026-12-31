"""セーラームーンの素材（手元の ROM から）：場面の並びと絵，人物と敵の姿，話の顔の絵とセリフ"""
import base64, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sailor
B = lambda b: base64.b64encode(bytes(b)).decode()


def icon(R, v, k, op=None):
    """人物を 1 ドット 1 文字（0 透明，1〜3 濃さ）の絵に：[左, 上, 幅, 高さ, 文字列]"""
    for k2, flip in ((k & 126, 0), (k | 1, 1)) if op is None else ((k, 0),):
        q = sailor.person(R, v, k2)
        if not q: continue
        x0, y0, L = q; w = max(e[0] for e in L) + 8 - x0; h = max(e[1] for e in L) + 16 - y0; g = [bytearray(w) for _ in range(h)]
        for x, y, t in reversed(L):
            for r in range(16):
                a, b = v[(t & 254) * 16 + r * 2], v[(t & 254) * 16 + r * 2 + 1]
                for c in range(8):
                    s = c if flip else 7 - c; n = (a >> s & 1) | (b >> s & 1) << 1
                    if n: g[y - y0 + r][x - x0 + c] = n
        if any(map(any, g)):
            if flip: pass
            while not any(g[0]): g.pop(0); y0 += 1
            while not any(g[-1]): g.pop()
            return [x0, y0, w, len(g), "".join(map(str, b"".join(g)))]
    return None


def build(g, theme, rom):
    R = sailor.Rom(rom); D = {"tset": {}, "map": {}, "scene": [], "icon": [], "face": [], "talk": [], "text": [R.text(i) for i in range(0x90)]}; ic = {}; faces = {}
    for st, n in enumerate(sailor.STN):
        row = []
        for i in range(n):
            t, m, s = R.scene(st, i); x, w = R.pos(s); row.append([t, m, x, w])
            if t not in D["tset"]: a, q = R.tset(t); D["tset"][t] = [B(a), B(q)]
            if m in D["map"]: continue
            c, up, dn, E = R.map(m); v = R.sprites(m); L = []
            for e in E:
                p = icon(R, v, e[6] & 127); key = json.dumps(p)
                if p and key not in ic: ic[key] = len(D["icon"]); D["icon"].append(p)
                L.append([e[1] | e[2] << 8, e[3], e[4] | e[5] << 8, e[7], ic[key] if p else -1, e[0]])
            D["map"][m] = [B(c), up[:w // 16], dn[:w // 16], L]
        D["scene"].append(row); T = []
        for k in range([0x12, 0x14, 0x10, 11][st]):
            if st == 3 and k > 10: break
            o = []
            for t, f, act in R.talk(st, k):
                if f not in faces: faces[f] = len(D["face"]); D["face"].append([B(R.unz(f[0], f[1])[:0x800]), B(R.unz(f[2], f[3])[:240])])
                o.append([t, faces[f], act])
            T.append(o)
        D["talk"].append(T)
    v = R.sprites(4); D["item"] = [icon(R, v, k, 1) for k in (13, 14, 15, 16)]; D["font"] = B(R.unz(5, 0x4000)); D["chars"] = sailor.FONT[:127]; D["moon"] = [icon(R, R.sprites(0), 0, 1), icon(R, v, 0, 1)]
    open(os.path.join(theme, "assets", "data.js"), "w").write("window.SAILOR=" + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n")
