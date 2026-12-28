"""ロックマン4 の素材と場面を .cache/rockman4/ に作る（ビルドの前に1回実行する．2〜3分）．
    python3 games/rockman4/capture.py
作るもの（assets/ は ROM 由来なので git には入れない）
  assets/rock.png      武器14種の色のロックマン（24x24 を横に14個．ゲーム画面から切り出し）
  assets/faces.png     ボス8体の顔（32x32 を横に8個．ステージ番号 $22 の順．ステージ選択画面から切り出し）
  assets/font.png      数字と英大文字（パスワード画面のときの CHR-RAM から）
  assets/password.json パスワードの決まり（ゲームのパスワード表示を，持っている武器を変えながら読んで作った表）
  sel.st / toad.st / boss.st / got2.st  ステージ選択，トードマン面の開始地点，トードマン戦，撃破後（e2e.py・shots.py が使う）
ついでに確かめること：ステージ番号 $22 の並び，$A9（撃破で立つビット），$B4/$B3（入手），$132/$BF/$317（ボス戦），パスワードの決まり（乱数で選んだ組み合わせ）．"""
import json, os, random, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm4lib import CACHE, GID, nes_at, save, ROOT, PAL_TABLE, N_WEAPON, PW_PAIRS, CHR_OFF
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
# ステージ番号 → 選択画面の(段,列)，そこへ動かす十字キー
FACE_AT = {4: (0, 0), 6: (0, 1), 7: (0, 2), 3: (1, 0), 0: (1, 2), 1: (2, 0), 2: (2, 1), 5: (2, 2)}
MOVES = {(0, 0): ("left", "up"), (0, 1): ("up",), (0, 2): ("right", "up"), (1, 0): ("left",), (1, 2): ("right",), (2, 0): ("left", "down"), (2, 1): ("down",), (2, 2): ("right", "down")}


def rock_sheet(nes, pal):
    """いまの場面のロックマンを，色を変えながら 24x24 で切り出す．背景は「ロックマンを消した1コマ」との差で抜く"""
    st = nes.save_state()
    nes.poke(0x300, 0); nes.run(2); bg = nes.frame.copy()
    nes.load_state(st); nes.run(2); base = nes.frame.copy()
    ys, xs = np.where((base != bg).any(-1))
    assert len(ys) > 50, "ロックマンを画面から見つけられない"
    cx = (xs.min() + xs.max() + 1) // 2; y1 = ys.max() + 1
    box = (slice(y1 - 24, y1), slice(cx - 12, cx + 12))
    mask = (base != bg).any(-1)[box]
    sheet = np.zeros((24, 24 * len(pal), 4), np.uint8)
    for w, p in enumerate(pal):
        nes.load_state(st); nes.run(1)
        for a, v in ((0x612, p[0]), (0x632, p[0]), (0x613, p[1]), (0x633, p[1]), (0x18, 0xFF)): nes.poke(a, v)
        nes.run(2)
        c = nes.frame[box]
        sheet[:, w * 24:w * 24 + 24, :3] = c; sheet[:, w * 24:w * 24 + 24, 3] = mask * 255
    nes.load_state(st); nes.run(1)
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))


def kill_boss(nes):
    """ボスの体力を 1 にしてバスターで倒す（素材づくりのための近道）"""
    for i in range(3000):
        r = nes.ram
        if r[0x467] == 0: break
        if r[0x467] > 1: nes.poke(0x467, 1)
        nes.poke(0xB0, 0x9C)
        d = "right" if r[0x347] > r[0x330] else "left"
        nes.hold(*((d, "b") if i % 8 < 3 else (d,) if i % 60 < 4 else ())); nes.run(1)
    nes.pad = 0
    assert nes.ram[0x467] == 0, "ボスを倒せなかった"


