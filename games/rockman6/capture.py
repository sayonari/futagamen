"""ロックマン6 の素材と場面を .cache/rockman6/ に作る（ビルドの前に1回実行する．2〜3分）．
    python3 games/rockman6/capture.py
作るもの（assets/ は ROM 由来なので git には入れない）
  assets/rock.png      選択肢12個（武器10＋ジェット＋パワー）のロックマン（24x24 を横に12個．ゲーム画面から切り出し）
  assets/faces.png     ボス8体の顔（32x32 を横に8個．ステージ番号 $51 の順．ステージ選択画面から切り出し）
  assets/font.png      数字と英大文字（ステージ選択画面のときの CHR-RAM から）
  sel.st / bliz.st / boss.st / got.st / pw.st  ステージ選択，ブリザードマン面の開始地点，ブリザードマン戦，撃破直後，パスワード画面の直前（e2e.py・shots.py が使う）
ついでに確かめること：ステージ番号 $51 の並び，$692（撃破で立つビット），$68B（入手），$642/$3ED（ボス戦），
パスワードの決まり（ROM の表から計算した点が，ゲームの表示＝点の物の位置に一致すること）．
`capture.py assets`（絵だけ），`capture.py password`（パスワードの照合だけ）でやり直せる．"""
import os, random, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm6lib import CACHE, GID, nes_at, save, ROOT, N_CHOICE, all_weapons, menu_switch, chr_ram, in_menu
import tables
sys.path.insert(0, os.path.join(ROOT, "tools"))
import gamelib

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
# ステージ番号 → 選択画面の(段,列)，そこへ動かす十字キー
FACE_AT = {0: (0, 0), 1: (0, 1), 3: (0, 2), 2: (1, 0), 5: (1, 2), 4: (2, 0), 6: (2, 1), 7: (2, 2)}
MOVES = {(0, 0): ("left", "up"), (0, 1): ("up",), (0, 2): ("right", "up"), (1, 0): ("left",), (1, 2): ("right",), (2, 0): ("left", "down"), (2, 1): ("down",), (2, 2): ("right", "down")}
FACE_XY = (32, 32)     # 選択画面の左上の顔の位置（列は 80，段は 64 ずつ）
BOSS_SCREEN = 0x17     # ブリザードマン面のボス前の通路の画面番号（再開位置 $684 に入れる）
PLAY_PCS = None


def pc(r): return int(r[0x413]) << 8 | int(r[0x42A])


def can_pause(r): return r[0x3A0] == 4 and pc(r) in PLAY_PCS and not r[0x23] & 0x80


def grab(nes):
    """いまの場面のロックマンを切り出す位置と，背景を抜く型（ロックマンを消した1コマとの差）"""
    st = nes.save_state()
    nes.poke(0x3A0, 0); nes.run(2); bg = nes.frame.copy()
    nes.load_state(st); nes.run(2); base = nes.frame.copy()
    ys, xs = np.where((base != bg).any(-1))
    assert len(ys) > 50, "ロックマンを画面から見つけられない"
    cx = (xs.min() + xs.max() + 1) // 2; y1 = ys.max() + 1
    box = (slice(y1 - 24, y1), slice(cx - 12, cx + 12))
    nes.load_state(st); nes.run(1)
    return st, box, (base != bg).any(-1)[box]


def rock_sheet(nes, prg):
    sheet = np.zeros((24, 24 * N_CHOICE, 4), np.uint8)
    st, box, mask = grab(nes)
    for k in range(10):                                        # 武器：色だけが違う
        nes.load_state(st); nes.run(1); p = tables.choice(prg, k)["pal"]
        for a, v in ((0x372, p[0]), (0x373, p[1]), (0x46, 1)): nes.poke(a, v)
        nes.run(3)
        sheet[:, k * 24:k * 24 + 24, :3] = nes.frame[box]; sheet[:, k * 24:k * 24 + 24, 3] = mask * 255
    for k in (10, 11):                                         # 合体：ゲームのポーズ画面で実際に合体させて撮る
        nes.load_state(st); nes.run(1); all_weapons(nes); menu_switch(nes, k); nes.run(30)
        assert nes.ram[0x9B] == k - 9 and chr_ram(nes, 0x1000, 0x1800) == tables.expect_chr(prg, k), "合体後の絵が ROM の表と違う"
        st2, box2, mask2 = grab(nes); nes.run(2)
        sheet[:, k * 24:k * 24 + 24, :3] = nes.frame[box2]; sheet[:, k * 24:k * 24 + 24, 3] = mask2 * 255
    nes.load_state(st); nes.run(1)
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))


