"""自前アプリ（全メモリの読み書き）での武器切り替えの通し試験．先に tools/build.py rockman6．
  python3 games/rockman6/e2e_ext.py [項目の番号…]
基準は「ゲーム本来のポーズ画面で切り替えたとき」の CHR-RAM 全体・スプライトの色・撃ったときのスプライト・エネルギー・RAM の設定値．"""
import os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.append(os.path.join(os.path.dirname(HERE), "rockman2"))
from rm6lib import nes_at, sheet, menu_switch, all_weapons, settle, tables, N_CHOICE as N, WNAMES
from extrun import Rig
import gamelib
from nesrun import BUTTONS
GID = "rockman6"; PRG = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
CH = [tables.choice(PRG, k) for k in range(N)]; PAGE = [tables.expect_chr(PRG, k) for k in range(N)]; PCS = tables.pause_pcs(PRG)
def cell(w):
    """view.js の武器の札の真ん中"""
    o = list(range(12)); n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))
def chrall(nes): return nes.vpeek(0, 0x2000).tobytes()
def spal(nes): return nes.vpeek(0x3F10, 16).tobytes()
def pc(r): return int(r[0x413]) << 8 | int(r[0x42A])
def ready(r): return r[0x3A0] == 4 and not r[0x23] & 0x80 and not r[0x3E5] & 0x80 and pc(r) in PCS
def shots(r): return [s for s in range(1, 8) if r[0x3A0 + s]]
def now_ok(nes, k, slots=True):
    r = nes.ram; c = CH[k]; bad = []
    if (r[0x699], r[0x9B]) != (c["weapon"], c["form"]): bad.append("武器%d 合体%d" % (r[0x699], r[0x9B]))
    if nes.vpeek(0x1000, 0x800).tobytes() != PAGE[k]: bad.append("絵")
    if nes.vpeek(0x3F11, 3).tolist() != [0x0F] + list(c["pal"]): bad.append("色%s" % nes.vpeek(0x3F11, 3).tolist())
    if slots and shots(r): bad.append("枠%s" % shots(r))
    if r[0xAE] != c["palId"] or r[0x6AB] != c["charge"]: bad.append("色の組・チャージの上限")
    return bad
def oam(nes):
    r = nes.ram; return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF)
def fire(nes, step):
    out = []; nes.poke(0xF3, 0)                       # 絵の向きがコマ数 $F3 で決まる武器があるのでそろえる
    step(2, "b"); step(7); out.append(oam(nes)); f = nes.frame.copy(); step(14); out.append(oam(nes)); step(1)
    return out, spal(nes), nes.ram[0x689:0x692].tolist(), f
def plain(nes):
    def step(n, *pad): nes.pad = sum(1 << BUTTONS[b] for b in pad); nes.run(n); nes.pad = 0
    return step


def t1(state="bliz"):
    ok, pics = True, []
    for w in range(N):
        nes = nes_at(state); all_weapons(nes)
        if w == 0: menu_switch(nes, 4)
        menu_switch(nes, w); nes.run(30); want_chr, want_pal = chrall(nes), spal(nes); st = nes.ram[[0x9B, 0x9E, 0xA5, 0xAE, 0x22, 0x699, 0x6A2, 0x6A3, 0x6A4, 0x6AB]].tolist(); ref = fire(nes, plain(nes))
        nes = nes_at(state); all_weapons(nes); rig = Rig(nes, GID)
        if w == 0: rig.tap(*cell(4)); rig.run(12)
        rig.tap(*cell(w)); rig.run(1); b1 = now_ok(nes, w); rig.run(120)
        c, p = chrall(nes) == want_chr, spal(nes) == want_pal; st2 = nes.ram[[0x9B, 0x9E, 0xA5, 0xAE, 0x22, 0x699, 0x6A2, 0x6A3, 0x6A4, 0x6AB]].tolist(); got = fire(nes, rig.run); pics += [ref[3], got[3]]
        res = (not b1, c, p, st == st2, ref[0] == got[0], ref[1] == got[1], ref[2] == got[2])
        print("%s %-3s 次のコマで全部そろう=%s 絵8KB=%s スプライトの色=%s 設定値=%s 撃った後のスプライト=%s 色=%s エネルギー=%s" % ((state, WNAMES[w]) + res), b1 or "", "" if st == st2 else (st, st2))
        ok &= all(res); rig.close()
    sheet(pics, "shots/ext_weapons_%s.png" % state, cols=4); return ok


