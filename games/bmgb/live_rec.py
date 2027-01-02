"""曲を本物で最初から最後まで流し，下画面へ渡す値・上の画面・音を記録する（下画面「ライブ」の確かめと動画づくりの元）
  python3 games/bmgb/live_rec.py <bmgb|bmgb2|bmgb3> <good|normal|bad|mixed|late|none> [何コマごと] [右へ何曲] [magic] → .cache/<id>/rec_<弾き方>.pkl
  good … ほぼ全部 GREAT ／ normal … ときどき外し，ずれもある ／ bad … ほとんど押さない ／ mixed … よく弾き，途中で続けて外し，また弾く ／ late … 始めの8個を外し，あとは全部弾く（追い抜きの確かめ用） ／ none … ひとつも押さない"""
import os, pickle, random, sys
R = os.path.join(os.path.dirname(os.path.realpath(__file__)), "..", ".."); sys.path.insert(0, os.path.join(R, "tools"))
import gamelib
from nesrun import Nes, ROOT
KEY = {1: "right", 2: "left", 4: "up", 8: "down", 16: "a", 32: "b", 64: "select", 128: "start"}


def notes(n, pop, flag=True):
    """音符の入れ物を {ページ: (キー 0〜 か -1, 高さ, 押した印か 通りすぎた印)} で返す"""
    out = {}; easy = pop and n.peek(0xC548)[0]      # かんたんな形では，ひとりでに鳴る音符が種類 5 で流れる
    for p in range(0xC9, 0xDE if flag else 0xDB) if pop else range(0xC2, 0xD6):
        b = n.peek(p << 8, 0x32); k = (int(b[0x20]) if (6 if easy else 4) <= b[0] <= 8 and b[0x20] < 5 and not (flag and b[0x24]) and not (b[0] == 8 and b[0xA] == 3) else -1) if pop else int(b[0]) - 1 if 1 <= b[0] <= 6 else -1; out[p] = (k, int(b[5]), int((b[0x24] if flag else 0) if pop else b[0x30]), int(b[0] if pop else b[0xA]))
    return out


class Player:
    """音符が線に来たら押す．plan(k)＝k 個めの音符を，何ドットずらして押すか（None＝押さない）"""
    def __init__(s, n, plan, gid="bmgb"): s.n, s.plan, s.k, s.want, s.last, s.long, s.pop = n, plan, 0, {}, set(), {}, gid.startswith("popn"); s.mid = {"popndis": 0x6B, "popnani": 0x73}.get(gid, 0x79)

    def step(s):
        n = s.n; m = None if s.pop else n.peek(0xD151, 6); k = set(); N = notes(n, s.pop, s.mid == 0x73)
        for p, (key, h, press, st) in N.items():
            if key < 0 or not s.pop and st != 2: s.want.pop(p, None); continue
            if p not in s.want or h < s.want[p][1] - 4: s.want[p] = [s.plan(s.k), 0, 0]; s.k += 1
            w = s.want[p]; w[1] = h
            if w[0] is None or not s.pop and press or w[2] > (0 if s.pop else 2): continue
            o = (-5 if w[0] == -6 and s.mid == 0x73 else max(-3, min(4, w[0]))) if s.pop else w[0]      # popnani の -5 は，早すぎて BAD だけ増える押し方
            if s.mid + o - (1 if s.pop else 3) <= h <= s.mid + o + (1 if s.pop else 2): b = ["left", "up", "right", "b", "a"][key] if s.pop else next(KEY[v] for v in KEY if m[key] & v); k.add((b, p))
        new = {q for q in k if q[0] not in s.last}; n.pad = 0      # 同じボタンは，いちど離してから押し直す
        for q in new:
            s.want[q[1]][2] += 1
            if s.pop and N[q[1]][3] == 8: s.long[q[1]] = q[0]      # 押し続ける音符（popndis の種類 8）：消えるまで離さない
        s.long = {p: b for p, b in s.long.items() if N[p][0] >= 0 and N[p][3] == 8 and N[p][1] >= s.mid - 4}
        s.last = {q[0] for q in new} | set(s.long.values())
        if s.last: n.hold(*s.last)


def plan(mode):
    r = random.Random(5)
    def f(k):
        q = r.random(); d = r.choice([-6, -5, -4, 4, 5, 6])
        if mode == "good": return 0
        if mode == "normal": return None if q < 0.10 else d if q < 0.45 else 0
        if mode == "bad": return 0 if q < 0.12 else None
        if mode == "none": return None
        if mode == "late": return None if k < 8 else 0
        return None if 40 <= k < 52 else 0
    return f


