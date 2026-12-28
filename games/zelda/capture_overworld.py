"""ゲーム自身に描かせて地上の全体マップ（16×8 画面）を作る．
開始直後の状態で画面番号（$EB）を目的地のとなりに書き換え，画面の端から歩いて入ると，
ゲームが目的の画面をスクロールして描く．敵が出る前の最初のコマを撮る．
リンクが写るので，別の向きから入ってもう1枚撮り，リンクの所だけ差し替える．
出力: .cache/zelda/overworld.png（4096×1408．ROM 由来の絵なので git には入れない）"""
from zl import *

if __name__ == "__main__":
    nes = start_state(); S = nes.save_state()
    world = np.zeros((8 * 176, 16 * 256, 3), np.uint8)
    for R in range(128):
        got = []
        for side in "LRUD":
            f = goto_screen(nes, S, R, side)
            if f is not None: got.append((side, f[64:240]))
            if len(got) == 2: break
        assert len(got) == 2, "画面 %02X を2方向から撮れません" % R
        (sa, a), (sb, b) = got
        m = a.copy()                                   # 1枚目のリンクが写っている所だけ2枚目から取る
        box = {"L": (slice(64, 112), slice(0, 32)), "R": (slice(64, 112), slice(224, 256)),
               "U": (slice(144, 176), slice(104, 152)), "D": (slice(0, 32), slice(104, 152))}[sa]
        m[box] = b[box]
        if sa + sb != "LR": print("画面 %02X は %s と %s から" % (R, sa, sb), flush=True)
        r, c = divmod(R, 16)
        world[r * 176:(r + 1) * 176, c * 256:(c + 1) * 256] = m
        if R % 16 == 15: print("row", r, flush=True)
    Image.fromarray(world).save(os.path.join(C, "overworld.png"))
    Image.fromarray(world).resize((1024, 352), Image.BOX).save(os.path.join(C, "overworld_small.png"))
