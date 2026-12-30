"""ロックマン3 の素材と場面を .cache/rockman3/ に作る（ビルドの前に1回実行する）．
    python3 games/rockman3/capture.py
作るもの（assets/ は ROM 由来なので git には入れない）
  assets/rock.png   武器12種の色のロックマン（24x24 を横に12個．ゲーム画面から切り出し）
  assets/faces.png  ボス8体の顔（32x32 を横に8個．ステージ番号 $22 の順．ステージ選択画面から切り出し）
  sel.st / snake.st / boss.st / got.st  ステージ選択，スネークマン面の開始地点，スネークマン戦，武器入手の画面（e2e.py・shots.py が使う）
ついでに確かめること：$61（撃破で立つビット），$A8（サーチスネーク入手），$5A/$B0/$33F（ボス戦），
パスワードの決まり（ROM の表から計算した点が，ゲームの表示＝スプライトの位置と色に一致すること）．"""
import os, random, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm3lib import CACHE, GID, nes_at, save, ROOT, PAL_TABLE, N_WEAPON, TAG, pw_model
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
FACE_AT = {6: (0, 0), 5: (0, 1), 0: (0, 2), 3: (1, 0), 4: (1, 2), 2: (2, 0), 1: (2, 1), 7: (2, 2)}   # ステージ番号 → 選択画面の(段,列)


def rock_sheet(nes, pal, pal_addr=((0x612, 0x632), (0x613, 0x633)), flag=0x18, hide=0x300):
    """いまの場面のロックマンを，色を変えながら 24x24 で切り出す．背景は「ロックマンを消した1コマ」との差で抜く"""
    st = nes.save_state()
    nes.poke(hide, 0); nes.run(2); bg = nes.frame.copy()
    nes.load_state(st); nes.run(2); base = nes.frame.copy()
    ys, xs = np.where((base != bg).any(-1))
    assert len(ys) > 50, "ロックマンを画面から見つけられない"
    cx = (xs.min() + xs.max() + 1) // 2; y1 = ys.max() + 1
    box = (slice(y1 - 24, y1), slice(cx - 12, cx + 12))
    mask = (base != bg).any(-1)[box]
    sheet = np.zeros((24, 24 * len(pal), 4), np.uint8)
    for w, p in enumerate(pal):
        nes.load_state(st); nes.run(1)
        for i in range(2):
            for a in pal_addr[i]: nes.poke(a, p[i])
        nes.poke(flag, 1); nes.run(2)
        c = nes.frame[box]
        sheet[:, w * 24:w * 24 + 24, :3] = c; sheet[:, w * 24:w * 24 + 24, 3] = mask * 255
    nes.load_state(st); nes.run(1)
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))


def kill_boss(nes):
    """ボスの体力を 1 にしてバスターで倒す（素材づくりのための近道）"""
    for i in range(3000):
        r = nes.ram
        if r[0x4FF] & 0x1F == 0: break
        if r[0x4FF] & 0x1F > 1: nes.poke(0x4FF, (r[0x4FF] & 0xE0) | 1)
        nes.poke(0xA2, 0x9C)
        d = "right" if r[0x37F] > r[0x360] else "left"
        nes.hold(*((d, "b") if i % 8 < 3 else (d,) if i % 60 < 4 else ())); nes.run(1)
    nes.pad = 0
    assert nes.ram[0x4FF] & 0x1F == 0, "ボスを倒せなかった"


def pw_screen(nes, st, beat, phase, etank, wait=900):
    """武器入手の画面から，値を入れ替えてパスワード画面まで進め，点（スプライト）を読む → {マス番号: 1 赤 / 2 青}"""
    nes.load_state(st); nes.run(1)
    nes.poke(0x61, beat); nes.poke(0x60, phase); nes.poke(0xAF, etank)
    nes.run(wait)
    r = nes.ram; out = {}
    if r[0xE9] != 0x76: return None          # パスワード画面が出ていない（8体または4ステージを全て終えた直後は，別の画面へ進む）
    for i in range(0, 0x100, 4):
        y, t, at, x = [int(v) for v in r[0x200 + i:0x204 + i]]
        if y < 0xEF and t in (0xE4, 0xE5):
            cx = (x - 48) // 16; cy = (y - 39) // 16 if y < 96 else (y - 47) // 16
            out[cy * 6 + cx] = 1 if t == 0xE4 else 2
    return out


