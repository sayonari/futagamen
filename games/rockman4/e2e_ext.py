"""自前アプリ（全メモリの読み書き）での武器切り替えの通し試験．先に tools/build.py rockman4．
  python3 games/rockman4/e2e_ext.py [項目の番号…]
基準は「ゲーム本来のポーズ画面で切り替えたとき」の CHR-RAM 全体・スプライトの色・撃ったときのスプライト・エネルギー．"""
import os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.append(os.path.join(os.path.dirname(HERE), "rockman2"))
from rm4lib import nes_at, sheet, menu_switch, all_weapons, weapon_tiles, N_WEAPON as N, WNAMES, PAL_TABLE
from extrun import Rig
import gamelib
from nesrun import BUTTONS
GID = "rockman4"; PRG = gamelib.prg(gamelib.rom_bytes(gamelib.game(GID)))
ORDER = [0, 12, 4, 9, 11, 8, 10, 7, 13, 1, 3, 2, 5, 6]
def cell(w):
    """view.js の武器の札の真ん中"""
    o = [0, 12, 4, 9, 11, 8, 10, 7, 13, 1, 3, 2, 5, 6]; n = o.index(w); c = 5 if len(o) > 12 else 4; k = -(-len(o) // c); cw = (316 - (c - 1) * 3) / c; ch = (110 - (k - 1) * 3) / k; return (int(2 + n % c * (cw + 3) + cw / 2), int(102 + n // c * (ch + 3) + ch / 2))
def chrall(nes): return nes.vpeek(0, 0x2000).tobytes()
def spal(nes):
    """スプライト用の色．リングマン面は3組目の色をゲームがいつも動かしているので，その組を除く"""
    p = nes.vpeek(0x3F10, 16).tobytes(); return p[:8] + p[12:] if nes.ram[0x22] == 4 else p
def now_ok(nes, w, slots=True):
    r = nes.ram; bad = []
    if r[0xA0] != w: bad.append("$A0=%d" % r[0xA0])
    if nes.vpeek(0x1900, 256).tobytes() != bytes(weapon_tiles(PRG, w)): bad.append("絵")
    if nes.vpeek(0x3F11, 3).tolist() != list(PRG[PAL_TABLE + 4 * w:PAL_TABLE + 4 * w + 3]): bad.append("色%s" % nes.vpeek(0x3F11, 3).tolist())
    if slots and any(r[0x301 + s] for s in range(4)): bad.append("枠%s" % r[0x301:0x305].tolist())
    if slots and ((r[0x13A] and r[0x145] < 0x10) or r[0x13C] or r[0x13D]): bad.append("雨・時間停止が残った")
    if nes.vpeek(0x3F00)[0] != r[0x630]: bad.append("背景の色")
    if r[0x131] != (w | 0x80 if w else 0): bad.append("武器ゲージ")
    return bad
def oam(nes):
    """画面に出ているスプライトの集合．ステージの敵が動くリングマン面では，主人公（$00〜$7F 番）と武器（$90〜$9F 番）の絵だけを見る"""
    r = nes.ram; return sorted((int(r[0x203 + i]), int(r[0x200 + i]), int(r[0x201 + i]), int(r[0x202 + i])) for i in range(0, 0x100, 4) if r[0x200 + i] < 0xEF and (r[0x22] != 4 or 0x90 <= r[0x201 + i] < 0xA0))
def fire(nes, step):
    out = []
    step(2, "b", *(["up"] if nes.ram[0xA0] == 5 else [])); step(7); out.append(oam(nes)); f = nes.frame.copy(); step(14); out.append(oam(nes)); step(1)
    return out, spal(nes), nes.ram[0xB1:0xBE].tolist(), f
def phase(nes, rig, ref):
    """点滅・回転する絵はゲームの時計（コマ数）で決まる．押し始めを 0〜63 コマずらして，基準と同じになる時機があるかを見る"""
    st = nes.save_state(); first = None
    for off in range(64):
        nes.load_state(st); nes.run(1); rig.run(off); g = fire(nes, rig.run); first = first or g
        if g[0] == ref[0]: return g, off
    return first, -1
def plain(nes):
    def step(n, *pad): nes.pad = sum(1 << BUTTONS[b] for b in pad); nes.run(n); nes.pad = 0
    return step


def t1(state="toad"):
    ok, pics = True, []
    for w in range(N):
        nes = nes_at(state); all_weapons(nes)
        if w == 0: menu_switch(nes, 9)
        menu_switch(nes, w); want_chr, want_pal = chrall(nes), spal(nes); ref = fire(nes, plain(nes))
        nes = nes_at(state); all_weapons(nes); rig = Rig(nes, GID)
        if w == 0: rig.tap(*cell(9)); rig.run(12)
        rig.tap(*cell(w)); rig.run(1); b1 = now_ok(nes, w); rig.run(120)
        c, p = chrall(nes) == want_chr, spal(nes) == want_pal; got, off = phase(nes, rig, ref); pics += [ref[3], got[3]]
        res = (not b1, c, p, ref[0] == got[0], ref[1] == got[1], ref[2] == got[2])
        print("%s 武器%-2s 次のコマで全部そろう=%s 絵8KB=%s スプライトの色=%s 撃った後のスプライト=%s 色=%s エネルギー=%s" % ((state, WNAMES[w]) + res), b1 or "", "（ずらし %d コマ）" % off)
        ok &= all(res); rig.close()
    sheet(pics, "shots/ext_weapons_%s.png" % state, cols=4); return ok


def t2(trials=150, state="toad", seed=1, walk=0.5):
    rnd = random.Random(seed); bad = had = walked = waited = rain = stop = hang = 0; pics = []
    for i in range(trials):
        w1, w2 = rnd.randrange(N), rnd.randrange(N)
        if w1 == w2: continue
        nes = nes_at(state); all_weapons(nes); rig = Rig(nes, GID)
        rig.tap(*cell(w1)); rig.run(7)
        for _ in range(rnd.randrange(1, 4)):
            mv = rnd.choice(["right", "left"]) if rnd.random() < walk else None; m = [mv] if mv else []
            rig.run(rnd.choice([2, 3, 30, 70]), "b", *m, *(["up"] if w1 == 5 else [])); rig.run(rnd.randrange(1, 40), *m, *(["a"] if rnd.random() < 0.3 else [])); nes.poke(0xB0, 0x9C)
        r = nes.ram; had += any(r[0x301 + s] for s in range(4)); walked += bool(mv); before = nes.frame.copy(); n0 = len(rig.log)
        rig.feed(); why = "" if r[0x30] in (0, 1, 3, 4) and r[0x135] in (0, 0x40) else "動作=%d" % r[0x30]; rain += bool(r[0x13A]); stop += bool(r[0x13C] or r[0x13D])
        rig.tap(*cell(w2)); n = 1; rig.run(1, *m); b = now_ok(nes, w2)
        if why:                                        # 受け付けない場面では待つ．替わったコマでそろっているか
            waited += 1; now = len(rig.log) > n0
            while len(rig.log) == n0 and n < 600: nes.poke(0xB0, 0x9C); rig.run(1); n += 1
            if len(rig.log) == n0 and nes.ram[0x30] == 5: hang += 1; rig.close(); continue      # ワイヤーでぶら下がったまま（ゲームもポーズ画面を開かない）
            if len(rig.log) == n0: b = ["替わらない（%s）" % why]
            else: rig.run(1); b = now_ok(nes, w2) + (["待たずに書いた " + why] if now else [])
        if len(pics) < 16: pics += [before, nes.frame.copy()]
        rig.run(60, *m); b2 = now_ok(nes, w2); fired = False
        for _ in range(8):
            nes.poke(0xB0, 0x9C); rig.run(3, "right"); rig.run(20 if w2 == 5 else 0); rig.run(2, "b", *(["up"] if w2 == 5 else []))        # 画面の端で外を向いていると弾がすぐ消えるので右を向く
            for _ in range(8): rig.run(1); r = nes.ram; fired |= any(r[0x301 + s] for s in range(4)) or bool(r[0x13A] or r[0x13C] or r[0x13D])
            if fired: break
            rig.run(12)
        if b or b2 or not fired: bad += 1; print("  !!", i, WNAMES[w1], "→", WNAMES[w2], "替わったコマ", b, "60コマ後", b2, "撃てた", fired, "hp", nes.ram[0xB0], "動作", nes.ram[0x30], "歩き", mv, why)
        rig.close()
    sheet(pics, "shots/ext_midshot_%s.png" % state, cols=4)
    print("撃つ・歩く最中の切り替え（%s）: %d 回（弾あり %d，歩き中 %d，雨の最中 %d，時間停止の最中 %d，待った %d，ぶら下がったままで取り消し %d） 想定外 %d" % (state, trials, had, walked, rain, stop, waited, hang, bad)); return bad == 0


def t3():
    """歩いて画面が流れているあいだ切り替え続ける．武器以外の絵と背景が，切り替えない場合と同じか"""
    def go(sw):
        nes = nes_at("toad"); all_weapons(nes); rig = Rig(nes, GID); n = 0; miss = []; k = 0
        for t in range(420):
            nes.poke(0xB0, 0x9C); r = nes.ram
            if sw and t % 10 == 3 and r[0x30] in (0, 1, 3, 4):
                k += 1; rig.tap(*cell(k % N)); n += 1; rig.run(1, "right")
                if now_ok(nes, k % N): miss.append((t, now_ok(nes, k % N)))
            else: rig.run(1, "right")
        rig.run(60); c = chrall(nes); r = nes.ram
        out = (c[:0x1900] + c[0x1A00:], nes.vpeek(0x2000, 0x800).tobytes(), (int(r[0xF9]), int(r[0xFC]), int(r[0x330])), n, miss); rig.close(); return out
    a, b = go(False), go(True)
    print("歩きながら切り替え続ける: %d 回 そろわなかった回 %s 武器以外の絵が同じ=%s 背景が同じ=%s 位置 %s/%s" % (b[3], b[4], a[0] == b[0], a[1] == b[1], a[2], b[2]))
    return a[0] == b[0] and a[1] == b[1] and not b[4]


def t4():
    bad = []; base = None
    for t in range(24):
        nes = nes_at("toad"); all_weapons(nes); rig = Rig(nes, GID); rig.run(t % 6)
        if t < 12: rig.run(1, "start"); rig.run(t); rig.tap(*cell(9)); rig.run(130); rig.run(4, "start"); rig.run(160)
        else: rig.run(4, "start"); rig.run(100); rig.run(4, "start"); rig.run((t - 12) * 8); rig.tap(*cell(9)); rig.run(200)
        w = int(nes.ram[0xA0]); c = chrall(nes); rest = c[:0x1900] + c[0x1A00:]; base = base or rest; b = now_ok(nes, w)
        if b or w not in (0, 9) or rest != base or nes.ram[0x22] != 1: bad.append((t, w, b, rest == base, int(nes.ram[0x22])))
        rig.close()
    print("ポーズ画面と重ねる: 24通り 想定外=%s" % bad); return not bad


def t5():
    nes = nes_at("toad"); rig = Rig(nes, GID); rig.tap(*cell(9)); rig.run(20); g = not rig.log; print("持っていない武器: 書き込み無し=%s" % g); rig.close()
    nes = nes_at("toad"); all_weapons(nes); rig = Rig(nes, GID); rig.tap(*cell(7)); rig.run(20)
    for _ in range(7): nes.poke(0x378, 0xF4); rig.run(6)
    rig.run(700); w0 = int(nes.ram[0xA0]); rig.tap(*cell(7)); rig.run(1); b = now_ok(nes, 7); print("やられたあと: 武器=%d 再タッチの次のコマ=%s" % (w0, b or "そろった")); rig.close()
    nes = nes_at("boss"); all_weapons(nes); rig = Rig(nes, GID); hp = []
    rig.tap(*cell(9)); rig.run(1); b3 = now_ok(nes, 9)
    for k in range(12): nes.poke(0xB0, 0x9C); rig.run(3, "b"); rig.run(45); hp.append(int(nes.ram[0xBF]) & 0x1F)
    print("ボス戦で DR: 次のコマ=%s 体力 %s" % (b3 or "そろった", hp)); rig.close()
    return g and not b and w0 == 0 and not b3 and min(hp) < 28


def t6():
    """従来の環境（1コマ1バイト・絵へは直接書けない）で，これまでの機能がそのまま動くか"""
    ok = True
    for w in (4, 9, 13):
        nes = nes_at("toad"); all_weapons(nes); rig = Rig(nes, GID, ext=False); rig.tap(*cell(w)); rig.run(30); a = nes.ram[0xA0] == w
        for _ in range(150): rig.run(6)
        g = a and nes.vpeek(0x1900, 256).tobytes() == bytes(weapon_tiles(PRG, w)) and all(x[0] < 0x800 for _, l in rig.log for x in l); ok &= g
        print("従来の環境 %s: 番号=%s 絵もそろった=%s" % (WNAMES[w], a, g)); rig.close()
    return ok

if __name__ == "__main__":
    pick = [int(a) for a in sys.argv[1:]] or range(1, 7); ok = True
    for i in pick:
        if i == 1: ok &= t1() & t1("ring")
        if i == 2: ok &= t2() & t2(60, "boss", 2, 0.3) & t2(60, "ring", 3)
        if i == 3: ok &= t3()
        if i == 4: ok &= t4()
        if i == 5: ok &= t5()
        if i == 6: ok &= t6()
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")