def pw_screen(nes, st, own):
    """撃破後の場面から，持っている武器（番号の集合）を入れ替えてパスワード画面まで進め，点（スプライト）を読む → マス番号の集合"""
    nes.load_state(st); nes.run(1)
    for i in range(1800):
        if i < 1200:
            for w in range(4, 14): nes.poke(0xB0 + w, 0x9C if w in own else 0)
        nes.run(1)
    r = nes.ram; out = set()
    for i in range(0, 0x100, 4):
        y, t, at, x = [int(v) for v in r[0x200 + i:0x204 + i]]
        if y < 130 and t == 1: out.add((y - 39) // 16 * 6 + (x - 56) // 16)
    assert len(out) == 6, "パスワード表示を読めていない: %s" % sorted(out)
    return out


def password(nes, st):
    s0 = pw_screen(nes, st, ())
    single = {w: pw_screen(nes, st, (w,)) for a, b in PW_PAIRS for w in (a, b)}
    c0 = set(s0); c1 = None
    for s in single.values(): c0 -= s; c1 = (s - s0) if c1 is None else c1 & (s - s0)
    assert len(c0) == 1 and len(c1) == 1, (c0, c1)
    count = [c0.pop(), c1.pop()]; pairs = []; both = {}
    for a, b in PW_PAIRS:
        base = s0 - single[a] - {count[0]}; ca = single[a] - s0 - {count[1]}; cb = single[b] - s0 - {count[1]}
        assert len(base) == 1 and len(ca) == 1 and len(cb) == 1 and base == s0 - single[b] - {count[0]}, (a, b)
        both[(a, b)] = pw_screen(nes, st, (a, b)) - s0
        pairs.append({"a": a, "b": b, "cells": [list(base)[0], list(ca)[0], list(cb)[0], None]})
    c2 = set.intersection(*both.values()); assert len(c2) == 1, c2
    count.append(c2.pop())
    for p in pairs:
        c = both[(p["a"], p["b"])] - {count[2]}; assert len(c) == 1; p["cells"][3] = c.pop()
    order = [w for a, b in PW_PAIRS for w in (a, b)]

    def model(own, cnt):
        c = set(); n = 0
        for p in pairs:
            a = p["a"] in own; b = p["b"] in own; c.add(p["cells"][a + 2 * b]); n += a + b
        if cnt[n] is not None: c.add(cnt[n])
        return c
    for n in range(3, 11):
        own = order[:n]; count.append(None)
        rest = pw_screen(nes, st, own) - model(own, count); assert len(rest) == 1, (n, rest)
        count[n] = rest.pop()
    random.seed(4)
    tests = [tuple(w for w in order if random.random() < 0.5) for _ in range(30)]
    bad = [t for t in tests if model(t, count) != pw_screen(nes, st, t)]
    print("パスワードの決まり：乱数で選んだ %d 通りを実機表示と照合，不一致 %d" % (len(tests), len(bad)))
    assert not bad, bad
    json.dump({"pairs": pairs, "count": count}, open(os.path.join(OUT, "password.json"), "w"))
    print("pairs", pairs, "count", count)


def font(nes):
    """フォント（パスワード画面のときの CHR-RAM：タイル $70〜 が数字，$80〜 が A〜Z．数字は 0 以外が字，英字は第2色が字で地が第3色）"""
    tiles = gamelib.chr_tiles(None, nes.save_state()[0][CHR_OFF:CHR_OFF + 0x1000])
    glyphs = [(t > 0) * 1 for t in tiles[0x70:0x7A]] + [(t == 2) * 1 for t in tiles[0x80:0x9A]]
    gamelib.font_png(glyphs, os.path.join(OUT, "font.png"))


def main():
    if sys.argv[1:] == ["font"]:           # フォントだけ作り直す（got2.st が要る）
        nes = nes_at("got2"); nes.run(1800); font(nes); return
    g = gamelib.game(GID); prg = gamelib.prg(gamelib.rom_bytes(g))
    pal = [prg[PAL_TABLE + 4 * w + 1:PAL_TABLE + 4 * w + 3] for w in range(N_WEAPON)]
    nes = nes_at(); nes.run(800); nes.press("start", 5, 150); nes.press("start", 5, 150); save(nes, "sel")
    st_sel = nes.save_state()
    # --- ボスの顔と，ステージ番号の並びの確認 ---
    f = nes.frame
    faces = np.zeros((32, 32 * 8, 3), np.uint8)
    for sid, (r, c) in FACE_AT.items():
        faces[:, sid * 32:sid * 32 + 32] = f[32 + 64 * r:64 + 64 * r, 32 + 80 * c:64 + 80 * c]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))
    for sid, rc in FACE_AT.items():
        nes.load_state(st_sel); nes.run(1)
        for b in MOVES[rc]: nes.press(b, 5, 20)
        nes.press("start", 5, 100)
        assert nes.ram[0x22] == sid, "ステージ番号が想定と違う: %s → %02X" % (rc, nes.ram[0x22])
    print("ステージ番号 $22 の並び：8ステージとも想定どおり")
    # --- トードマン面に入る（ラッシュコイルだけの本来の状態）---
    nes.load_state(st_sel); nes.run(1)
    for b in MOVES[FACE_AT[1]]: nes.press(b, 5, 20)
    nes.press("start", 5, 100)
    for i in range(2500):
        nes.run(1); r = nes.ram
        if i > 600 and r[0xB0] == 0x9C and r[0x30] == 0 and r[0x130] & 0x80: break
    nes.run(60); r = nes.ram
    assert r[0x22] == 1 and r[0xA0] == 0 and r[0xB1] == 0x9C and r[0xB4] == 0 and r[0xA9] == 0 and r[0x300] == 1, "ステージ開始時の値が想定と違う"
    save(nes, "toad")
    rock_sheet(nes, pal)
    # --- ボス前から再開（落下でやられ，再開位置 $1F を 2 に固定）→ ボス部屋 ---
    for i in range(700):
        nes.poke(0x1F, 2)
        if i < 40: nes.poke(0x378, 0xF4)
        nes.run(1)
    assert nes.ram[0xA1] == 1 and nes.ram[0xF9] == 0x1A, "ボス前から再開できなかった"
    seen9 = False
    for i in range(1500):
        nes.hold("right", "a") if (i // 20) % 3 == 0 else nes.hold("right"); nes.run(1); r = nes.ram; nes.poke(0xB0, 0x9C)
        seen9 |= r[0x30] == 9
        if seen9 and r[0x30] != 9: break
    nes.pad = 0; nes.run(5); r = nes.ram
    assert r[0x132] & 0x80 and r[0xBF] == 0x1C and r[0x467] == 0x1C and r[0x317] == 0x8D, "ボス戦の値が想定と違う"
    nes.poke(0xA1, 2); nes.poke(0x1F, 0)
    save(nes, "boss")
    kill_boss(nes)
    nes.run(1050); r = nes.ram
    print("トードマン撃破後  $A9=%02X" % r[0xA9])
    assert r[0xA9] == 0x02, "撃破ビットが想定と違う"
    save(nes, "got2"); st = nes.save_state()
    nes.run(1800); r = nes.ram
    print("入手  $B4（TO）=%02X  $B3（RM）=%02X" % (r[0xB4], r[0xB3]))
    assert r[0xB4] == 0x9C and r[0xB3] == 0x9C
    nes.screenshot(os.path.join(CACHE, "password_screen.png"), 1)
    font(nes)
    password(nes, st)
    print("出力:", OUT)


if __name__ == "__main__":
    main()