def main():
    g = gamelib.game(GID); prg = gamelib.prg(gamelib.rom_bytes(g))
    pal = [prg[PAL_TABLE + 4 * w + 1:PAL_TABLE + 4 * w + 3] for w in range(N_WEAPON)]
    nes = nes_at(); nes.run(300); nes.press("start", 5, 200)
    if TAG == "us": nes.press("start", 5, 200)      # 米国版は GAME START／PASS WORD を選ぶ画面が1つ多い
    save(nes, "sel")
    # --- ボスの顔 ---
    f = nes.frame
    faces = np.zeros((32, 32 * 8, 3), np.uint8)
    for sid, (r, c) in FACE_AT.items():
        faces[:, sid * 32:sid * 32 + 32] = f[32 + 64 * r:64 + 64 * r, 32 + 80 * c:64 + 80 * c]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))
    # --- スネークマン面に入る（武器はラッシュコイルだけの本来の状態）---
    nes.press("up", 5, 20); nes.press("start", 5, 100)
    for i in range(2000):
        nes.run(1); r = nes.ram
        if r[0x300] & 0x80 and r[0x30] == 0 and r[0xA2] == 0x9C and r[0xF8] == 0: break
    nes.run(60); r = nes.ram
    assert r[0x22] == 5 and r[0xA0] == 0 and r[0xA9] == 0x9C and r[0xA3] == 0 and r[0x61] == 0, "ステージ開始時の値が想定と違う"
    save(nes, "snake")
    rock_sheet(nes, pal)
    # --- ボス前から再開（落下でやられ，進み具合 $6F を大きくしておく）→ ボス部屋 ---
    for i in range(700):
        nes.poke(0x6F, 0x7F)
        if i < 30: nes.poke(0x3C0, 0xF0); nes.poke(0x3E0, 1)
        nes.run(1)
    assert nes.ram[0xAE] == 1 and nes.ram[0xF9] == 0x18, "ボス前から再開できなかった"
    seen9 = False
    for i in range(1500):
        nes.hold("right"); nes.run(1); r = nes.ram
        seen9 |= r[0x30] == 9
        if seen9 and r[0x30] != 9 and r[0xB0] == 0x9C: break
    nes.pad = 0
    assert r[0x5A] & 0x80 and r[0x4FF] == 0x1C and r[0x33F] == 0xD4, "ボス戦の値が想定と違う"
    nes.poke(0xAE, 2)
    save(nes, "boss")
    kill_boss(nes)
    nes.run(1000); r = nes.ram
    print("スネークマン撃破後  $61=%02X  $A8=%02X" % (r[0x61], r[0xA8]))
    assert r[0x61] == 0x20 and r[0xA8] == 0x9C, "撃破ビットが想定と違う"
    save(nes, "got"); st = nes.save_state()
    # --- パスワードの決まりを実機表示と照合（$60＝0 のあいだ．8体すべて撃破のときは別の画面へ進むので除く）---
    random.seed(3)
    tests = [(random.randrange(255), 0, random.randrange(10)) for _ in range(40)] + [(1 << b, 0, 0) for b in range(8)] + [(0x20, 0, e) for e in range(10)]
    bad = [t for t in tests if pw_model(prg, *t) != pw_screen(nes, st, *t)]
    print("パスワードの決まり（8ボスの途中）：%d 通りを実機表示と照合，不一致 %d" % (len(tests), len(bad)))
    assert not bad, bad
    # ドクロボット以降（$60＝9，$12，$FF）は，同じ画面に値だけ入れて照合を試みる（画面が出ない組み合わせは数えない）
    tests2 = [(0x3A | m, 9, e) for m, e in ((0, 0), (1, 2), (5, 0), (0x45, 3), (0x80, 1), (0xC5, 9), (0xC4, 4))] + [(0xFF, 0x12, 0), (0xFF, 0x12, 5), (0xFF, 0xFF, 0), (0xFF, 0xFF, 7)]
    ok = ng = skip = 0
    for t in tests2:
        got = pw_screen(nes, st, *t)
        if got is None: skip += 1
        elif got == pw_model(prg, *t): ok += 1
        else: ng += 1; print("  不一致", t, got, pw_model(prg, *t))
    print("パスワードの決まり（ドクロボット以降）：一致 %d，不一致 %d，画面が出ず照合できず %d" % (ok, ng, skip))
    nes.load_state(st); nes.run(900); save(nes, "pw"); nes.screenshot(os.path.join(CACHE, "password_screen.png"), 1)
    print("出力:", OUT)


if __name__ == "__main__":
    main()
