"""配線の解き方（試験用）：切れ端が残らず，全部の端末が1つにつながる向きを探す"""
import sys; sys.setrecursionlimit(9000)
PIN = [0, 3, 12, 3 | 12 << 4, 15, 9, 5, 6, 10, 11, 13, 7, 14, 5 | 10 << 4, 9 | 6 << 4, 2, 8, 1, 4]
CW = [0, 2, 1, 3, 4, 6, 7, 8, 5, 10, 11, 12, 9, 14, 13, 16, 17, 18, 15]
D = [(1, -1, 2), (2, 1, 1), (4, -16, 8), (8, 16, 4)]
AL = [p & 15 | p >> 4 for p in PIN]


def orbit(v):
    o = [v]
    while CW[o[-1]] != v: o.append(CW[o[-1]])
    return o


def online(m, strict=True):
    """端末を全部含む組があるか．決まっていないマスは None"""
    T = [i for i in range(256) if m[i] and m[i] >= 15]
    seen, st = {(T[0], 0)}, [(T[0], 0)]
    while st:
        i, c = st.pop(); p = PIN[m[i]] >> 4 * c & 15
        for b, d, o in D:
            if not p & b: continue
            v = m[i + d]
            if v is None: return True
            u = PIN[v]; k = 0 if u & o else 1 if u >> 4 & o else -1
            if k >= 0 and (i + d, k) not in seen: seen.add((i + d, k)); st.append((i + d, k))
    return all((t, 0) in seen for t in T)


def solve(m):
    S = {i: set(orbit(v)) for i, v in enumerate(m) if v}; T = [i for i in S if m[i] >= 15]
    def prop(S, q):
        q = list(q)
        while q:
            i = q.pop()
            for b, d, o in D:
                j = i + d; mine = {bool(AL[v] & b) for v in S[i]} if i in S else {False}
                if j in S:
                    keep = {v for v in S[j] if bool(AL[v] & o) in mine}
                    if not keep: return False
                    if keep != S[j]: S[j] = keep; q.append(j)
                elif False not in mine: return False
                else:
                    keep = {v for v in S[i] if not AL[v] & b}
                    if keep != S[i]: S[i] = keep; q.append(i)
        return True
    def closed(S):      # 決まった所だけで閉じてしまった組が，全部の端末を含まなければ行き止まり
        f = [0] * 256
        for i, s in S.items(): f[i] = next(iter(s)) if len(s) == 1 else None
        for t in T:
            if f[t] is None: continue
            seen, st, op, n = {(t, 0)}, [(t, 0)], False, 1
            while st and not op:
                i, c = st.pop(); p = PIN[f[i]] >> 4 * c & 15
                for b, d, o in D:
                    if not p & b: continue
                    v = f[i + d]
                    if v is None: op = True; break
                    u = PIN[v]; k = 0 if u & o else 1 if u >> 4 & o else -1
                    if k >= 0 and (i + d, k) not in seen: seen.add((i + d, k)); st.append((i + d, k)); n += v >= 15
            if not op: return n == len(T)
        return True
    def go(S, q):
        if not prop(S, q) or not closed(S): return None
        r = [i for i in S if len(S[i]) > 1]
        if not r: f = [0] * 256; [f.__setitem__(i, next(iter(s))) for i, s in S.items()]; return f if online(f) else None
        i = min(r, key=lambda i: (len(S[i]), -sum(len(S.get(i + d, ())) < 2 for _, d, _ in D)))
        for v in sorted(S[i]):
            R = {k: set(s) for k, s in S.items()}; R[i] = {v}; a = go(R, [i])
            if a: return a
        return None
    return go(S, list(S))
