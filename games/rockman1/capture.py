"""ロックマン（1作目）の素材と場面を .cache/rockman1/ に作る（ビルドの前に1回実行する．1分ほど）．
    python3 games/rockman1/capture.py
作るもの（どれも ROM 由来なので git には入れない）
  assets/rock.png   武器8種の色のロックマン（24x24 を横に8個．ゲーム画面から切り出し）
  assets/faces.png  ボス6体の顔（32x32 を横に6個．ステージ番号 $31 の順．ステージ選択画面から切り出し）
  sel.st / cut.st / cut_gate.st / cut_boss.st / guts.st   ステージ選択，カットマン面の開始，ボス前の通路，ボス戦の開始，ガッツマン面の開始
  stage0〜5.png  各ステージの開始地点の画面（ステージ番号の確認用）
ついでに確かめること：6ステージの番号 $31，G の絵の表，開始時の値，$AB（再開位置），$3E/$AC/$6C1（ボス戦），撃破後の $5D と得点 $72〜$78．"""
import os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rm1lib import CACHE, nes_at, save, prg, to_boss, chr_ram, G_BANK, G_PAGE

OUT = os.path.join(CACHE, "assets")
os.makedirs(OUT, exist_ok=True)
PAL_TABLE = 0x1D485      # 武器ごとの色（2バイト×8）
FACE_AT = {0: (80, 32), 5: (144, 32), 4: (48, 96), 1: (176, 96), 3: (80, 160), 2: (144, 160)}   # ステージ番号 → 選択画面での顔の左上


