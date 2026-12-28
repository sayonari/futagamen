"""確認用の場面づくりと，パネルの色拾い．出力: .cache/<id>/pal.json と各場面（.st）
  start        … 最初の面で操作できる状態
  shiri_<面>   … ボス戦しりとりの開始（面番号 $0128 を書き換えて，別の面のボスの条件で始める）
  shinkei_<面> … ボス戦の神経衰弱，num_<面> … 数字さがし
  vs_shiri / vs_shinkei / vs_num … たいせんモード（2人対戦）の各ゲームの開始
ボス戦へは，最初の面を自動操作で右端まで進めて入る（約 2000 コマ）．面の終わり（$61＝5）からボス戦に切りかわるまでの間，
面番号 $0128 を書き換えておくと，その面のボスの種類と難しさ（バンク 27 の表 $C000＋面番号：下位 2 ビット＝種類，上位＝難しさ）で始まる．
パネルの色は PPU のパレットなので下画面から読めない．しりとりの盤面を表示させ，画面の色と絵柄（CHR）を突き合わせて拾う．"""
import json, sys
from wg import *
import wgdata, gamelib

SHIRI = (0x28, 0x00, 0x07, 0x0B, 0x0F, 0x14)      # しりとりのボスがいる面（難しさ 9,0,1,2,3,4）
SHINKEI = (0x35, 0x02, 0x06)                      # 神経衰弱（難しさ 9,0,1）
NUM = (0x04, 0x0A)                                # 数字さがし（難しさ 0,1）


def autoplay(nes, i):
    nes.hold(*(["right"] + (["a"] if i % 40 < 22 else []) + (["b"] if i % 16 < 3 else []))); nes.run(1)


def to_boss(nes, sid, wait=0):
    """最初の面を自動操作で進め，面番号を sid に書き換えてボス戦に入る．wait＝始める前に待つコマ数（乱数をずらして盤面を変える）"""
    for w in range(wait, wait + 40):
        load(nes, "start"); nes.run(w)
        for i in range(4000):
            autoplay(nes, i); r = nes.ram
            if r[0x61] == 5: nes.poke(0x128, sid)
            if r[0x60] != 4: break
        nes.pad = 0
        if nes.ram[0x60] in (8, 10, 12): return w
    raise RuntimeError("ボス戦に入れなかった")


def vs_start(nes, which):
    """タイトル → たいせん → ゲームを選ぶ（0＝神経衰弱，1＝しりとり，2＝数字さがし）→ 盤面が出るまで"""
    load(nes, "title")
    nes.press("down", 6, 30); nes.press("down", 6, 30); nes.press("start", 5, 150)
    for _ in range(which): nes.press("down", 6, 30)
    for _ in range(3): nes.press("a", 5, 120)
    nes.run(400)


if __name__ == "__main__":
    g = gamelib.game(GID); rom = open(g["rom_path"], "rb").read(); prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    nes = Nes2(game=GID); nes.run(500); save(nes, "title")
    nes.press("start", 5, 120); nes.press("start", 5, 120); nes.press("start", 5, 120)     # コースを選ぶ → 家の場面
    while nes.ram[0x60] != 4: nes.press("a", 5, 90)                                         # 会話を送る → 最初の面
    nes.run(120); save(nes, "start")
    pal = {}; n = bad = 0
    for k, sid in enumerate(SHIRI):
        w = to_boss(nes, sid, k * 3); save(nes, "shiri_%02X" % sid)
        for _ in range(900):
            nes.run(1)
            if nes.ram[0x61] == 5 and nes.ram[0x94] == 1: break
        r = nes.ram; print("しりとり 面 %02X（待ち %d）種類 %d 難しさ %d 盤面" % (sid, w, r[0x12C], r[0x12D]), " ".join("%02X" % x for x in r[0x400:0x418]))
        for i in range(24):
            v = int(r[0x400 + i])
            if v >= 0x48: continue
            pat, pp = wgdata.pattern(tiles, prg, v); x0 = 40 + 32 * (i % 6); y0 = 32 + 32 * (i // 6)
            reg = nes.frame[y0:y0 + 24, x0:x0 + 24]; n += 1; ok = True
            for p in range(4):
                for c in range(4):
                    px = reg[(pat == c) & (pp == p)]
                    if len(px) == 0: continue
                    if (px != px[0]).any(): ok = False; continue
                    pal.setdefault(str(p), {})[str(c)] = [int(x) for x in px[0]]
            if not ok: bad += 1; print("  色が合わない", i, "%02X" % v)
    for sid in SHINKEI: to_boss(nes, sid); save(nes, "shinkei_%02X" % sid)
    for sid in NUM: to_boss(nes, sid); save(nes, "num_%02X" % sid)
    for k, name in enumerate(("vs_shinkei", "vs_shiri", "vs_num")): vs_start(nes, k); save(nes, name); nes.screenshot(os.path.join(C, name + ".png"), 1)
    print("絵柄と画面が一致したパネル", n - bad, "/", n); print(pal)
    json.dump(pal, open(os.path.join(C, "pal.json"), "w"))
