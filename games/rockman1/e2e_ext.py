"""自前アプリ（全メモリの読み書き）での武器切り替えの通し試験．先に tools/build.py rockman1．
  python3 games/rockman1/e2e_ext.py [項目の番号…]
基準は「ゲーム本来の武器選択画面で切り替えたとき」の CHR-RAM 全体・スプライトの色・撃ったときの弾・エネルギー．"""
import os, random, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.append(os.path.join(os.path.dirname(HERE), "rockman2"))
from rm1lib import nes_at, sheet, menu_switch, all_weapons, calm, prg, to_boss, G_BANK, G_PAGE, PAGE_TABLE, N_WEAPON as N, WNAMES
from extrun import Rig
PRG = prg()
def cell(w): return (4 + (w % 4) * 78 + 30, 32 + (w // 4) * 42 + 20)
def tiles(w, st):
    st = int(st)
    b, pg = (PRG[G_BANK + st], PRG[G_PAGE + st]) if w == 6 else (2, PRG[PAGE_TABLE + w])
    return PRG[b * 0x4000 + (pg << 8) - 0x8000:][:256]
def pcol(w): return [PRG[0x1D485 + 2 * w], PRG[0x1D485 + 2 * w + 1]]
def chrall(nes): return nes.vpeek(0, 0x2000).tobytes()
def pal(nes): return nes.vpeek(0x3F00, 32).tobytes()
def now_ok(nes, w):
    r = nes.ram; bad = []
    if r[0x5F] != w: bad.append("$5F=%d" % r[0x5F])
    if nes.vpeek(0xE00, 256).tobytes() != tiles(w, r[0x31]): bad.append("絵")
    if nes.vpeek(0x3F11, 2).tolist() != pcol(w): bad.append("色%s" % nes.vpeek(0x3F11, 2).tolist())
    if r[0x60]: bad.append("$60=%02X" % r[0x60])
    if any(r[0x600 + s] != 0xF8 for s in range(2, 16)): bad.append("枠")
    return bad
def trace(nes, step, frames=45):
    """b を押して撃ち，弾の枠2〜15（種類・位置）と，武器の絵 $E0〜$EF を使うスプライトの絵・色の組を毎コマ記録"""
    out = []; spr = set()
    for i in range(frames):
        step(1, *(("b",) if i < 2 else ())); r = nes.ram; px, py = int(r[0x480]), int(r[0x600])
        out.append([(s, int(r[0x400 + s]), (int(r[0x480 + s]) - px) & 255, int(r[0x600 + s]) - py) for s in range(2, 16) if r[0x600 + s] != 0xF8])
        spr |= {(int(a[1]), int(a[2]) & 3) for a in r[0x200:0x300].reshape(-1, 4) if a[0] < 0xF0 and a[1] >= 0xE0 and a[1] < 0xF0}
    return out, spr, nes.ram[0x6B:0x72].tolist()
def plain(nes):
    from nesrun import BUTTONS
    def step(n, *pad): nes.pad = sum(1 << BUTTONS[b] for b in pad); nes.run(n); nes.pad = 0
    return step


def t1(state="cut"):
    """全武器：タッチの次の1コマで番号・色・絵が全部そろう．撃ったときの弾が武器選択画面経由と同じ"""
    ok, pics = True, []
    for w in range(N):
        nes = nes_at(state); all_weapons(nes); calm(nes)
        if w == 0: menu_switch(nes, 4)
        menu_switch(nes, w); want_chr, want_pal = chrall(nes), pal(nes); calm(nes)
        ref = trace(nes, plain(nes)); fref = nes.frame.copy()
        nes = nes_at(state); all_weapons(nes); calm(nes); rig = Rig(nes, "rockman1")
        if w == 0: rig.tap(*cell(4)); rig.run(12)
        rig.tap(*cell(w)); rig.run(1); b1 = now_ok(nes, w)
        for _ in range(20): rig.run(6); calm(nes)
        same = chrall(nes) == want_chr; samep = pal(nes)[16:] == want_pal[16:]
        got = trace(nes, rig.run); pics += [fref, nes.frame.copy()]
        res = (not b1, same, samep, ref[0] == got[0], ref[1] == got[1], ref[2] == got[2])
        print("%s 武器%s 次のコマで全部そろう=%s 絵8KB=%s スプライトの色16個=%s 弾の動き=%s 弾の絵と色=%s エネルギー=%s" % ((state, WNAMES[w]) + res), b1 or "")
        if ref[0] != got[0]: print("   ", next(((i, a, b) for i, (a, b) in enumerate(zip(ref[0], got[0])) if a != b)))
        ok &= all(res); rig.close()
    sheet(pics, "shots/ext_weapons_%s.png" % state, cols=4); return ok


def t2(trials=150, state="cut", seed=1, walk=0.5, only=None):
    """撃っている最中・歩いている最中に，時機をばらばらにタッチ．次のコマで全部そろい，そのあとも崩れず，撃てるか"""
    rnd = random.Random(seed); bad = had = walked = lag = 0; pics = []
    for i in range(trials):
        w1, w2 = rnd.randrange(N), rnd.randrange(N)
        if w1 == w2: continue
        nes = nes_at(state); all_weapons(nes); rig = Rig(nes, "rockman1"); calm(nes)
        if only is not None and i > only: return nes
        rig.tap(*cell(w1)); rig.run(7)
        for _ in range(rnd.randrange(1, 4)):
            mv = rnd.choice(["right", "left"]) if rnd.random() < walk else None
            rig.run(rnd.randrange(1, 4), "b", *([mv] if mv else [])); rig.run(rnd.randrange(1, 40), *([mv] if mv else []), *(["a"] if rnd.random() < 0.3 else [])); nes.poke(0x6A, 28)
        held = nes.ram[0x60] == 0x86
        had += nes.ram[0x60] != 0; walked += bool(mv); lag += nes.ram[0x1F] != 0; before = nes.frame.copy()
        rig.tap(*cell(w2)); rig.run(1, *([mv] if mv else [])); b = now_ok(nes, w2)
        if len(pics) < 16: pics += [before, nes.frame.copy()]
        if held: rig.close(); continue
        rig.run(60, *([mv] if mv else [])); b2 = now_ok(nes, w2)
        if w2 == 6 and nes.ram[0x52] != 0xFF and b2 == ["枠"]: b2 = []                        # ブロックのそばに来ると枠5に「持ち上げられる印」が出る（正しい動き）
        fired = w2 in (6,)          # G はブロックが無いと何も出ない
        for _ in range(8):
            if fired: break
            nes.poke(0x6A, 28); rig.run(3, "right"); rig.run(2, "b")        # 画面の左端で左を向いていると弾がすぐ消えるので右を向く
            for _ in range(8): rig.run(1); fired |= nes.ram[0x60] != 0
            rig.run(12)
        if b or b2 or not fired: bad += 1; print("  !!", i, WNAMES[w1], "→", WNAMES[w2], "次のコマ", b, "60コマ後", b2, "撃てた", fired, "hp", nes.ram[0x6A], "y", nes.ram[0x600], "歩き", mv)
        rig.close()
        if only == i: return nes
    sheet(pics, "shots/ext_midshot_%s.png" % state, cols=4)
    print("撃つ・歩く最中の切り替え（%s）: %d 回（弾あり %d，歩き中 %d，処理落ちのコマ %d） 想定外 %d" % (state, trials, had, walked, lag, bad)); return bad == 0


def t3():
    """歩いてボス前の扉を通るまで，20 コマごとに切り替え続ける．背景（画面の並び）と武器以外の絵が，切り替えない場合と同じか"""
    def go(sw):
        nes = nes_at("cut_gate"); all_weapons(nes); rig = Rig(nes, "rockman1"); n = 0; miss = []; k = 0
        for t in range(1500):                       # 右へ歩き，40 コマごとに跳ぶ
            pad = ("right",) if t % 40 < 36 else ("right", "a"); nes.poke(0x6A, 28); rig.run(1, *pad); r = nes.ram
            if sw and t % 15 == 7 and r[0x3E] == 0 and r[0x26] == 0 and r[0x2F] == 0x20:
                k += 1; rig.tap(*cell(k % N)); nes.poke(0x6A, 28); rig.run(1, *pad); n += 1
                if now_ok(nes, k % N): miss.append((t, now_ok(nes, k % N)))
            if r[0x6C1] == 28 and r[0x3E] >= 5: break
        for _ in range(10): nes.poke(0x6A, 28); rig.run(6)
        c = chrall(nes); r = nes.ram; out = (c[:0xE00] + c[0xF00:], nes.vpeek(0x2000, 0x800).tobytes(), (int(r[0x3E]) >= 5, int(r[0x1A]), int(r[0x1B])), None, n, miss); rig.close(); return out
    a, b = go(False), go(True)
    print("歩いて扉を通るあいだに切り替え続ける: %d 回 そろわなかった回 %s 武器以外の絵が同じ=%s 背景の並びが同じ=%s ボス戦の状態 %s/%s" % (b[4], b[5], a[0] == b[0], a[1] == b[1], a[2], b[2]))
    return a[0] == b[0] and a[1] == b[1] and not b[5] and b[4] > 10


def t4():
    """武器選択画面と重ねる：開く瞬間・最中・閉じた直後のタッチ"""
    bad = []; base = None
    for t in range(24):
        nes = nes_at("cut"); all_weapons(nes); calm(nes); rig = Rig(nes, "rockman1"); rig.run(t % 6)
        if t < 12: rig.run(1, "start"); rig.run(t); rig.tap(*cell(4)); rig.run(100); rig.run(4, "start"); rig.run(120)
        else: rig.run(4, "start"); rig.run(80); rig.run(4, "start"); rig.run((t - 12) * 6); rig.tap(*cell(4)); rig.run(120)
        w = int(nes.ram[0x5F]); c = chrall(nes); rest = c[:0xE00] + c[0xF00:]; base = base or rest
        ok = w in (0, 4) and nes.ram[0x42] == 5 and c[0xE00:0xF00] in (tiles(w, 0),) and nes.vpeek(0x3F11, 2).tolist() == pcol(w) and rest == base
        if not ok: bad.append((t, w, c[0xE00:0xF00] == tiles(w, 0), rest == base, int(nes.ram[0x42])))
        rig.close()
    print("武器選択画面と重ねる: 24通り 想定外=%s" % bad); return not bad


def t5():
    """やられる → P．もう一度タッチ／持っていない武器／ボス戦で F が効く"""
    nes = nes_at("cut"); all_weapons(nes); rig = Rig(nes, "rockman1"); rig.tap(*cell(3)); rig.run(20); nes.poke(0x600, 0xF0); rig.run(500)
    w0, lv = int(nes.ram[0x5F]), int(nes.ram[0xA6]); all_weapons(nes); rig.run(6); rig.tap(*cell(3)); rig.run(1); b = now_ok(nes, 3)
    print("やられたあと: 武器=%d 残機=%d 再タッチの次のコマ=%s" % (w0, lv, b or "そろった")); rig.close()
    nes = nes_at("cut"); nes.poke(0x5D, 0); rig = Rig(nes, "rockman1"); rig.tap(*cell(3)); rig.run(20); g = not rig.log; print("持っていない武器: 書き込み無し=%s" % g); rig.close()
    nes = nes_at("cut_boss"); all_weapons(nes); rig = Rig(nes, "rockman1"); hp = []
    for k in range(40):
        if nes.ram[0x3E] >= 5: break
        rig.run(10)
    rig.tap(*cell(4)); rig.run(1); b3 = now_ok(nes, 4)
    for k in range(14): nes.poke(0x6A, 28); rig.run(2, "b"); rig.run(18, "right" if k % 2 else "left"); hp.append(int(nes.ram[0x6C1]))
    print("ボス戦で F: 次のコマ=%s 体力 %s" % (b3 or "そろった", hp)); rig.close()
    return not b and g and not b3 and min(hp) < 28 and w0 == 0


def t6():
    """従来の環境（1コマ1バイト・絵へは直接書けない）で，これまでの機能がそのまま動くか"""
    ok = True
    for w in (3, 4, 7):
        nes = nes_at("cut"); all_weapons(nes); rig = Rig(nes, "rockman1", ext=False); rig.tap(*cell(w)); rig.run(30); a = nes.ram[0x5F] == w
        for _ in range(150): calm(nes); rig.run(6)
        g = a and nes.vpeek(0xE00, 256).tobytes() == tiles(w, nes.ram[0x31]) and all(x[0] < 0x800 for _, l in rig.log for x in l); ok &= g
        print("従来の環境 %s: 番号=%s 絵もそろった=%s" % (WNAMES[w], a, g)); rig.close()
    return ok

if __name__ == "__main__":
    pick = [int(a) for a in sys.argv[1:]] or range(1, 7); ok = True
    for i in pick:
        if i == 1: ok &= t1("cut") & t1("guts") & t1("fire")
        if i == 2: ok &= t2() & t2(60, "fire", 2) & t2(60, "cut_boss", 3, 0.3) & t2(60, "guts", 4) & t2(60, "elec", 5)
        if i == 3: ok &= t3()
        if i == 4: ok &= t4()
        if i == 5: ok &= t5()
        if i == 6: ok &= t6()
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")
