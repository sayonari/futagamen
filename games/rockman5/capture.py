"""ロックマン5 の素材と場面を .cache/rockman5/ に作る（ビルドの前に1回実行する．3〜4分）．
    python3 games/rockman5/capture.py
作るもの（assets/ は ROM 由来なので git には入れない）
  assets/rock.png      武器13種の色のロックマン（24x24 を横に13個．ゲーム画面から切り出し）
  assets/faces.png     ボス8体の顔（32x32 を横に8個．ステージ番号の順．ステージ選択画面から切り出し）
  sel.st / stone.st / boss.st / got.st  ステージ選択，ストーンマン面の開始地点，ストーンマン戦，撃破後（e2e.py・shots.py が使う）
ついでに確かめること：ステージ番号 $6C の並び，$6E（撃破で立つビット），$B6（パワーストーン入手），$2F/$458/$308（ボス戦），パスワードの決まり（ROM の表から計算した点が，ゲームの表示＝スプライトの位置と色に一致すること）．"""
import os, random, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm5lib import CACHE, GID, nes_at, save, ROOT, PAL_TABLE, N_WEAPON, CURSOR, FACE_AT, MOVES
from tables import pw_model
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
FACE_XY = (33, 32)     # 選択画面の左上の顔の位置（列は 80，段は 64 ずつ）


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
        for a, v in ((0x612, p[0]), (0x632, p[0]), (0x7C2, p[0]), (0x613, p[1]), (0x633, p[1]), (0x7C3, p[1]), (0x18, 1)): nes.poke(a, v)
        nes.run(2)
        c = nes.frame[box]
        sheet[:, w * 24:w * 24 + 24, :3] = c; sheet[:, w * 24:w * 24 + 24, 3] = mask * 255
    nes.load_state(st); nes.run(1)
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))


def face_sheet(nes):
    f = nes.frame
    faces = np.zeros((32, 32 * 8, 3), np.uint8)
    for sid, (r, c) in FACE_AT.items():
        faces[:, sid * 32:sid * 32 + 32] = f[FACE_XY[1] + 64 * r:FACE_XY[1] + 32 + 64 * r, FACE_XY[0] + 80 * c:FACE_XY[0] + 32 + 80 * c]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))


def kill_boss(nes):
    """ボスの体力を 1 にしてバスターで倒す（素材づくりのための近道）"""
    for i in range(9000):
        r = nes.ram
        if r[0x458] == 0: break
        if r[0x458] > 1: nes.poke(0x458, 1)
        nes.poke(0xB0, 0x9C)
        d = "right" if r[0x338] > r[0x330] else "left"
        btn = [d] if i % 40 < 6 else []
        if i % 6 < 3: btn.append("b")
        if i % 120 < 15: btn.append("a")
        nes.hold(*btn); nes.run(1)
    nes.pad = 0
    assert nes.ram[0x458] == 0, "ボスを倒せなかった"


