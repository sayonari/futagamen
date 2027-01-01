"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮る（tools/build.py pacman を先に）．  python3 games/pacman/play.py [us]
自動操作：エサへ近い道を，モンスターを避けて進む（題名→1面→パワー→フルーツ→ミス→次の面→後の面→2人用→ゲームオーバー）"""
import collections, sys
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
US = "us" in sys.argv; r = Rig("pacman", "lang=en" if US or "en" in sys.argv else "", root=os.path.join(R, ".cache", "us", "root") if US else R); n = r.n
DIR = {"up": (0, -1), "left": (-1, 0), "down": (0, 1), "right": (1, 0)}


def grid(): return n.vpeek(0x2840 if n.ram[0x46] & n.ram[0x47] & 1 else 0x2040, 27 * 32).reshape(27, 32)[:, :22]
def bot(want=None, brave=False):
    """1歩ぶんの向きを決める．want=(列,行) をめざす．無ければ近いエサ"""
    m = n.ram; g = grid(); c, y = (int(m[0x1A]) >> 3) - 1, (int(m[0x1C]) >> 3) - 1; c, y = max(1, min(21, (int(m[0x1A]) + 0) // 8 - 1)), y
    bad = {}
    for i in range(4):
        if m[0xB8 + 2 * i] == 4 and not m[0x88] >> i & 1:
            for dx in range(-3, 4):
                for dy in range(-3, 4):
                    if abs(dx) + abs(dy) <= 3: bad[(int(m[0x1E + 4 * i]) // 8 - 1 + dx, int(m[0x20 + 4 * i]) // 8 - 1 + dy)] = 1
    for tryn in (0, 1):
        q = collections.deque([((c, y), None)]); seen = {(c, y)}
        while q:
            (x, z), f = q.popleft()
            if f and ((want and (x, z) == want) or (not want and g[z][x] in (3, 1, 2))): return f
            for d, (dx, dy) in DIR.items():
                a, b = x + dx, z + dy
                if a < 1: a = 21
                if a > 21: a = 1
                if 0 <= b < 27 and (a, b) not in seen and a < 22 and g[b][a] < 8 and (tryn or brave or (a, b) not in bad): seen.add((a, b)); q.append(((a, b), f or d))
    return None


def play(frames, want=None, brave=False, until=None):
    for _ in range(frames // 6):
        d = bot(want, brave); r.hold(*([d] if d else [])); r.run(6)
        if until and until(): return True
    r.n.pad = 0; return False


def eat(max_t=60):
    """パワーの間に，近いモンスターから食べていく"""
    last = 0
    for _ in range(max_t):
        g = [i for i in range(4) if m(0x88) >> i & 1 and m(0xB8 + 2 * i) == 4]
        if not g: break
        i = min(g, key=lambda i: abs(m(0x1E + 4 * i) - m(0x1A)) + abs(m(0x20 + 4 * i) - m(0x1C)))
        play(6, (max(1, min(21, m(0x1E + 4 * i) // 8 - 1)), m(0x20 + 4 * i) // 8 - 1))
        if m(0x3F) == 6 and m(0xD9) != last: last = m(0xD9); r.shot("07_eat%d" % last)


def m(a): return int(n.ram[a])
def clear(): n.poke(0x6A, 1); play(900, until=lambda: m(0x3F) == 0x0C)
def die(k=1500): r.n.pad = 0; r.run(6); [r.run(6) for _ in range(k // 6) if m(0x3F) not in (8, 0x0A)]


if __name__ == "__main__":
    part = [a for a in sys.argv[1:] if a in "abc"] or ["a", "b", "c"]
    if "a" in part:
        r.run(400); r.shot("01_title"); r.press("start"); r.run(210); r.shot("03_start")
        play(600); r.shot("04_play"); play(1200, until=lambda: m(0x87) & 15); r.shot("05_chase"); r.save("chase")
        play(3000, until=lambda: m(0x88)); r.shot("06_power"); eat(); r.run(60); r.shot("08_eyes")
        play(6000, until=lambda: m(0x2E) == 0x60 and m(0xD7) < 9); r.shot("09_fruit")
        play(400, (11, 15), until=lambda: m(0x8B)); r.shot("10_fruit2")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(30); r.shot("1%d_tab" % t)
        r.tap_id("tab:2"); r.tap_id("st:9"); r.run(6); r.shot("14_stage10"); r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:      # 面をとばす（面番号を書いてから 残りのエサを 1 にして，本当に食べてクリアする）
        if "a" not in part: r.run(400); r.press("start"); r.run(300)
        clear(); r.shot("20_clear"); r.run(500); r.shot("21_stage2"); clear(); r.run(100); r.shot("22_coffee"); r.run(900); r.shot("23_after")
        n.poke(0x68, 20); clear(); r.run(600); play(400); r.shot("24_st22"); clear(); r.run(500); play(300); r.shot("25_st23"); play(900, until=lambda: m(0x88)); r.shot("26_power0")
        n.poke(0x6A, 0x3A); play(300, until=lambda: m(0x2E) == 0x60); r.shot("27_key")
        die(); r.run(20); r.shot("28_miss"); n.poke(0x67, 1); r.run(400); die(); r.run(400); r.shot("29_over"); r.run(500); r.shot("30_title"); r.run(2500); r.shot("31_demo"); print(r.sheet("sheet_b", scale=.6)); print(r.dbg()["save"])
    if "c" in part:
        r.press("start") if "b" in part else r.run(400); r.run(300); r.press("select"); r.run(20); r.press("start"); r.run(400); r.shot("40_2p_1"); play(200); r.shot("41_2p_1"); die(); r.run(600); r.shot("42_2p_2"); r.run(200); play(300); r.shot("43_2p_2")
        n.poke(0x67, 1); die(); r.run(500); r.shot("44"); n.poke(0x67, 1); die(); r.run(500); r.shot("45"); print(r.sheet("sheet_c", scale=.6))
    print("訳し漏れ", r.missing()); r.close()