def main():
    P = prg(); pal = [P[PAL_TABLE + 2 * w:PAL_TABLE + 2 * w + 2] for w in range(8)]
    assert pal[0] == bytes([0x2C, 0x11]), "武器の色の表が想定の場所にない"
    nes = nes_at()
    nes.run(200); nes.press("start", 5, 60); nes.run(600)          # タイトル → ステージ選択
    assert nes.ram[0x42] == 6 and nes.ram[0xA6] == 2, "ステージ選択まで進めなかった"
    save(nes, "sel")
    f = nes.frame
    faces = np.zeros((32, 32 * 6, 3), np.uint8)
    for sid, (x, y) in FACE_AT.items(): faces[:, sid * 32:sid * 32 + 32] = f[y:y + 32, x:x + 32]
    Image.fromarray(faces).save(os.path.join(OUT, "faces.png"))

    # --- 6ステージに順に入る：ステージ番号 $31，G（スーパーアーム）の絵がステージ別の表どおりか，色を送る合図 $37 が立つ頻度 ---
    import pickle
    from rm1lib import all_weapons, menu_switch
    st_sel = nes.save_state(); names = {0: "カット", 5: "ガッツ", 1: "アイス", 2: "ボンバー", 3: "ファイヤー", 4: "エレキ"}; order = []
    for k in range(6):                                              # カーソルは右を押すたびに時計回りに動く
        nes.load_state(st_sel); nes.run(1)
        for i in range(k): nes.press("right", 4, 12)
        nes.press("start", 5, 60)
        for i in range(1500):
            nes.run(1); r = nes.ram
            if r[0x42] == 5 and r[0x2F] == 0x20 and r[0x1F] == 0: break
        nes.run(40); sid = int(nes.ram[0x31]); order.append(sid)
        if sid == 5: pickle.dump(nes.save_state(), open(os.path.join(CACHE, "guts.st"), "wb"))
        nes.screenshot(os.path.join(CACHE, "stage%d.png" % sid), 1)
        busy = 0
        for i in range(300): nes.run(1); busy += nes.ram[0x37] != 0
        all_weapons(nes); menu_switch(nes, 6)
        bank, page = P[G_BANK + sid], P[G_PAGE + sid]
        same = chr_ram(nes, 0xE00, 0xF00) == P[bank * 0x4000 + (page << 8) - 0x8000:][:256]
        print("右 %d 回 → ステージ %d（%sマン）  G の絵が表（バンク %d の $%02X00）と同じ=%s  開始地点で $37 が 0 でなかったコマ %d/300" % (k, sid, names[sid], bank, page, same, busy))
        assert same
    assert order == [0, 5, 1, 2, 3, 4], "ステージ番号の並びが想定と違う"
    nes.load_state(st_sel); nes.run(1)

    # --- カットマン面に入る（カーソルは最初からカットマン）---
    nes.press("start", 5, 60)
    for i in range(1500):
        nes.run(1); r = nes.ram
        if r[0x42] == 5 and r[0x2F] == 0x20 and r[0x1F] == 0: break
    nes.run(60); r = nes.ram
    assert r[0x31] == 0 and r[0x5D] == 0 and r[0x5F] == 0 and r[0x6A] == 28 and r[0xA6] == 2, "ステージ開始時の値が想定と違う"
    assert bytes(r[0x3E0:0x3E3]) == bytes([0x0F, 0x2C, 0x11]), "ロックマンの色の控えが想定と違う"
    save(nes, "cut")

    # --- ロックマンの絵（色を変えながら切り出す．色は控え $3E1/$3E2 に書き，$3D0 からの32色を画面へ送らせる）---
    x = int(r[0x480]) - int(r[0x1A]); y = int(r[0x600])
    # 透明にする場所は背景の色では決められない（壁と空にまたがり，空の色がロックマンの色と同じ）ので，
    # スプライトの並び（$200〜）と CHR-RAM の絵から，ロックマンのスプライト（絵の番号 $80 未満）の点がある場所を求める
    def rock_mask():
        chr_ = chr_ram(nes); q = nes.ram; mask = np.zeros((240, 256), bool)
        for i in range(0, 256, 4):
            sy, tile, attr, sx = (int(v) for v in q[0x200 + i:0x204 + i])
            if sy >= 0xEF or tile >= 0x80: continue
            t = np.frombuffer(chr_[tile * 16:tile * 16 + 16], np.uint8)
            px = (np.unpackbits(t[:8, None], axis=1) | np.unpackbits(t[8:, None], axis=1)).astype(bool)
            if attr & 0x40: px = px[:, ::-1]
            if attr & 0x80: px = px[::-1]
            h = min(8, 240 - sy - 1); wd = min(8, 256 - sx)
            mask[sy + 1:sy + 1 + h, sx:sx + wd] |= px[:h, :wd]
        return mask[y - 12:y + 12, x - 12:x + 12]
    sheet = np.zeros((24, 24 * 8, 4), np.uint8)
    for w in range(8):
        for a, v in ((0x3E1, pal[w][0]), (0x3E2, pal[w][1]), (0x3A, 0xD0), (0x3B, 0x03), (0x34, 0x20), (0x37, 1)): nes.poke(a, v)
        for k in range(40):                                  # まばたきしていないコマを選ぶ（点の数が最初と同じ）
            nes.run(3); m = rock_mask()
            if w == 0 and k == 0: n0 = int(m.sum())
            if int(m.sum()) == n0: break
        assert 150 < m.sum() < 500, "ロックマンのスプライトを拾えていない"
        c = nes.frame[y - 12:y + 12, x - 12:x + 12]
        sheet[:, w * 24:w * 24 + 24, :3] = c * m[:, :, None]; sheet[:, w * 24:w * 24 + 24, 3] = m * 255
    Image.fromarray(sheet).save(os.path.join(OUT, "rock.png"))

    # --- ボス前の通路とボス戦 ---
    nes = nes_at("cut"); nes.run(30)
    a, b = to_boss(nes)
    import pickle
    pickle.dump(a, open(os.path.join(CACHE, "cut_gate.st"), "wb")); pickle.dump(b, open(os.path.join(CACHE, "cut_boss.st"), "wb"))
    r = nes.ram
    print("ボス戦：$3E=%02X $AC=%d $6C1=%d" % (r[0x3E], r[0xAC], r[0x6C1]))
    assert r[0xAC] == 0
    # ボスの体力を 3 にしてバスター1発（ダメージ表では 3）で倒し，玉を取ってクリアまで
    nes.poke(0x6C1, 3)
    for t in range(1200):
        r = nes.ram
        if r[0x3E] == 0: break
        nes.poke(0x6A, 28)
        d = "right" if r[0x481] > r[0x480] else "left"
        nes.hold(*((d, "b") if t % 8 < 3 else (d,) if t % 60 < 4 else ())); nes.run(1)
    assert nes.ram[0x3E] == 0 and nes.ram[0x6C1] == 0, "ボスを倒せなかった"
    for t in range(1100):
        nes.hold("right") if t < 300 else None
        if t == 300: nes.pad = 0
        nes.poke(0x6A, 28); nes.run(1)
    r = nes.ram; score = int("".join(str(int(v)) for v in r[0x72:0x79][::-1]))
    print("カットマン撃破後  $5D=%02X  得点 $72〜$78=%d" % (r[0x5D], score))
    assert r[0x5D] == 0x20 and score >= 60000, "撃破後の値が想定と違う"
    nes.screenshot(os.path.join(CACHE, "clear_screen.png"), 1)

    # --- ワイリーステージ1：6体撃破ずみにするとステージ選択で右 6 回の位置に出る．ボス前から再開してボス部屋に入り，ボス番号 $AC を読む ---
    nes = nes_at("sel"); nes.poke(0x5D, 0x7E); nes.run(30)
    for i in range(6): nes.press("right", 4, 12)
    nes.press("start", 5, 60)
    for i in range(2500):
        nes.run(1); r = nes.ram
        if r[0x42] == 5 and r[0x2F] == 0x20 and r[0x1F] == 0: break
    nes.run(40); sid = int(nes.ram[0x31])
    for t in range(700):
        if t < 10: nes.poke(0x600, 0xF0)
        nes.poke(0xAB, 0x18); nes.run(1)
    for t in range(600):
        nes.hold("right") if t % 60 < 30 else nes.hold("right", "a")
        nes.poke(0x6A, 28); nes.run(1)
        if nes.ram[0x3E]: break
    nes.pad = 0; r = nes.ram
    print("ワイリーステージ1：ステージ番号 $31=%d，ボス部屋に入ったとき $3E=%d $AC=%d" % (sid, r[0x3E], r[0xAC]))
    assert sid == 6 and r[0x3E] >= 1 and r[0xAC] == 6, "ワイリーステージ1の値が想定と違う"
    print("出力:", OUT)


if __name__ == "__main__":
    main()
