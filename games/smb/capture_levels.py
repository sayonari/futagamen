"""ゲーム自身に描かせて全コースの全体図を作る．
1-1 の開始直後の状態から，コースの番号を書き換えて読み込み直し，マリオを画面の上（当たり判定の外）に置いて右へ進ませ，
スクロールに合わせて画面をつなぐ．同じ地形を使うコース（5-3 は 1-3 と同じ，など）は1度だけ撮る．
くり返しのある城（4-4，7-4，8-4）は，くり返しの印 $745 を毎コマ消すと全体が撮れる．
土管やつるの先（コインの部屋，雲の上，ワープの部屋，海の中）も，画面の止め $723 を消して撮る．
出力: .cache/smb/levels/p<コース番号の16進>.png と levels.json（ROM 由来の絵なので git には入れない）"""
import glob, json, os, sys
import numpy as np
from PIL import Image
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools")]
from nesrun import Nes, ROOT
import leveldata

C = os.path.join(ROOT, ".cache", "smb"); OUT = os.path.join(C, "levels"); os.makedirs(OUT, exist_ok=True)
AREAS = [5, 5, 4, 5, 4, 4, 5, 4]
_rom = open(os.path.join(ROOT, "roms", "smb.nes"), "rb").read()[16:16 + 32768]
_i = _rom.find(bytes([0, 5, 0xA, 0xE, 0x13, 0x17, 0x1B, 0x20]))     # ワールドごとの開始位置の表．直後がエリア番号の表
WOFF, APTR = _rom[_i:_i + 8], _rom[_i + 8:_i + 8 + 36]
SUBS = [0x42, 0x2B, 0x34, 0x2F, 0x00, 0x02]        # コインの部屋，雲の上（昼・夜），4-2 のワープの部屋，5-2・6-2 の海，8-4 の海


def boot():
    nes = Nes(game="smb"); nes.total = 0; run = nes.run
    def count(n=1): nes.total += n; run(n)
    nes.run = count; nes.run(60); nes.press("start", 5, 10); nes.run(200)
    return nes


def capture(nes, S, ptr, w, a, free=False, each=None, maxpages=40, foes=False):
    """ptr のコースを端から端まで撮る．free＝画面の止めを消す（物がある最後のページで終える）．each(nes, スクロール) は毎コマの後に呼ぶ"""
    nes.load_state(S); nes.run(1)
    nes.poke(0x75F, w); nes.poke(0x760, a); nes.poke(0x75C, a)
    nes.poke(0x750, ptr); nes.poke(0x772, 0); nes.poke(0x770, 1)      # コースの読み込みからやり直す
    for _ in range(400):
        nes.run(1)
        r = nes.ram
        if r[0x772] == 3 and r[0x0E] == 8: break
    r = nes.ram
    info = {"ptr": ptr, "type": int(r[0x74E])}
    assert int(r[0xE7]) | int(r[0xE8]) << 8 == leveldata.addr(_rom, ptr)[1] + 2, "地形の表の場所が想定と違う"
    end = (leveldata.terrain(_rom, ptr)[2] + 1) * 256 if free else 1 << 30
    canvas = np.zeros((208, maxpages * 256 + 256, 3), np.uint8); maxx = 0; still = 0; last = -1; flag = None
    water = info["type"] == 0; lane = 0; LANES = [0x24, 0x58, 0x80, 0xA0, 0x40]
    for _ in range(200 if water else 0): nes.run(1)
    nes.hold("right", "b")
    for f in range(20000):
        for i in range(5):                       # 敵を消す（リフト類 $24〜$2C は残す）
            if not foes and not (0x24 <= nes.ram[0x16 + i] <= 0x2C): nes.poke(0x0F + i, 0)
        if water: nes.poke(0xB5, 1); nes.poke(0xCE, LANES[lane % 5]); nes.poke(0x9F, 0)   # 水中面は画面の外に出られないので上端を泳がせる
        else: nes.poke(0xB5, 0); nes.poke(0xCE, 0x80); nes.poke(0x9F, 0)     # 画面の上（当たり判定の外）へ
        nes.poke(0x7F8, 9); nes.poke(0x7F9, 9); nes.poke(0x7FA, 9)   # 時間を止める
        nes.poke(0x6D4, 0)                                              # はてなブロックとコインの色の点滅を，明るい色で止める
        nes.poke(0x745, 0)                                              # 城のくり返しを止める
        if free: nes.poke(0x723, 0)
        nes.run(1)
        r = nes.ram
        sx = int(r[0x71A]) * 256 + int(r[0x71C])
        if r[0x770] != 1 or r[0x772] != 3 or sx < last: break
        if each: each(nes, sx)
        if r[0x14] and r[0x1B] == 0x30: flag = int(r[0x73]) * 256 + int(r[0x8C])   # ゴールの旗
        if flag is not None and sx >= flag - 72:
            canvas[:, sx + 8:sx + 248] = nes.frame[32:240, 8:248]; maxx = sx + 248; info["flag"] = flag; break
        if sx == last:
            still += 1
            if water and still % 20 == 19: lane += 1          # つかえたら高さを変える
            if still > (400 if water else 90): break
        else: still = 0
        if sx + 256 > canvas.shape[1]: break
        x0 = 160 if (water and f > 0) else 8      # 水中面はマリオが写るので右側の帯だけ使う
        if last < 0: canvas[:, sx:sx + 8] = nes.frame[32:240, :8]
        if sx != last: canvas[:, sx + x0:sx + 248] = nes.frame[32:240, x0:248]; maxx = max(maxx, sx + 248)
        if water and last < 0:                                          # 始まりの場所に写ったマリオを水の色で消す
            mx, my = int(r[0x6D]) * 256 + int(r[0x86]), int(r[0xCE]) - 32; canvas[max(0, my):max(0, my + 34), max(0, mx - 1):mx + 18] = canvas[max(0, my), mx + 24]
        last = sx
        if sx + 256 >= end: break
    nes.pad = 0
    info["width"] = maxx
    return canvas[:, :maxx], info


if __name__ == "__main__":
    nes = boot(); S = nes.save_state(); infos, seen = [], {}
    for p in glob.glob(os.path.join(OUT, "*.png")): os.remove(p)
    for w in range(8):
        n = 0
        for a in range(AREAS[w]):
            ptr = APTR[WOFF[w] + a]
            if ptr == 0x29: continue             # 土管に入るだけの導入面
            if ptr not in seen:
                img, info = capture(nes, S, ptr, w, a, free=leveldata.types(ptr) == 2)
                assert info["width"] > 768, info
                info["file"] = "p%02x.png" % ptr; seen[ptr] = info
                Image.fromarray(img).save(os.path.join(OUT, info["file"])); print(info)
            n += 1; infos.append(dict(seen[ptr], w=w, a=a, level=n))      # 表示用のコース番号は，導入面を飛ばして 1〜4
    for ptr in SUBS:
        img, info = capture(nes, S, ptr, 1, 0, free=True); info["file"] = "p%02x.png" % ptr; info["sub"] = 1
        assert info["width"] > 200, info
        Image.fromarray(img).save(os.path.join(OUT, info["file"])); infos.append(info); print(info)
    assert len(infos) == 32 + len(SUBS) and len({i["file"] for i in infos}) == len(seen) + len(SUBS), "コースの数が合わない"
    json.dump(infos, open(os.path.join(OUT, "levels.json"), "w"), indent=1)
    print("コマ数", nes.total)
