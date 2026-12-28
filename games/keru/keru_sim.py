"""確かめ用の部品：エミュレータと下画面のプログラム（node の試験台）を 6 コマごとにいっしょに動かす．
素の ROM から始める．状態の控えと絵は .cache/keru/ に置く．場所の移動だけは座標（$0202・$0203）を書きかえて済ませる"""
import json, os, pickle, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); os.chdir(ROOT)
sys.path[:0] = [os.path.join(ROOT, "tools"), HERE]
import gamelib, keru_rom as R
from nesrun import Nes
G = gamelib.game("keru"); PTS = gamelib.points(G, ext=True); ROM = gamelib.rom_bytes(G); PRG = R.prg(ROM); TB = R.tables(PRG)
CACHE = G["cache"]


class Lower:
    """下画面のプログラム（先に python3 tools/build.py keru）"""
    def __init__(s, q=""):
        s.p = subprocess.Popen(["node", "tools/harness.js", G["theme_dist"], q], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True); s.p.stdout.readline()
    def go(s, m):
        s.p.stdin.write(json.dumps(m) + "\n"); s.p.stdin.flush(); r = json.loads(s.p.stdout.readline())
        if r["err"]: print("ERR", r["err"][:300])
        return r


class Play:
    def __init__(s, q=""):
        s.n = Nes(game="keru"); s.low = Lower(q); s.last = None; s.res = []
    def run(s, k):
        for _ in range(k):
            s.n.run(1)
            if s.n.frames % 6 == 0: s.last = s.low.go({"v": gamelib.read_all(s.n, PTS)})
    def press(s, b, f=4, after=12):
        s.n.hold(*b.split("+")); s.run(f); s.n.pad = 0; s.run(after)
    def r(s, a): return int(s.n.ram[a])
    def w(s, a): return s.r(a) | s.r(a + 1) << 8
    def poke(s, a, *v):
        for i, x in enumerate(v): s.n.poke(a + i, x)
    def tap(s, x, y):
        r = s.low.go({"tap": [x, y]}); [s.n.wpoke(a, v) for a, v in r["w"]]; return r
    dbg = property(lambda s: s.last["dbg"]); file = property(lambda s: s.last["dbg"]["file"]); sc = property(lambda s: s.last["dbg"]["scene"]); item = property(lambda s: s.r(0x76))
    def ck(s, name, cond): s.res.append((name, bool(cond))); print("OK " if cond else "NG ", name)
    def done(s): ng = [n for n, c in s.res if not c]; print("合格 %d / %d" % (len(s.res) - len(ng), len(s.res)), ng); return not ng
    def text(s):
        """窓に出ている文（濁点は 1 段上なので省く）"""
        out = []
        for base in (0x2000, 0x2400):
            for row in s.n.vpeek(base, 0x3C0).reshape(30, 32):
                t = "".join(R.CH.get(int(c), " ") if c < 0x78 else " " for c in row).strip(" ゛゜")
                if sum("ぁ" <= c <= "ヶ" for c in t) >= 3: out.append(t)
        return out
    def boot(s, menu):
        """題名 → なにをして あそびますか の menu 番目"""
        s.run(400); s.press("start", 4, 60)
        for _ in range(menu): s.press("down", 4, 16)
        s.press("start", 4, 100)
    def quest(s):
        """修行を はじめる → 家を出て野外に立つ"""
        s.boot(3); s.press("down", 4, 16); s.press("a", 4, 120)
        for _ in range(7):
            if s.r(0x21) == 2 and s.r(0x24) == 9: break
            s.press("a", 4, 110)
        s.run(60); s.press("b", 4, 30); assert s.sc == "field"
    def warp(s, x, y): s.poke(0x202, x, y); s.poke(0x2DA, 0); s.run(8)
    def leave(s):
        for _ in range(16):
            if s.sc == "field": break
            s.press("a", 4, 70)
        s.run(20); assert s.sc == "field", s.text()[:4]
    def enter(s, x, y): s.warp(x, y + 1); s.press("up", 14, 150)
    def house(s, i):
        s.enter(*TB["house"][i]); s.leave()
    def spot(s, i, face=None):
        s.warp(*TB["spot"][i])
        if face is not None: s.poke(0x207, face)
        s.press("a", 4, 110)
        for _ in range(6):
            if not s.text(): break
            s.press("a", 4, 110)
        s.run(20)
    def town(s, v, door):
        """村・町へ入り，door（4 うまや，7 長者，10・22 対戦，13 店，16 案内，19 村人，25 長老，28 おちゃや）の戸口に立つ"""
        s.enter(*TB["town"][v]); s.poke(0x70, door); s.run(150)
    def talked(s):
        for _ in range(12):
            if s.sc == "town": break
            s.press("a", 4, 90)
    def out(s): s.poke(0x2D6, 0xC0); s.run(160); s.leave()
    def shop(s, v, door=13): s.town(v, door); s.talked(); s.out()
    def boost(s, p=7, hp=600): s.poke(0x39, s.r(0x39) & 0x1F | p << 5); s.poke(0x4E, hp & 255, hp >> 8)
    def fight(s, lose=False, weak=False):
        """対戦：近づいて A を押しつづける（lose なら立っているだけ．weak なら相手の体力を減らしておく）"""
        for _ in range(40):
            if s.sc == "battle": break
            s.press("a", 4, 40)
        if s.sc != "battle": return None
        s.run(60)
        if weak: s.poke(0x6C, 9, 0)
        for _ in range(500):
            if s.r(0x2D): break
            if weak: s.poke(0x4C, 200, 0)
            if lose: s.run(20); continue
            d = s.r(0x53) - s.r(0x33); s.press("right" if d > 26 else "left" if d < -26 else "a", 6, 8)
        b = s.dbg["battle"]; s.run(400); return b
