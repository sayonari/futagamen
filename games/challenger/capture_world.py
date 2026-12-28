"""ゲーム自身に描かせてシーン2（地上）の全体マップを作る．
1. シーン1 の開始直後の状態から，スタックに積まれた戻り先を書き換えてシーン2 の開始処理（PRG $B188）へ飛ばす（ROM もボタン入力も使わない）
2. シーン2 で「やられた後の再開位置」（$A1〜$A4）に目的の座標を書き，同じ方法で再開処理（$B1B9）へ飛ばすと，ゲームがその場所の画面を描く
3. スプライト（自機・敵・上の数字）は，毎コマ スプライト表（$0300〜$03FF）の Y を画面外にして消す
出力: .cache/challenger/world.png（ROM 由来の絵なので git には入れない），world.json（大きさ）"""
import json
from cl import *

CAMX, CAMY = 0x7A, 0x78      # 画面の左上＝自機の位置 −(CAMX, CAMY)（実測）


def enter_scene2(nes):
    """シーン1 の操作中の状態から，シーン2 の開始処理へ飛ばす"""
    for _ in range(60):
        r = nes.ram
        if r[0x1FF] in (0xA6, 0xA7) and r[0x15] == 0: break      # 主ループの中の JSR の戻り先が積まれているコマ
        nes.run(1)
    else: raise RuntimeError("シーン1 の主ループが見つかりません")
    nes.poke(0x1FE, 0x87); nes.poke(0x1FF, 0xB1)                 # RTS で $B188 へ
    nes.run(400)
    assert nes.ram[0xB4] == 0x10, "シーン2 に入れません"


def live(r):
    """シーン2 の主ループ（$B214〜$B263）の中の JSR の戻り先が積まれているコマか"""
    return r[0x15] == 0 and r[0x1FF] == 0xB2 and 0x1A <= r[0x1FE] <= 0x65


def scene2_state():
    p = os.path.join(C, "scene2.pkl")
    nes = start_state()
    if os.path.exists(p): nes.load_state(pickle.load(open(p, "rb"))); nes.run(1)
    else: enter_scene2(nes)
    for _ in range(60):
        if live(nes.ram): break
        nes.run(1)
    assert live(nes.ram)
    pickle.dump(nes.save_state(), open(p, "wb"))
    return nes


def goto(nes, S, x, y, hide=True, maxf=600):
    """シーン2 の主ループの状態 S から，自機を (x, y) に置いて画面を描き直させる"""
    nes.load_state(S)
    for a, v in ((0xA1, x & 255), (0xA2, (x >> 8) & 255), (0xA3, y & 255), (0xA4, (y >> 8) & 255)): nes.poke(a, v)
    nes.poke(0x1FE, 0xB8); nes.poke(0x1FF, 0xB1)                 # RTS で $B1B9（再開処理）へ
    n = 0
    for f in range(maxf):
        if hide:
            for a in range(0x300, 0x400, 4): nes.poke(a, 0xF8)
        nes.poke(0x85, 99)
        nes.run(1); r = nes.ram
        if f > 20 and r[0x1FF] == 0xB2:
            n += 1
            if n >= 6: return
        else: n = 0
    raise RuntimeError("描き直しが終わりません")


def strip(nes, S, y, n):
    row = np.zeros((240, n * 256, 3), np.uint8)
    for i in range(n):
        goto(nes, S, i * 256 + CAMX, y + CAMY); row[:, i * 256:(i + 1) * 256] = nes.frame
    return row


if __name__ == "__main__":
    nes = scene2_state(); S = nes.save_state()
    W, H = 2560, 2640            # 横は 2560 で一周する．縦は下で切りそろえる
    if "probe" in sys.argv:
        row = strip(nes, S, 960, 13).astype(int)
        for d in range(2300, 2800, 8): print(d, int(np.abs(row[:, :512] - row[:, d:d + 512]).mean()))
        col = np.concatenate([nes.frame for j in range(14) if not goto(nes, S, 1024 + CAMX, j * 240 + CAMY)], 0).astype(int)
        for d in range(2200, 3120, 8): print("y", d, int(np.abs(col[:240] - col[d:d + 240]).mean()))
        sys.exit()
    world = np.zeros((H, W, 3), np.uint8)
    for j in range(H // 240):
        world[j * 240:(j + 1) * 240] = strip(nes, S, j * 240, W // 256)
        print("row", j, flush=True)
    Image.fromarray(world).save(os.path.join(C, "world.png"))
    json.dump({"w": W, "h": H, "camx": CAMX, "camy": CAMY}, open(os.path.join(C, "world.json"), "w"))