def t2(trials=150, state="bliz", seed=1, walk=0.5, only=None):
    rnd = random.Random(seed); bad = had = walked = waited = queue = 0; pics = []
    for i in range(trials):
        w1, w2 = rnd.randrange(N), rnd.randrange(N)
        if w1 == w2: continue
        nes = nes_at(state); all_weapons(nes); rig = Rig(nes, GID)
        if only is not None and i > only: return nes
        rig.tap(*cell(w1)); rig.run(7)
        for _ in range(rnd.randrange(1, 4)):
            mv = rnd.choice(["right", "left"]) if rnd.random() < walk else None; m = [mv] if mv else []
            rig.run(rnd.choice([2, 3, 30, 95]), "b", *m); rig.run(rnd.randrange(1, 40), *m, *(["a"] if rnd.random() < 0.3 else [])); nes.poke(0x3E5, 27)
        r = nes.ram; had += bool(shots(r)); walked += bool(mv); queue += r[0x7F8] != r[0x7F9]; before = nes.frame.copy(); n0 = len(rig.log)
        rig.feed(); why = "" if ready(nes.ram) else "動作 $%04X 枠0=%02X $23=%02X" % (pc(nes.ram), nes.ram[0x3A0], nes.ram[0x23])
        rig.tap(*cell(w2)); n = 1; rig.run(1, *m); b = now_ok(nes, w2)
        if why:
            waited += 1
            while len(rig.log) == n0 and n < 600: nes.poke(0x3E5, 27); rig.run(1); n += 1
            if len(rig.log) == n0: b = ["替わらない " + why]
            else: rig.run(1); b = now_ok(nes, w2)
        if len(pics) < 16: pics += [before, nes.frame.copy()]
        rig.run(60, *m); b2 = now_ok(nes, w2, False); fired = False; e0 = nes.ram[0x688:0x692].sum()
        for _ in range(8):
            nes.poke(0x3E5, 27); rig.run(3, "right"); rig.run(2, "b")
            for _ in range(8): rig.run(1); fired |= bool(shots(nes.ram))
            if fired: break
            rig.run(12)
        fired |= bool(nes.ram[0x688:0x692].sum() < e0)          # 地形ですぐ消える弾もあるので，エネルギーが減ったことも「撃てた」とみなす
        if b or b2 or (not fired and w2 != 11): bad += 1; print("  !!", i, WNAMES[w1], "→", WNAMES[w2], "替わったコマ", b, "60コマ後", b2, "撃てた", fired, "hp", nes.ram[0x3E5], "%04X" % pc(nes.ram), "歩き", mv, why)
        rig.close()
        if only == i: return nes
    sheet(pics, "shots/ext_midshot_%s.png" % state, cols=4)
    print("撃つ・歩く最中の切り替え（%s）: %d 回（弾あり %d，歩き中 %d，待った %d，ゲームが絵を読み込み中 %d） 想定外 %d" % (state, trials, had, walked, waited, queue, bad)); return bad == 0


def t3():
    """歩いて画面が流れ，ゲームが敵の絵を読み込むあいだ切り替え続ける．武器以外の絵・背景・行列の並びが，切り替えない場合と同じか"""
    def go(sw):
        nes = nes_at("bliz"); all_weapons(nes); rig = Rig(nes, GID); n = 0; miss = []; k = 0; q = []
        for t in range(700):
            nes.poke(0x3E5, 27); r = nes.ram
            if not q or q[-1][0] != r[0x7F9]: q.append((int(r[0x7F9]), int(r[0x7F0 + ((int(r[0x7F9]) - 1) & 7)])))
            pad = ("right",) if t % 50 < 40 else ("right", "a")
            if sw and t % 12 == 3 and ready(r):
                k += 1; w = k % 10; rig.feed(); rig.tap(*cell(w)); n += 1; rig.run(1, *pad)
                if now_ok(nes, w): miss.append((t, now_ok(nes, w)))
            else: rig.run(1, *pad)
        rig.run(90); c = chrall(nes); r = nes.ram
        out = (c[:0x1700] + c[0x1800:], nes.vpeek(0x2000, 0x800).tobytes(), (int(r[0x57]), int(r[0x56])), n, miss, q); rig.close(); return out
    a, b = go(False), go(True); d = [hex(i) for i in range(0, 0x1F00, 16) if a[0][i:i + 16] != b[0][i:i + 16]]
    print("歩きながら切り替え続ける: %d 回 そろわなかった回 %s 武器以外の絵が同じ=%s 背景が同じ=%s 行列の並びが同じ=%s（%d 回） 位置 %s/%s" % (b[3], b[4], a[0] == b[0], a[1] == b[1], a[5] == b[5], len(a[5]) - 1, a[2], b[2]), d[:6])
    return a[0] == b[0] and a[1] == b[1] and not b[4] and a[5] == b[5]


