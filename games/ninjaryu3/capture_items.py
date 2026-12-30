"""忍術の絵をゲーム画面から切り出す → .cache/ninjaryu3/items.png（16x16 を横に5つ：風車手裏剣・火炎の術・火竜の術・真空斬り・火炎車の術）
あわせて解析・撮影用の場面を作る：play.st（1-1A の開始直後），area00〜area47.st（各エリアの開始直後）．
忍術の絵は，アイテムを自機の位置に置いてゲーム本来の「取る処理」を走らせて出す．
ROM 由来の絵なので git には入れない．  python3 games/ninjaryu3/capture_items.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from nl import *
import gamelib

A_TIME, A_LIVES, A_NP, A_AREA = 0xD0, 0xC4, 0xCD, 0x5F


def boot():
    """電源投入 → スタートでオープニングを飛ばす → 1-1A で操作できる状態（時間が進んでいる）"""
    nes = nes_at()
    for i in range(16):
        nes.run(100)
        if i % 2 == 1: nes.press("start", 5, 10)
    a = int(nes.ram[A_TIME]); nes.run(150)
    if int(nes.ram[A_TIME]) == a: nes.press("start", 5, 30)      # ポーズになっていたら解く
    a = int(nes.ram[A_TIME]); nes.run(150); assert int(nes.ram[A_TIME]) != a, "プレイ中になっていない"
    return nes


def give(nes, t, X=3):
    """アイテム t をアイテムの枠 X に作り，自機の位置に置く（次のコマでゲームが「取った」処理をする）"""
    r = nes.ram
    nes.poke(0x3E2 + X, t); nes.poke(0x51A + X, r[0x516]); nes.poke(0x592 + X, r[0x58E]); nes.poke(0x4EA + X, 0x81)


def warp(nes, st, area, lives=5):
    """エリア番号（$5F）を書き換え，時間切れで1回やられて，そのエリアの最初から始める"""
    nes.load_state(st); nes.poke(A_AREA, area); nes.poke(A_LIVES, lives); nes.poke(A_TIME, 1); nes.poke(A_TIME - 1, 1); nes.run(800)
    assert nes.ram[A_AREA] == area, "エリア %d へ飛べない（$5F=%d $B4=%02X 残機 %d）" % (area, nes.ram[A_AREA], nes.ram[0xB4], nes.ram[A_LIVES])
    return nes.ram[0xB4] == 0x80


if __name__ == "__main__":
    nes = boot(); save(nes, "play"); st = nes.save_state()
    out = np.zeros((16, 16 * 5, 4), np.uint8)
    for t in range(5):
        nes.load_state(st); give(nes, t); nes.run(8)
        box = nes.frame[25:41, 104:120]
        out[:, t * 16:(t + 1) * 16, :3] = box; out[:, t * 16:(t + 1) * 16, 3] = (box.sum(-1) > 0) * 255
    Image.fromarray(out).save(os.path.join(C, "items.png"))
    Image.fromarray(out).resize((out.shape[1] * 4, 64), Image.NEAREST).save(os.path.join(C, "items_big.png"))
    if gamelib.game(GID).get("tag") == "us": print("ok"); sys.exit()      # 米国版はやられると場面が戻るので，各エリアへは飛べない（素材には要らない）
    for a in range(48):
        if not warp(nes, st, a): print("エリア %d：プレイ中の状態にならなかった（$B4=%02X）" % (a, nes.ram[0xB4]))
        save(nes, "area%02d" % a)
    print("ok")