def pw_screen(nes, st, beat, letters):
    """撃破後の場面から，倒したボス $6E と文字板 $6D を入れ替えてパスワード画面まで進め，点（スプライト）を読む → {マス番号: 1 赤 / 2 青}"""
    nes.load_state(st); nes.run(1)
    for i in range(1500):
        if i < 900: nes.poke(0x6E, beat); nes.poke(0x6D, letters)
        nes.run(1)
    r = nes.ram; out = {}
    for i in range(0, 0x100, 4):
        y, t, at, x = [int(v) for v in r[0x200 + i:0x204 + i]]
        if 40 <= y < 140 and x < 160 and t in (0x8B, 0x8C): out[(y - 47) // 16 * 6 + (x - 56) // 16] = 1 if t == 0x8B else 2
    assert len(out) == 6, "パスワード表示を読めていない: %s" % out
    return out


def password(nes, st, prg):
    """ROM の表から計算した点（tables.pw_model）が，ゲームの表示と一致するかを照合する"""
    random.seed(5)
    tests = [(random.randrange(256), random.randrange(256)) for _ in range(30)] + [(0xFF, 0xFF), (0xFF, 0), (0, 0xFF), (0, 0), (4, 0)]
    tests += [(v, v) for v in (0x24, 0x49, 0xC0, 0x3F)]          # ボスの組と文字板の組が同じ値になる場合
    bad = [t for t in tests if pw_model(prg, *t) != pw_screen(nes, st, *t)]
    print("パスワードの決まり：%d 通りを実機表示と照合，不一致 %d" % (len(tests), len(bad)))
    assert not bad, bad


def main():
    g = gamelib.game(GID); prg = gamelib.prg(gamelib.rom_bytes(g))
    if sys.argv[1:] == ["assets"]:         # 絵だけ作り直す（sel.st と stone.st が要る）
        face_sheet(nes_at("sel"))
        rock_sheet(nes_at("stone"), [prg[PAL_TABLE + 4 * CURSOR[w] + 1:PAL_TABLE + 4 * CURSOR[w] + 3] for w in range(N_WEAPON)]); return
    if sys.argv[1:] == ["password"]:       # パスワードの照合だけやり直す（got.st が要る）
        nes = nes_at("got"); password(nes, nes.save_state(), prg); return
    pal = [prg[PAL_TABLE + 4 * CURSOR[w] + 1:PAL_TABLE + 4 * CURSOR[w] + 3] for w in range(N_WEAPON)]
    nes = nes_at(); nes.run(1000); nes.press("start", 5, 150); nes.press("start", 5, 150); save(nes, "sel")
    st_sel = nes.save_state()
    # --- ボスの顔と，ステージ番号の並びの確認 ---
    face_sheet(nes)
    for sid, rc in FACE_AT.items():
        nes.load_state(st_sel); nes.run(1)
        for b in MOVES[rc]: nes.press(b, 5, 20)
        nes.press("start", 5, 100)
        assert nes.ram[0x6C] == sid, "ステージ番号が想定と違う: %s → %02X" % (rc, nes.ram[0x6C])
    print("ステージ番号 $6C の並び：8ステージとも想定どおり")
    # --- ストーンマン面に入る（ラッシュコイルだけの本来の状態）---
    nes.load_state(st_sel); nes.run(1)
    for b in MOVES[FACE_AT[2]]: nes.press(b, 5, 20)
    nes.press("start", 5, 100)
    for i in range(2500):
        nes.run(1); r = nes.ram
        if i > 500 and r[0xB0] == 0x9C and r[0x30] == 0 and r[0x2D] & 0x80: break
    nes.run(60); r = nes.ram
    assert r[0x6C] == 2 and r[0x26] == 2 and r[0x32] == 0 and r[0xBA] == 0x9C and r[0xB6] == 0 and r[0x6E] == 0 and r[0x300] == 1, "ステージ開始時の値が想定と違う"
    save(nes, "stone")
    rock_sheet(nes, pal)
    # --- ボス前から再開（落下でやられ，進み具合 $69 を大きくしておく）→ ボス部屋 ---
    for i in range(800):
        nes.poke(0x69, 0xFF)
        if i < 40: nes.poke(0x378, 0xF4)
        nes.run(1)
    assert nes.ram[0xBF] == 1 and nes.ram[0xF9] == 0x20, "ボス前から再開できなかった"
    for i in range(1500):
        nes.hold("right"); nes.run(1); r = nes.ram; nes.poke(0xB0, 0x9C)
        if r[0x2F] & 0x80 and r[0x30] in (0, 1) and i > 300: break
    nes.pad = 0; nes.run(30); r = nes.ram
    assert r[0x2F] & 0x80 and r[0x458] == 0x1C and r[0x308] == 0x69, "ボス戦の値が想定と違う"
    nes.poke(0xBF, 2); nes.poke(0x69, 0)
    save(nes, "boss")
    kill_boss(nes)
    nes.run(900); r = nes.ram
    print("ストーンマン撃破後  $6E=%02X" % r[0x6E])
    assert r[0x6E] == 0x04, "撃破ビットが想定と違う"
    save(nes, "got"); st = nes.save_state()
    nes.run(1500); r = nes.ram
    print("入手  $B6（PS）=%02X" % r[0xB6]); assert r[0xB6] == 0x9C
    nes.screenshot(os.path.join(CACHE, "password_screen.png"), 1)
    password(nes, st, prg)
    print("出力:", OUT)


if __name__ == "__main__":
    main()
