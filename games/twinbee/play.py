"""本物のゲームと下画面をつないで，場面ごとの上下の写真を撮り，数と書き込みを確かめる（tools/build.py twinbee を先に）．  python3 games/twinbee/play.py [en] [a b c d]
自動操作：左右に動きながら撃つ．やられないようにバリアを書いて進める所がある（場面作り．下画面の書き込みではない）"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "pacman"))
from rig import *
r = Rig("twinbee", "lang=en" if "en" in sys.argv else ""); n = r.n; part = [a for a in sys.argv[1:] if a in "abcd"] or list("abcd")
def m(a): return int(n.ram[a])
def wait(c, k=3000):
    for _ in range(k // 6):
        if c(): return True
        r.run(6)
    return False
def god(*_): n.poke(0x90, 1); n.poke(0x91, 0); n.poke(0x92, 0)
def objs(s): return [i for i in range(16) if m(0x400 + 16 * i) & 128 and m(0x40A + 16 * i) == s]
GROUND = [0]
def bot(_):
    """雲やベルの下へ行って撃つ．地上の物があれば A"""
    L = [] if GROUND[0] else objs(0x10) or objs(2) or objs(0x20); x = m(0x305); f = n.frames; b = []
    G = [i for i in range(8) if m(0x700 + 16 * i) in (2, 4) and m(0x701 + 16 * i) < 200]
    g = [i for i in G if m(0x700 + 16 * i) == 4] or G; t = m(0x405 + 16 * L[0]) if L else m(0x702 + 16 * g[0]) if g else 0x80
    if t > x + 3: b.append("right")
    elif t < x - 3: b.append("left")
    if f % 8 < 4: b.append("b")
    if g and f % 40 < 8: b.append("a")
    r.hold(*b)
def play(k, until=None, safe=True):
    for _ in range(k // 6):
        if safe: god()
        r.run(6, each=bot)
        if until and until(): n.pad = 0; return True
    n.pad = 0; return False
def eq(): return [m(a) for a in (0x81, 0x82, 0x85, 0x90, 0x7C7)]
def start(): n.lib.retro_reset(); r.run(420); r.press("start"); wait(lambda: m(0) == 5 and m(0x84) == 2); r.run(30)
def pick(kind, slot=None):
    """出ているベルの種類を kind に書き換えて，自機に取らせる（場面作り）"""
    if not play(4000, lambda: any(m(0x403 + 16 * i) < 60 for i in objs(0x10)), safe=False): return False
    i = [i for i in objs(0x10) if m(0x403 + 16 * i) < 60][0]
    for _ in range(600):
        if not m(0x400 + 16 * i) & 128 or m(0x40A + 16 * i) != 0x10: r.run(12); return True
        n.poke(0x506 + 16 * i, kind); bx, x = m(0x405 + 16 * i), m(0x305); r.hold(*(("right",) if bx > x + 2 else ("left",) if bx < x - 2 else ())); r.run(1)
    return False


if __name__ == "__main__":
    r.run(420); r.shot("01_title")
    if "a" in part:
        start(); r.shot("02_start"); play(1200, lambda: objs(2) and 30 < m(0x403 + 16 * objs(2)[0]) < 120); r.shot("03_cloud"); r.save("cloud"); play(1500, lambda: bool(objs(0x10)) and m(0x7C6) in (2, 3)); r.shot("04_bell"); r.save("bell")
        k = play(3000, lambda: any(m(0x506 + 16 * i) == 0x1A for i in objs(0x10))); r.shot("05_blue"); print("青が出た", k, "撃った数", m(0x7C6)); r.save("blue")
        for t in (1, 2, 3): r.tap_id("tab:%d" % t); r.run(6); r.shot("1%d_tab" % t)
        r.tap_id("tab:0"); print(r.sheet("sheet_a", scale=.6))
    if "b" in part:
        start(); r.save("s0"); w0 = len(r.log)
        for name, kind, k in (("青", 0x1A, "sp"), ("白", 0x1B, "tw"), ("赤", 0x1C, "ba")):
            r.load("s0"); r.run(6); e0 = eq(); ok = pick(kind); want = eq(); r.load("s0"); r.run(12); r.dbg(); r.tap_id("tab:2"); r.tap_id("auto"); r.tap_id("tab:0"); r.run(6); p2 = pick(kind); r.run(30); e1 = eq(); st = r.dbg()["stock"][k]; r.shot("2%d_stock" % (kind - 0x19)); w1 = len(r.log); r.tap_id("use:" + k); r.run(30); e2 = eq(); print(name, ok, p2, "取る前", e0, "本物", want, "ためた後", e1, "ストック", st, "使った後", e2, "同じ" if e2 == want and e1 == e0 else "違う", r.log[w1:]); r.shot("3%d_used" % (kind - 0x19)); r.tap_id("tab:2"); r.tap_id("auto"); r.tap_id("tab:0")
        w1 = len(r.log); n.poke(0x90, 0); r.tap_id("use:sp"); r.run(6); print("ストックなしで押す：書き込み", len(r.log) - w1); print(r.sheet("sheet_b", scale=.6))
    if "c" in part:
        start(); seen = {}
        def drop():
            for i in range(8):
                k = (m(0x700 + 16 * i), m(0x705 + 16 * i))
                if k[0] == 4 and k[1] in (10, 11, 14) and k[1] not in seen: seen[k[1]] = m(0x7C1); return True
            return False
        GROUND[0] = 1; n.poke(0x7C1, 5); print("3方向", play(6000, drop), seen); r.shot("40_way3"); play(400, lambda: m(0x7C7) == 1); r.run(12); print("取れた", m(0x7C7)); n.poke(0x7C1, 24); print("1UP", play(6000, drop), seen); r.shot("41_1up"); L0 = m(0x80); play(400, lambda: m(0x80) > L0); print("残り", L0, "→", m(0x80)); n.poke(0x7C1, 14); print("全めつ", play(6000, drop), seen); r.shot("42_kill")
        t0 = None
        GROUND[0] = 0; n.poke(0x67, 7); play(3000, lambda: m(0x67) >= 9)
        r.run(6); p = r.dbg()["boss"]; f0 = n.frames; play(3000, lambda: m(0xC7) == 1); print("ボスまでの予想 %.1f 秒／実際 %.1f 秒" % (p, (n.frames - f0) / 60.1)); play(900, lambda: m(0xC9) > 3); r.shot("43_boss"); hp = r.dbg()["bossHp"]; c = m(0xC9); mx = [c]
        def w(): mx[0] = max(mx[0], m(0xC9)); return m(0x62) == 2 or not m(0xC7) and mx[0] > 5
        play(6000, w); print("ボス：予想 あと", hp, "当てた数", mx[0] - c); r.shot("44_after"); wait(lambda: m(0x62) == 2, 2000); play(1500); r.shot("45_stage2"); r.save("st2"); print(m(0x62), r.sheet("sheet_c", scale=.6))
    if "d" in part:
        start(); n.poke(0x88, 0); n.poke(0x98, 1); r.run(60); r.shot("50_amb"); n.poke(0x90, 0); n.poke(0x88, 3)
        play(9000, lambda: m(0) != 5 or m(0x86), safe=False); r.shot("51_miss"); n.poke(0x80, 1); play(9000, lambda: m(0) != 5, safe=False); r.run(120); r.shot("52_over"); r.tap_id("tab:3"); r.run(6); r.shot("53_rec"); r.tap_id("tab:2"); r.run(6); r.shot("54_gear"); r.tap_id("tab:0"); n.lib.retro_reset(); r.run(420); r.press("select"); r.press("start"); r.run(400); r.shot("55_2p"); print("2人用", m(0x80), m(0xA0)); n.lib.retro_reset(); r.run(420); wait(lambda: m(0) not in (0, 1), 6000); r.run(200); r.shot("56_demo"); print("デモの場面", m(0)); print(r.sheet("sheet_d", scale=.6))
    print("記録", r.dbg()["games"], "ゲームの点", [hex(m(a)) for a in (0x5F, 0x5E, 0x5D)]); print("訳し漏れ", r.missing()); r.close()