def record(gid, mode, tail=1500, every=2, song=0, magic=False):
    G = gamelib.game(gid); pop = gid.startswith("popn"); n = Nes(game=gid); n.run(2); n.load_state(pickle.load(open(os.path.join(ROOT, ".cache", gid, ("msel.st" if magic else "psel.st") if pop else "fsel.st"), "rb"))); P = gamelib.points(G, ext=True)
    n.sound = []; p = Player(n, plan(mode), gid); out = []; f = 0; end = None; ran = 0
    for _ in range(song): n.press("down" if gid in ("bmgb2", "bmgb3") else "right", 5, 60)
    if not pop: n.press("a", 5, 0)
    C0 = {"popndis": 0xC551, "popnani": 0xC54F}.get(gid, 0xC46E); K = 3 if pop else 4; jud = lambda: [int(n.peek(C0 + 2 * i)[0]) | int(n.peek(C0 + 1 + 2 * i)[0]) << 8 for i in range(K)]
    mid = {"popndis": 108, "popnani": 115.5}.get(gid, 0)      # 消える直前の高さで見た，GREAT のまん中（速さを替えて実測）
    keys = [[0] * K for _ in range(5 if pop else 6)]; side = [0, 0, 0]; a, ja = notes(n, pop, gid == "popnani"), jud(); odd = lastj = peak = 0; bcd = lambda v: int(v >> 4) * 10 + int(v & 15)
    chain = (lambda: bcd(n.peek(0xCA52)[0]) * 100 + bcd(n.peek(0xCA51)[0])) if pop else (lambda: int(n.peek(0xD1CA)[0]) * 100 + int(n.peek(0xD1CB)[0]) * 10 + int(n.peek(0xD1CC)[0]))
    use = set()      # 1 コマごとに見た「正解」：どのキーの音符が，どの判定で，早かったか遅かったか
    while f < 16000 and (end is None or f < end + tail):
        v = None
        if pop and not ran:
            n.pad = 0
            if f % 90 < 5: n.hold("a")
        else: p.step()
        n.run(1); b, jb = notes(n, pop, gid == "popnani"), jud(); new = [i for i in range(K) for _ in range(max(0, jb[i] - ja[i]))]; use |= {q for q in b if b[q][0] >= 0}
        if new: lastj = f; peak = max(peak, chain())
        if ran * every > 3000 and f - lastj > 1700: break      # 最後の判定から 28 秒たったら終わり
        if new and sum(ja) + len(new) == sum(jb):
            if pop:
                gone = sorted([(abs(a[q][1] - mid) + (99 if b[q][2] else 0), a[q][0], a[q][1]) for q in a if a[q][0] >= 0 and b[q][0] < 0])
                for q, e in zip(new, gone):
                    keys[e[1]][q] += 1
                    if q < 2: side[1 if q == 0 else 0 if e[2] < mid else 2] += 1
                odd += len(new) - len(gone)
            else:
                hit = [(b[q][1], a[q][0]) for q in a if a[q][0] >= 0 and not a[q][2] and b[q][2]]; gone = [a[q][0] for q in a if a[q][0] >= 0 and not a[q][2] and not b[q][2] and b[q][0] < 0]; h = [q for q in new if q < 3]
                for q, e in zip(h, sorted(hit, key=lambda e: abs(e[0] - 120))): keys[e[1]][q] += 1; side[1 if q == 0 else 0 if e[0] < 120 else 2] += 1
                for q, e in zip([q for q in new if q == 3], gone): keys[e][3] += 1
                odd += abs(len(h) - len(hit)) + abs(len(new) - len(h) - len(gone))
        a, ja = b, jb
        if f % every == 0: out.append((gamelib.read_all(n, P), n.frame.copy()))
        v = out[-1][0]; on = v["p1"] > 63 and v["p3"] > 63 if pop else v["run"] > 0; ran += on
        if end is None and ran > 1800 and not on and (pop or not v["bank"]): end = f      # $D17C は途中でも一瞬 0 になるので，バンクも見る
        if end is not None and f == end + 500: n.press("a", 5, 0)
        f += 1
    pickle.dump({"steps": out, "every": every, "end": end, "sound": n.sound, "truth": {"keys": keys, "dir": side, "odd": odd, "max": peak, "j": ja, "pages": [hex(x) for x in sorted(use)]}}, open(os.path.join(ROOT, ".cache", gid, "rec_%s%s.pkl" % (mode + ("_magic" if magic else ""), "" if every == 2 and not song else "_%d_%d" % (song, every))), "wb"))
    return out, end


if __name__ == "__main__":
    out, end = record(sys.argv[1], sys.argv[2], magic="magic" in sys.argv, every=int((sys.argv[3:] or [2])[0]), song=int((sys.argv[4:] or [0])[0])); d = pickle.load(open(max((os.path.join(ROOT, ".cache", sys.argv[1], x) for x in os.listdir(os.path.join(ROOT, ".cache", sys.argv[1])) if x.startswith("rec_")), key=os.path.getmtime), "rb")); print("終わり", end, "記録", len(out), d["truth"])
