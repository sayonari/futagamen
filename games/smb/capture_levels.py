"""ゲーム自身に描かせて全コースの全体図を作る．
1-1 の開始直後の状態から，ワールド・エリア番号を書き換えてコースを読み込み直し，
マリオを画面の上（当たり判定の外）に置いて右へ進ませ，スクロールに合わせて画面をつなぐ．
出力: .cache/smb/levels/w<ワールド>a<エリア>.png と levels.json（ROM 由来の絵なので git には入れない）
土管の先（地下・ボーナス面）と，ループする城（4-4，7-4，8-4）の全体は撮れない．"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
from nesrun import Nes, ROOT

C = os.path.join(ROOT, ".cache", "smb"); OUT = os.path.join(C, "levels"); os.makedirs(OUT, exist_ok=True)
AREAS = [5, 5, 4, 5, 4, 4, 5, 4]
_rom = open(os.path.join(ROOT, "roms", "smb.nes"), "rb").read()[16:16 + 32768]
_i = _rom.find(bytes([0, 5, 0xA, 0xE, 0x13, 0x17, 0x1B, 0x20]))     # ワールドごとの開始位置の表．直後がエリア番号の表
WOFF, APTR = _rom[_i:_i + 8], _rom[_i + 8:_i + 8 + 36]


def boot():
    nes = Nes(game="smb"); nes.run(60); nes.press("start", 5, 10); nes.run(200)
    return nes


def capture(nes, S, w, a, maxpages=40):
    nes.load_state(S); nes.run(1)
    nes.poke(0x75F, w); nes.poke(0x760, a); nes.poke(0x75C, a)
    ptr = APTR[WOFF[w] + a]
    nes.poke(0x750, ptr); nes.poke(0x772, 0); nes.poke(0x770, 1)      # コースの読み込みからやり直す
    for _ in range(400):
        nes.run(1)
        r = nes.ram
        if r[0x772] == 3 and r[0x0E] == 8: break
    r = nes.ram
    info = {"w": w, "a": a, "ptr": ptr, "type": int(r[0x74E])}
    canvas = np.zeros((208, maxpages * 256 + 256, 3), np.uint8); maxx = 0; still = 0; last = -1; flag = None
    water = info["type"] == 0; lane = 0; LANES = [0x24, 0x58, 0x80, 0xA0, 0x40]
    for _ in range(200 if water else 0): nes.run(1)
    nes.hold("right", "b")
    for f in range(20000):
        for i in range(5):                       # 敵を消す（リフト類 $24〜$2C は残す）
            if not (0x24 <= nes.ram[0x16 + i] <= 0x2C): nes.poke(0x0F + i, 0)
        if water: nes.poke(0xB5, 1); nes.poke(0xCE, LANES[lane % 5]); nes.poke(0x9F, 0)   # 水中面は画面の外に出られないので上端を泳がせる
        else: nes.poke(0xB5, 0); nes.poke(0xCE, 0x80); nes.poke(0x9F, 0)     # 画面の上（当たり判定の外）へ
        nes.poke(0x7F8, 9); nes.poke(0x7F9, 9); nes.poke(0x7FA, 9)   # 時間を止める
        nes.run(1)
        r = nes.ram
        sx = int(r[0x71A]) * 256 + int(r[0x71C])
        if r[0x770] != 1 or r[0x772] != 3 or sx < last: break
        if r[0x14] and r[0x1B] == 0x30: flag = int(r[0x73]) * 256 + int(r[0x8C])   # ゴールの旗
        if flag is not None and sx >= flag - 72:
            canvas[:, sx + 8:sx + 248] = nes.frame[32:240, 8:248]; maxx = sx + 248; info["flag"] = flag; break
        if sx == last:
            still += 1
            if water and still % 20 == 19: lane += 1          # つかえたら高さを変える
            if still > (400 if water else 90): break
        else: still = 0
        last = sx
        if sx + 256 > canvas.shape[1]: break
        x0 = 160 if (water and f > 0) else 8      # 水中面はマリオが写るので右側の帯だけ使う
        canvas[:, sx + x0:sx + 248] = nes.frame[32:240, x0:248]; maxx = max(maxx, sx + 248)
    nes.pad = 0
    info["width"] = maxx
    return canvas[:, :maxx], info


if __name__ == "__main__":
    nes = boot(); S = nes.save_state(); infos = []
    for w in range(8):
        for a in range(AREAS[w]):
            img, info = capture(nes, S, w, a)
            if info["width"] < 3 * 256: print("skip", info); continue      # 土管に入るだけの導入面
            info["file"] = "w%da%d.png" % (w, a)
            Image.fromarray(img).save(os.path.join(OUT, info["file"]))
            infos.append(info); print(info)
    # 表示用のコース番号を振る（導入面を飛ばして 1〜4）
    for w in range(8):
        for n, i in enumerate([i for i in infos if i["w"] == w]): i["level"] = n + 1
    json.dump(infos, open(os.path.join(OUT, "levels.json"), "w"), indent=1)
