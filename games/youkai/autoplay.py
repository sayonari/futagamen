"""解析用：体力を保ちながら（$03C3 を書き続ける）決まった動きを続け，一定コマごとに画面と RAM を残す．
  python3 games/youkai/autoplay.py 開始状態 保存名 段数 "動き" [番地=値 …]
  動き：  shoot＝右へ歩きながら B 連打／ walk＝右へ歩くだけ／ jump＝右へ歩きながらジャンプ連打／ stay＝その場で B 連打／ back＝左へ歩く／ jshoot＝右へ跳びながら撃つ／ idle＝何もしない
  → .cache/youkai/<保存名>.png（各段の画面），<保存名>.npy（各段の RAM），<保存名>.st"""
import sys
sys.path.insert(0, "tools"); sys.path.insert(0, "games/youkai")
from probe import *
def play(nes, mode, steps, per=60, god=True, pokes=()):
    R = []; fr = []
    for s in range(steps):
        for f in range(per):
            pad = []
            if mode in ("shoot", "walk", "jump"): pad.append("right")
            if mode in ("shoot", "stay") and (f // 3) % 2 == 0: pad.append("b")
            if mode == "jump" and (f // 12) % 2 == 0: pad.append("a")
            if mode == "back": pad.append("left")
            if mode == "jshoot":                    # 右へ：跳びながら撃つ
                pad.append("right")
                if (f // 14) % 2 == 0: pad.append("a")
                if (f // 3) % 2 == 0: pad.append("b")
            nes.hold(*pad)
            if god: nes.poke(0x3C3, 16)
            for a, v in pokes: nes.poke(a, v)
            nes.run(1)
        R.append(nes.ram); fr.append(nes.frame.copy())
    nes.pad = 0
    return np.array(R), fr
if __name__ == "__main__":
    nes = Nes(game="youkai"); load(nes, sys.argv[1])
    pk = [(int(a, 16), int(v, 0)) for a, v in (x.split("=") for x in sys.argv[5:])]
    R, fr = play(nes, sys.argv[4], int(sys.argv[3]), pokes=pk)
    cols = 6; rows = (len(fr) + cols - 1) // cols
    sh = np.zeros((rows * 240, cols * 256, 3), np.uint8)
    for i, f in enumerate(fr): sh[(i // cols) * 240:(i // cols) * 240 + 240, (i % cols) * 256:(i % cols) * 256 + 256] = f
    Image.fromarray(sh).save(C + "/" + sys.argv[2] + ".png"); np.save(C + "/" + sys.argv[2] + ".npy", R); save(nes, sys.argv[2])
