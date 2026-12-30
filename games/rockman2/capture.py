"""ロックマン2 の素材と実測データを .cache/rockman2/assets/ に作る（ビルドの前に1回実行する）．
    python3 games/rockman2/capture.py
作るもの
  rock.png      武器12種の色のロックマン（24x24 を横に12個．ゲーム画面から切り出し）
  faces.png     ボス8体の顔（32x32 を横に8個．ステージ番号 $2A の順．ステージ選択画面から切り出し）
  password.json パスワードの決まり（ゲームのパスワード表示を，倒したボスと E缶の数を変えながら読んで作った表）
どれも ROM 由来なので git には入れない．
ついでに確かめること：$9A/$9B（ボス撃破で立つビット），$B1/$B3/$6C1（ボス戦），パスワードの決まりが乱数で選んだ組み合わせでも合うこと．"""
import json, os, random, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm2lib import CACHE, nes_at, save, ROOT, TAG, PAL_TABLE
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
FACE_AT = {3: (0, 0), 1: (0, 1), 4: (0, 2), 0: (1, 0), 2: (1, 2), 6: (2, 0), 5: (2, 1), 7: (2, 2)}   # ステージ番号 → 選択画面の(段,列)


def boot(nes):
    """電源投入から START / PASS WORD の画面まで"""
    nes.run(1000); nes.press("start", 5, 180); nes.press("start", 5, 580)


def main():
    g = gamelib.game("rockman2"); prg = gamelib.prg(gamelib.rom_bytes(g))
    pal = [prg[PAL_TABLE + 4 * w + 2:PAL_TABLE + 4 * w + 4] for w in range(12)]
    nes = nes_at(); boot(nes); save(nes, "sel")
    st_sel = nes.save_state()

    # --- ボスの顔 ---
    nes.press("start", 5, 180)
    f = nes.frame
    faces = np.zeros((32, 32 * 8, 3), np.uint8)
    for sid, (r, c) in FACE_AT.items():
        faces[:, sid * 32:sid * 32 + 32] = f[32 + 64 * r:64 + 64 * r, 48 + 64 * c:80 + 64 * c]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))

    # --- エアーマン面に入る（武器を何も持っていない本来の状態）---
    nes.press("up", 5, 20); nes.press("start", 5, 120)
    while not nes.ram[0x420] & 0x80: nes.run(1)
    nes.run(120)
    r = nes.ram
    assert r[0x2A] == 1 and r[0x9A] == 0 and r[0xA9] == 0 and r[0x6C0] == 28, "ステージ開始時の値が想定と違う"
    save(nes, "air")

    # --- ロックマンの絵（色を変えながら切り出す）---
    x = int(r[0x460]) - int(r[0x1F]); y = int(r[0x4A0])
    sky = tuple(nes.frame[y - 12, x - 12])
    sheet = np.zeros((24, 24 * 12, 4), np.uint8)
    for w in range(12):
        nes.poke(0x368, pal[w][0]); nes.poke(0x369, pal[w][1]); nes.run(2)
        c = nes.frame[y - 12:y + 12, x - 12:x + 12]
        a = np.any(c != np.array(sky, np.uint8), axis=2)
        sheet[:, w * 24:w * 24 + 24, :3] = c; sheet[:, w * 24:w * 24 + 24, 3] = a * 255
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))
    nes.poke(0x368, pal[0][0]); nes.poke(0x369, pal[0][1])

    # --- ボス前から再開（落下でやられ，再開位置 $B0 を 2 に固定）→ ボス部屋 ---
    for i in range(40): nes.poke(0x4A0, 0xF4); nes.run(1)
    for i in range(700): nes.poke(0xB0, 2); nes.run(1)
    for i in range(1500):
        nes.hold("right"); nes.run(1); r = nes.ram
        if r[0xB1] >= 2 and r[0x6C1] == 28: break
    nes.pad = 0
    assert r[0xB3] == 1 and r[0x6C1] == 28, "ボス戦の値が想定と違う"
    save(nes, "air_boss_plain")
    # ボスの体力を 1 にしてバスターで倒す（素材づくりのための近道）
    nes.poke(0x6C1, 1)
    for i in range(3000):
        r = nes.ram
        if r[0xB1] >= 0x80: break
        nes.poke(0x6C0, 28)
        d = "right" if r[0x461] > r[0x460] else "left"
        nes.hold(*((d, "b") if i % 8 < 3 else (d,) if i % 60 < 4 else ())); nes.run(1)
    nes.pad = 0
    assert nes.ram[0xB1] >= 0x80, "ボスを倒せなかった"
    while nes.ram[0x29] != 0x0D: nes.run(1)      # 武器入手の画面（バンク 13）
    nes.run(600)
    r = nes.ram
    print("エアーマン撃破後  $9A=%02X  $9B=%02X" % (r[0x9A], r[0x9B]))
    assert r[0x9A] == 0x02 and r[0x9B] == 0x02, "撃破ビットが想定と違う"
    nes.run(2400 if TAG == "us" else 1500)                                 # メッセージが終わると PASS WORD / STAGE SELECT の画面になる
    save(nes, "pwmenu")
    st_pw = nes.save_state()

    def password(bosses, etanks):
        nes.load_state(st_pw); nes.run(1)
        nes.poke(0x9A, bosses); nes.poke(0xA7, etanks)
        nes.press("start", 5, 120)
        cells = [int(v) for v in nes.ram[0x420:0x439]]
        assert sum(cells) == 9, "パスワード表示を読めていない: %s" % cells
        return cells
    base = password(0, 0)
    assert base[:5] == [1, 0, 0, 0, 0]
    alive, dead = [], []
    for b in range(8):
        p = password(1 << b, 0)
        gone = [i for i in range(25) if base[i] and not p[i]]; new = [i for i in range(25) if p[i] and not base[i]]
        assert len(gone) == 1 and len(new) == 1, (b, gone, new)
        alive.append(gone[0]); dead.append(new[0])

    def model(bosses, etanks):
        c = [0] * 25; c[etanks] = 1
        for b in range(8):
            i = (dead if bosses >> b & 1 else alive)[b]
            c[5 + (i - 5 + etanks) % 20] = 1
        return c
    random.seed(2)
    tests = [(random.randrange(256), random.randrange(5)) for _ in range(40)] + [(0, e) for e in range(5)] + [(255, e) for e in range(5)]
    bad = [(b, e) for b, e in tests if model(b, e) != password(b, e)]
    print("パスワードの決まり：%d 通りを実機表示と照合，不一致 %d" % (len(tests), len(bad)))
    assert not bad, bad
    json.dump({"alive": alive, "dead": dead}, open(os.path.join(OUT, "password.json"), "w"))
    print("alive", alive, "dead", dead)
    nes.load_state(st_pw); nes.run(1); nes.press("start", 5, 120); nes.screenshot(os.path.join(CACHE, "password_screen.png"), 1)
    print("出力:", OUT)


if __name__ == "__main__":
    main()