def face_sheet(nes):
    f = nes.frame
    faces = np.zeros((32, 32 * 8, 3), np.uint8)
    for sid, (r, c) in FACE_AT.items():
        faces[:, sid * 32:sid * 32 + 32] = f[FACE_XY[1] + 64 * r:FACE_XY[1] + 32 + 64 * r, FACE_XY[0] + 80 * c:FACE_XY[0] + 32 + 80 * c]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))


def font(nes):
    """フォント（ステージ選択画面のときの CHR-RAM：タイル $20〜 が数字，$2B〜 が A〜Z．値 1 が字）"""
    t = gamelib.chr_tiles(None, chr_ram(nes, 0, 0x1000))
    gamelib.font_png([(x == 1) * 1 for x in list(t[0x20:0x2A]) + list(t[0x2B:0x45])], os.path.join(OUT, "font.png"))


def kill_boss(nes):
    """ボスの体力を 0 にしてバスターで倒す（素材づくりのための近道．体力がマイナスになると倒れる）"""
    for i in range(3000):
        r = nes.ram
        if r[0x3ED] >= 0x80 or r[0x3A8] == 0: break
        if r[0x3ED] > 0: nes.poke(0x3ED, 0)
        nes.poke(0x3E5, 0x1B)
        d = "right" if r[0x48E] > r[0x486] else "left"
        nes.hold(*((d, "b") if i % 8 < 3 else (d,) if i % 60 < 4 else ())); nes.run(1)
    nes.pad = 0
    assert nes.ram[0x3ED] >= 0x80, "ボスを倒せなかった"


