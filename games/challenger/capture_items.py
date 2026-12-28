"""キーワード 3 種（鍵・王冠・指輪）の絵を，ゲームに洞窟を描かせて切り出す．
シーン2 の状態から，洞窟 0 の中身（$0270）を 0・1・2 に書き換え，スタックの戻り先を書き換えて洞窟へ入る処理（$BC76）へ飛ばす．
3 枚の画面で絵が違う所がキーワードの絵．
出力: .cache/challenger/keys.png（16×16 を 3 つ横に並べたもの．順に 鍵・王冠・指輪）"""
from capture_world import *

if __name__ == "__main__":
    nes = scene2_state(); S = nes.save_state(); fr = []
    for k in range(3):
        nes.load_state(S); nes.poke(0xAC, 0); nes.poke(0xAD, 0); nes.poke(0x270, k)
        nes.poke(0x1FE, 0x75); nes.poke(0x1FF, 0xBC)
        for f in range(500):
            nes.run(1)
        assert nes.ram[0xB4] >= 0x20, "洞窟に入れません"
        fr.append(nes.frame.astype(int))
    d = (np.abs(fr[0] - fr[1]).sum(2) > 0) | (np.abs(fr[1] - fr[2]).sum(2) > 0)
    d[:48] = False                                   # 上の数字（時間）は除く
    ys, xs = np.nonzero(d); x0, y0 = xs.min(), ys.min(); w, h = xs.max() - x0 + 1, ys.max() - y0 + 1
    print("絵の場所", x0, y0, w, h); assert w <= 16 and h <= 16
    sheet = np.zeros((16, 48, 4), np.uint8)
    for k in range(3):
        cell = fr[k][y0:y0 + h, x0:x0 + w].astype(np.uint8)
        oy, ox = (16 - h) // 2, k * 16 + (16 - w) // 2
        sheet[oy:oy + h, ox:ox + w, :3] = cell; sheet[oy:oy + h, ox:ox + w, 3] = (cell.sum(2) > 0) * 255
    Image.fromarray(sheet).save(os.path.join(C, "keys.png"))
    Image.fromarray(sheet).convert("RGB").resize((48 * 6, 96), Image.NEAREST).save(os.path.join(C, "keys_x6.png"))