def t4():
    bad = []; base = None
    for t in range(24):
        k = (4, 10)[t & 1]
        nes = nes_at("bliz"); all_weapons(nes); rig = Rig(nes, GID); rig.run(t % 6)
        if t < 12: rig.run(1, "start"); rig.run(t); rig.tap(*cell(k)); rig.run(60)
        else: rig.run(4, "start"); rig.run(60)
        rig.run(4, "a")
        if t >= 12: rig.run((t - 12) * 8); rig.tap(*cell(k))
        rig.run(700); r = nes.ram; w = 9 + int(r[0x9B]) if r[0x9B] else int(r[0x699]); c = chrall(nes); rest = c[:0x1000] + c[0x1800:]; base = base or rest; b = now_ok(nes, w)
        if b or w not in (0, k) or rest != base or r[0x23] & 0x80: bad.append((t, w, b, rest == base, int(r[0x23])))
        rig.close()
    print("ポーズ画面と重ねる: 24通り 想定外=%s" % bad); return not bad


def t5():
    nes = nes_at("bliz"); rig = Rig(nes, GID); rig.tap(*cell(6)); rig.run(20); g = not rig.log; print("持っていない武器: 書き込み無し=%s" % g); rig.close()
    nes = nes_at("bliz"); all_weapons(nes); rig = Rig(nes, GID); rig.tap(*cell(11)); rig.run(20)
    nes.poke(0x3E5, 0x80); rig.run(60)
    for _ in range(10): nes.poke(0x4CB, 0xF4); rig.run(6)
    rig.run(700); r = nes.ram; w0 = (int(r[0x699]), int(r[0x9B]), int(r[0xA9])); all_weapons(nes); rig.run(6); rig.tap(*cell(11)); rig.run(1); b = now_ok(nes, 11); print("やられたあと: 武器・合体・残機=%s 再タッチの次のコマ=%s" % (w0, b or "そろった")); rig.close()
    nes = nes_at("boss"); all_weapons(nes); rig = Rig(nes, GID); hp = []
    for _ in range(80):
        if ready(nes.ram) and nes.ram[0x642] == 1: break
        rig.run(6)
    rig.tap(*cell(4)); rig.run(1); b3 = now_ok(nes, 4)
    for k in range(14):                              # ボスの方を向いて撃つ
        nes.poke(0x3E5, 27); r = nes.ram; rig.run(3, "right" if r[0x48E] > r[0x486] else "left"); rig.run(3, "b"); rig.run(30); hp.append(int(nes.ram[0x3ED]))
    print("ボス戦で FB: 次のコマ=%s 体力 %s" % (b3 or "そろった", hp)); rig.close()
    return g and not b and w0[:2] == (0, 0) and not b3 and min(hp) < 27


def t6():
    """従来の環境（1コマ1バイト・絵へは直接書けない）で，これまでの機能がそのまま動くか"""
    ok = True
    for w in (4, 7, 10, 11):
        nes = nes_at("bliz"); all_weapons(nes); rig = Rig(nes, GID, ext=False); rig.tap(*cell(w)); rig.run(30); a = (nes.ram[0x699], nes.ram[0x9B]) == (CH[w]["weapon"], CH[w]["form"])
        for _ in range(150): rig.run(6)
        g = a and nes.vpeek(0x1000, 0x800).tobytes() == PAGE[w] and all(x[0] < 0x800 for _, l in rig.log for x in l); ok &= g
        print("従来の環境 %s: 番号=%s 絵もそろった=%s" % (WNAMES[w], a, g)); rig.close()
    return ok

if __name__ == "__main__":
    pick = [int(a) for a in sys.argv[1:]] or range(1, 7); ok = True
    for i in pick:
        if i == 1: ok &= t1()
        if i == 2: ok &= t2() & t2(60, "boss", 2, 0.3)
        if i == 3: ok &= t3()
        if i == 4: ok &= t4()
        if i == 5: ok &= t5()
        if i == 6: ok &= t6()
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")