def pw_screen(nes, st, flags, bal, f3):
    """パスワード画面の直前の場面から，$692〜$696 を入れ替えて画面を出し，点（物の枠）を読む → マス番号の集合"""
    nes.load_state(st); nes.run(1); nes.poke(0xF3, (nes.ram[0xF3] + f3) & 255)
    for i in range(400):
        for x in range(4): nes.poke(0x692 + x, flags[x])
        nes.poke(0x696, bal); nes.run(1)
    r = nes.ram; out = set()
    for s in range(1, 23):
        x, y = int(r[0x486 + s]), int(r[0x4CB + s])
        if r[0x3A0 + s] and (x - 0x3C) % 16 == 0 and (y - 0x33) % 16 == 0 and 0x3C <= x <= 0x8C and 0x33 <= y <= 0x83:
            out.add((y - 0x33) // 16 * 6 + (x - 0x3C) // 16)
    return out


def password(nes, st, prg):
    """ROM の表から計算した点（tables.pw_model）が，ゲームの表示と一致するかを照合する．
    ゲームは同じ状態でも2通りの形のどちらかを出す（コマ数 $F3 のビット1 で選ぶ）ので，どちらの形かは目印の点で見分ける"""
    random.seed(6)
    vals = [0, 1, 2, 3, 6, 7]                      # 1バイトに入りうる値（ビット0・1＝ボス2体，ビット2＝文字板．文字板は撃破ずみのときだけ）
    tests = [([random.choice(vals) for _ in range(4)], random.randrange(2), random.randrange(4)) for _ in range(36)]
    tests += [([0, 0, 0, 0], 0, 0), ([3, 3, 3, 3], 0, 1), ([7, 7, 7, 7], 1, 2), ([7, 7, 7, 7], 0, 3), ([1, 0, 0, 0], 1, 0)]
    bad = []; seen = set()
    for flags, bal, f3 in tests:
        got = pw_screen(nes, st, flags, bal, f3)
        m = [tables.pw_model(prg, flags, bal, rnd) for rnd in (0, 1)]
        if got not in m or len(got) != 5: bad.append((flags, bal, sorted(got)))
        else: seen.add(m.index(got))
    print("パスワードの決まり：%d 通りを実機表示と照合，不一致 %d（出てきた形：%s）" % (len(tests), len(bad), sorted(seen)))
    assert not bad, bad
    assert seen == {0, 1}, "2通りの形の両方が出ていない"


def main():
    global PLAY_PCS
    g = gamelib.game(GID); prg = gamelib.prg(gamelib.rom_bytes(g)); PLAY_PCS = set(tables.pause_pcs(prg))
    if sys.argv[1:] == ["assets"]:         # 絵とフォントだけ作り直す（sel.st と bliz.st が要る）
        nes = nes_at("sel"); face_sheet(nes); font(nes); rock_sheet(nes_at("bliz"), prg); return
    if sys.argv[1:] == ["password"]:
        nes = nes_at("pw"); password(nes, nes.save_state(), prg); return
    nes = nes_at(); nes.run(600)
    for _ in range(5): nes.press("start", 5, 120)
    nes.run(400); save(nes, "sel"); st_sel = nes.save_state()
    assert not can_pause(nes.ram), "ステージ選択画面なのに「動ける」と判定された"
    # --- 顔・フォントと，ステージ番号の並びの確認 ---
    face_sheet(nes); font(nes)
    for sid, rc in FACE_AT.items():
        nes.load_state(st_sel); nes.run(1)
        for b in MOVES[rc]: nes.press(b, 5, 20)
        nes.press("start", 5, 100)
        assert nes.ram[0x51] == sid, "ステージ番号が想定と違う: %s → %02X" % (rc, nes.ram[0x51])
    print("ステージ番号 $51 の並び：8ステージとも想定どおり")
    # --- ブリザードマン面に入る（何も持っていない本来の状態）---
    nes.load_state(st_sel); nes.run(1)
    for b in MOVES[FACE_AT[0]]: nes.press(b, 5, 20)
    nes.press("start", 5, 100)
    for i in range(2500):
        nes.run(1)
        if i > 300 and can_pause(nes.ram): break
    nes.run(60); r = nes.ram
    assert (r[0x51] == 0 and r[0x699] == 0 and r[0x9B] == 0 and r[0x3E5] == 0x1B and r[0xA9] == 2 and r[0x642] == 0 and can_pause(r)
            and all(r[a] == 0x80 for a in range(0x689, 0x692)) and not any(r[0x692:0x697])), "ステージ開始時の値が想定と違う"
    assert chr_ram(nes, 0x1000, 0x1800) == tables.expect_chr(prg, 0), "ステージ開始時のロックマンの絵が ROM の表と違う"
    save(nes, "bliz")
    rock_sheet(nes, prg)
    # --- ボス前から再開（落下でやられ，再開位置 $684 をボス前の通路の画面番号に固定）→ ボス部屋 ---
    for i in range(700):
        nes.poke(0x684, BOSS_SCREEN)
        if i < 40: nes.poke(0x4CB, 0xF4)
        nes.run(1)
    assert nes.ram[0xA9] == 1 and nes.ram[0x57] == BOSS_SCREEN and can_pause(nes.ram), "ボス前から再開できなかった"
    for i in range(1800):
        nes.hold("right", "a") if (i // 25) % 3 == 0 else nes.hold("right"); nes.run(1); r = nes.ram; nes.poke(0x3E5, 0x1B)
        if r[0x642] == 1 and r[0x3ED] == 0x1B and can_pause(r): break
    nes.pad = 0; nes.run(10); r = nes.ram
    assert r[0x642] == 1 and r[0x3ED] == 0x1B and r[0x3A8] and can_pause(r), "ボス戦の値が想定と違う"
    nes.poke(0xA9, 2); nes.poke(0x684, 0)
    save(nes, "boss")
    kill_boss(nes); save(nes, "got")
    for i in range(1600): nes.run(1)
    r = nes.ram
    print("ブリザードマン撃破後  $692=%02X  $68B（BA）=%02X" % (r[0x692], r[0x68B]))
    assert r[0x692] == 0x01 and r[0x68B] != 0x80, "撃破ビット・入手が想定と違う"
    assert not can_pause(r) or (r[0x642] and r[0x3ED] >= 0x80), "武器入手デモの見分けが想定と違う"
    save(nes, "pw"); st = nes.save_state()
    nes.run(300); nes.screenshot(os.path.join(CACHE, "password_screen.png"), 1)
    password(nes, st, prg)
    print("出力:", OUT)


if __name__ == "__main__":
    main()
