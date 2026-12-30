"""自前アプリ（全メモリの読み書き）での武器切り替えの通し試験．先に tools/build.py rockman2．
  python3 games/rockman2/e2e_ext.py [項目の番号…]
基準は「ゲーム本来のポーズ画面で切り替えたとき」の CHR-RAM 全体・色32個・武器番号・撃ったときの弾の絵と動き・エネルギー．"""
import os, random, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm2lib import nes_at, sheet, menu_switch, PAL_TABLE
from extrun import Rig
import gamelib
N = 12
PRG = gamelib.prg(gamelib.rom_bytes(gamelib.game("rockman2")))
def cell(w): return (4 + (w % 4) * 78 + 30, 32 + (w // 4) * 42 + 20)
def tiles(w): return PRG[(5 if w < 9 else 0) * 0x4000 + (PRG[0x35664 + w] << 8) - 0x8000:][:256]
def chrall(nes): return nes.vpeek(0, 0x2000).tobytes()
def pal(nes): return nes.vpeek(0x3F00, 32).tobytes()
def owned(nes): nes.poke(0x9A, 0xFF); nes.poke(0x9B, 7)
def shots(nes): r = nes.ram; return [s for s in range(2, 7) if r[0x420 + s] & 0x80]
def fire_trace(nes, run, frames=40):
    """b を押し，自分の弾の枠2〜6（種類・主人公からの位置）と，武器の絵 $90〜$9F を使うスプライト（位置・絵・色の組），エネルギーを毎コマ記録"""
    out = []
    def rec(nes):
        r = nes.ram; px, py = int(r[0x460]), int(r[0x4A0])
        o = r[0x200:0x300].reshape(-1, 4)
        spr = sorted((int(a[1]), int(a[2]) & 3, (int(a[3]) + int(r[0x1F]) - px) & 255, int(a[0]) - py) for a in o if 0x90 <= a[1] < 0xA0 and a[0] < 0xF0)
        out.append(([(s, int(r[0x400 + s]), (int(r[0x460 + s]) - px) & 255, int(r[0x4A0 + s]) - py) for s in range(2, 7) if r[0x420 + s] & 0x80], spr, r[0x9C:0xA7].tolist()))
    run(1, "b", each=rec); run(frames, each=rec)
    return out
def plain(nes):
    """Rig を通さずに n コマ進める（基準側）"""
    from nesrun import BUTTONS
    def run(n, *pad, each=None):
        nes.pad = sum(1 << BUTTONS[b] for b in pad)
        for _ in range(n):
            nes.run(1)
            if each: each(nes)
        nes.pad = 0
    return run
def clear_enemies(nes):
    for s in range(16, 32): nes.poke(0x420 + s, 0)


def t1():
    """全武器：タッチの次の1コマで番号・色・絵が全部そろうか．撃ったときの弾がポーズ画面経由と同じか"""
    ok, pics = True, []
    for w in range(N):
        nes = nes_at("air"); owned(nes)
        if w == 0:                                  # P は，別の武器にしてから戻す
            menu_switch(nes, 2); nes.press("start", 4, 60); nes.poke(0xFD, 1); nes.poke(0xFE, 0); nes.press("start", 4, 120)
        else: menu_switch(nes, w)
        want_chr, want_pal = chrall(nes), pal(nes); clear_enemies(nes)
        ref = fire_trace(nes, plain(nes)); fref = nes.frame.copy()
        nes = nes_at("air"); owned(nes); start = w or 2
        rig = Rig(nes, "rockman2")
        if w == 0: rig.tap(*cell(2)); rig.run(12)
        rig.tap(*cell(w)); rig.run(1)
        r = nes.ram; same1 = nes.vpeek(0x900, 256).tobytes() == tiles(w) and r[0xA9] == w and pal(nes)[16:20] == want_pal[16:20]
        rig.run(120)
        sameall = chrall(nes) == want_chr and pal(nes)[16:] == want_pal[16:]      # 背景の色はエアーマン面が動かしている（空の色）ので，スプライト用の16個を比べる
        clear_enemies(nes); got = fire_trace(nes, rig.run); pics += [fref, nes.frame.copy()]
        # 弾は，向きと時計のずれ（点滅）で1コマずれることがあるので，出た弾の種類・相対位置・絵の集合で比べる
        A = [x[0] for x in ref]; B = [x[0] for x in got]
        sa = set(map(str, [x[1] for x in ref])); sb = set(map(str, [x[1] for x in got]))
        ta = {(t, c) for x in ref for t, c, _, _ in x[1]}; tb = {(t, c) for x in got for t, c, _, _ in x[1]}
        good = same1 and sameall and A == B and ta == tb and ref[-1][2] == got[-1][2]
        print("武器%2d 次のコマで全部そろう=%s 絵8KB・スプライトの色16個が基準と同じ=%s 弾の動き=%s 弾の絵と色=%s(スプライト完全一致=%s) エネルギー=%s 書き込み%d" %
              (w, same1, sameall, A == B, ta == tb, sa == sb, ref[-1][2] == got[-1][2], len(rig.log[-1][1])))
        if A != B: print("   ", next((i, a, b) for i, (a, b) in enumerate(zip(A, B)) if a != b))
        ok &= good; rig.close()
    sheet(pics, "shots/ext_weapons.png", cols=6); return ok


def t2(trials=160, state="air", seed=1):
    """w1 で撃っている最中（溜め・足場・時間停止もふくむ）に，時機をばらばらに w2 をタッチ"""
    rnd = random.Random(seed); bad = 0; had = 0; pics = []
    for i in range(trials):
        w1, w2 = rnd.randrange(N), rnd.randrange(N)
        if w1 == w2: continue
        nes = nes_at(state); owned(nes); rig = Rig(nes, "rockman2")
        rig.tap(*cell(w1)); rig.run(7)
        for _ in range(rnd.randrange(1, 4)): rig.run(rnd.randrange(1, 40), "b"); rig.run(rnd.randrange(1, 12), *rnd.choice([(), ("a",), ("right",), ("left",)]))
        n = len(shots(nes)); had += n > 0; before = nes.frame.copy(); lg = len(rig.log)
        rig.tap(*cell(w2)); rig.run(1); r = nes.ram
        good = r[0xA9] == w2 and nes.vpeek(0x900, 256).tobytes() == tiles(w2) and not shots(nes) and r[0xAA] == 0 and nes.vpeek(0x3F12, 2).tolist() == [PRG[PAL_TABLE + 4 * w2 + 2], PRG[PAL_TABLE + 4 * w2 + 3]]
        why = "" if good else "次のコマ A9=%d 枠=%s AA=%d 色=%s ボタンの直前=%s" % (r[0xA9], shots(nes), r[0xAA], nes.vpeek(0x3F12, 2).tolist(), r[0x2C])
        if i < 8: pics += [before, nes.frame.copy()]
        rig.run(60); clear_enemies(nes); e0 = nes.ram[0x9C:0xA7].copy()
        fired = False                              # のけぞり・壁ぎわなど撃てない瞬間があるので，間をあけて最大 8 回押す
        for _ in range(8):
            nes.poke(0x6C0, 28); rig.run(2, "b")
            for _ in range(10): rig.run(1); fired |= bool(shots(nes))
            if fired: break
            rig.run(15)
        r = nes.ram
        if not good or r[0xA9] != w2 or nes.vpeek(0x900, 256).tobytes() != tiles(w2) or not fired: bad += 1; print("  !!", i, w1, "→", w2, why, "撃った後の枠", shots(nes), "hp", r[0x6C0], "書き込み回数", len(rig.log) - lg)
        rig.close()
    sheet(pics, "shots/ext_midshot.png", cols=4)
    print("撃っている最中の切り替え（%s）: %d 回（うち弾が残っていた %d 回） 想定外 %d" % (state, trials, had, bad)); return bad == 0


def t3():
    """ボス戦：全ボスの保存場面で切り替えて当てる"""
    ok = True
    for st in ["air_boss_plain"] + ["boss%d" % i for i in (0, 1, 2, 3, 5, 6, 7)] + ["wily1_boss"]:
        nes = nes_at(st); owned(nes); rig = Rig(nes, "rockman2"); r = nes.ram
        for _ in range(60):
            if 2 <= nes.ram[0xB1] < 0x80: break
            rig.run(10)
        res = []
        for w in (3, 7, 2, 4):
            nes.poke(0x6C0, 28); rig.tap(*cell(w)); rig.run(1); r = nes.ram
            res.append((w, bool(r[0xA9] == w and nes.vpeek(0x900, 256).tobytes() == tiles(w)))); rig.run(20); rig.press("b"); rig.run(20)
        r = nes.ram; print("ボス戦 %-14s ステージ%d bstate=%02X ボス体力%2d 切り替え=%s" % (st, r[0x2A], r[0xB1], r[0x6C1], res)); ok &= all(x[1] for x in res) or r[0xB1] < 2
        rig.close()
    return ok


def t4():
    """ポーズ画面を開く・閉じる最中に，時機を変えてタッチ．閉じたあとの絵全体・武器が，ゲームの決まりどおりか"""
    bad = []
    for t in range(0, 24):
        nes = nes_at("air"); owned(nes); rig = Rig(nes, "rockman2")
        rig.run(t % 6); rig.nes.pad = 0
        if t < 12: rig.run(1, "start"); rig.run(t); rig.tap(*cell(2)); rig.run(100); mid = nes.frame.copy(); rig.run(4, "start"); rig.run(150)
        else: rig.run(4, "start"); rig.run(100); rig.run(4, "start"); rig.run((t - 12) * 8); rig.tap(*cell(2)); rig.run(150)
        w = int(nes.ram[0xA9]); good = w in (0, 2) and nes.ram[0x29] == 0x0E and nes.vpeek(0x900, 256).tobytes() == tiles(w)
        nes2chr = chrall(nes)
        if t == 0: ref = None
        rest = nes2chr[:0x900] + nes2chr[0xA00:]
        if t == 0: base = rest
        if not good or rest != base: bad.append((t, w))
        rig.close()
    print("ポーズ画面と重ねる: 24通り 想定外=%s" % bad); return not bad


def t5():
    """やられる → 再開後は P．もう一度タッチで替わる／持っていない武器は書かない"""
    nes = nes_at("air"); owned(nes); rig = Rig(nes, "rockman2"); rig.tap(*cell(7)); rig.run(30); rig.run(400, "right"); rig.run(700)
    r = nes.ram; a = (int(r[0xA8]), int(r[0xA9])); rig.tap(*cell(7)); rig.run(1); g = nes.ram[0xA9] == 7 and nes.vpeek(0x900, 256).tobytes() == tiles(7)
    print("やられたあと: 残機・武器=%s 再タッチの次のコマで M=%s" % (a, g)); rig.close()
    nes = nes_at("air"); nes.poke(0x9A, 0); nes.poke(0x9B, 0); rig = Rig(nes, "rockman2"); rig.tap(*cell(7)); rig.run(20); g2 = not rig.log
    print("持っていない武器: 書き込み無し=%s" % g2); rig.close(); return g and g2 and a[1] == 0


def t6():
    """従来の環境（1コマ1バイト・絵へは直接書けない）で，これまでの機能がそのまま動くか"""
    ok = True
    for w in (1, 2, 7, 10):
        nes = nes_at("air"); owned(nes); rig = Rig(nes, "rockman2", ext=False); rig.tap(*cell(w)); rig.run(12); a = nes.ram[0xA9] == w; rig.run(750)
        g = a and nes.vpeek(0x900, 256).tobytes() == tiles(w) and nes.ram[0xA9] == w and all(x[0] < 0x800 for _, l in rig.log for x in l); ok &= g
        print("従来の環境 武器%2d: 12コマ後に番号=%s 絵もそろった=%s" % (w, a, g)); rig.close()
    return ok


def t7():
    """アイテム1〜3号の足場に乗ったまま替える：足場が消えて落ち，そのあと普通に歩ける・跳べるか（3号は壁が要るので，出したまま替えるだけ）"""
    ok = True
    for w in (9, 10, 11):
        nes = nes_at("air"); owned(nes); rig = Rig(nes, "rockman2"); rig.tap(*cell(w)); rig.run(12); clear_enemies(nes); y0 = int(nes.ram[0x4A0])
        rig.press("b", n=2, after=30); r = nes.ram; s = next(i for i in range(2, 7) if r[0x420 + i] & 0x80)
        for t in range(60):                          # 足場の上に置く
            r = nes.ram
            if t < 3: nes.poke(0x460, int(r[0x460 + s])); nes.poke(0x440, int(r[0x440 + s])); nes.poke(0x4A0, int(r[0x4A0 + s]) - 28)
            rig.run(1); clear_enemies(nes)
        r = nes.ram; ride = (int(r[0x4A0]) < y0 - 4, r[0x5A0:0x5A3].tolist(), int(r[0x2C])); f = nes.frame.copy()
        rig.tap(*cell(0)); rig.run(1); gone = not shots(nes) and not nes.ram[0x5A0:0x5A3].any(); rig.run(60); x0 = int(nes.ram[0x460]); y1 = int(nes.ram[0x4A0]); rig.run(20, "left"); mv = int(nes.ram[0x460]) != x0; rig.run(4, "a"); rig.run(6, "a"); jump = int(nes.ram[0x4A0]) < y1
        g = (ride[0] or w == 11) and gone and mv and jump; ok &= g; print("アイテム%d号に乗ったまま P へ: 乗っていた=%s 足場が消えた=%s 着地 y=%d（元 %d） 歩ける=%s 跳べる=%s" % (w - 8, ride, gone, y1, y0, mv, jump)); rig.close()
    return ok


ETANK = (225, 16)
def t8(trials=60):
    """E缶をタッチで使う：ライフ 28 と E缶 1つ減が同じコマに入り，そのあとも普通に戦える・やられる・再開できる"""
    rnd = random.Random(8); bad = used = died = 0
    for i in range(trials):
        nes = nes_at(["air_boss_plain", "air", "boss3", "boss6"][i % 4]); owned(nes); nes.poke(0xA7, 3); hp = rnd.choice([1, 2, 4, 9, 20]); nes.poke(0x6C0, hp); rig = Rig(nes, "rockman2")
        rig.run(rnd.randrange(1, 90), *rnd.choice([(), ("a",), ("right",), ("right", "b")]))                 # 食らった瞬間・やられた瞬間にも重なる
        n = len(rig.log); rig.tap(*ETANK); one = len(rig.log) == n; rig.run(rnd.randrange(3, 20)); rig.tap(*ETANK); wrote = len(rig.log) > n; h0 = int(nes.ram[0x6C0]); alive = bool(nes.ram[0x420] & 0x80)
        rig.run(1); r = nes.ram; used += wrote
        ok = one and (not wrote or (r[0xA7] == 2 and r[0x6C0] > 14)) and (wrote or r[0xA7] == 3)
        dead = False
        for _ in range(60):                         # そのあと 10 秒：止まらずに，生きているか，やられて再開する
            rig.run(10, *rnd.choice([(), ("b",), ("right",), ("a",)])); dead |= nes.ram[0x6C0] == 0 or not nes.ram[0x420] & 0x80
        died += dead
        if dead: rig.run(500)
        banks, xs = set(), set()                    # 処理落ちのコマは別のバンクが見えるので 240 コマで見る．左右に動ける（メタルマンの床は右へ流れ，壁ぎわでは動きが小さいので長めに）
        for k in range(240): nes.poke(0x6C0, 28); rig.run(1, "left" if k < 120 else "right"); banks.add(int(nes.ram[0x29])); xs.add(int(nes.ram[0x460]))
        ok &= 0x0E in banks and len(xs) > 5
        if not ok: bad += 1; print("  !!", i, "一度め書かない", one, "書いた", wrote, "E缶", r[0xA7], "直前", h0, alive, "HP", r[0x6C0], "バンク", banks, "横", len(xs))
        rig.close()
    # やられる瞬間（HP が 0 になるコマの前後）に，書き込みだけを直接重ねる：ふつうにやられて再開するか，助かるかのどちらか
    stuck = 0
    for d in range(0, 40, 2):
        nes = nes_at("air"); owned(nes); nes.poke(0xA7, 2); nes.poke(0x4A0, 0xF0); t = 0
        while nes.ram[0x420] & 0x80 and t < 300: nes.run(1); t += 1
        nes.run(d); gamelib.write_all(nes, [[0x6C0, 28], [0xA7, 1]]); nes.run(900); r = nes.ram; stuck += not (r[0x420] & 0x80 and r[0x6C0] == 28 and r[0x29] == 0x0E)
    print("E缶: %d 回（使えた %d，そのあとやられた %d） 想定外 %d ／ やられた直後に重ねた 20 通り 再開しない %d" % (trials, used, died, bad, stuck)); return not bad and not stuck

if __name__ == "__main__":
    ts = [t1, t2, t3, t4, t5, t6, t7, t8]; pick = [int(a) for a in sys.argv[1:]] or range(1, 9); ok = True
    if 2 in pick: ok &= t2(60, 'air_boss_plain', 2) and t2(40, 'boss3', 3)
    for i in pick: ok &= bool(ts[i - 1]())
    print("すべて想定どおり" if ok else "!! 想定と違う結果があります")
