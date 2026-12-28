"""18 ホールぶんの全体図（画面の右半分）と，ティー・ピンの位置などを撮る．
  python3 games/golf/capture_holes.py   →  .cache/golf/holes.png（128x240 を 18 枚横に），holes.json，holes_info.png（確認用）
やり方：1 番ホールのグリーン上（カップのそば）の状態 h1e.st で，ホール番号 $2B を書き換えてからカップインさせると次のホールへ進む．
h1e.st は make_states() が作る（タイトル → START → 球の座標を書き換えてグリーンへ）．"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def put(n, x, y):
    for a, v in ((0x38, x), (0x3B, y), (0x3E, x), (0x40, y), (0x6D, x), (0x6E, y), (0x78, y), (0x79, x)): n.poke(a, v)


def make_states(g):
    n = g.n
    g.seq("w:200 start:5 w:120 start:5 w:300"); g.save("h1")
    put(n, 193, 51); n.run(20)
    g.seq("a:3 w:6 a:3 w:5 a:3 w:700"); g.save("h1e")


def main():
    g = G(); n = g.n
    if not (g.has("h1") and g.has("h1e")): make_states(g)
    info = []; maps = []; panels = []
    for k in range(18):
        if k == 0: g.load("h1"); n.run(30)
        else:
            g.load("h1e"); n.poke(0x2B, k - 1)
            for _ in range(8):
                g.seq("a:3 w:1 a:3 w:1 a:3 w:260")
                if n.ram[0x17] != 14: break
            n.run(150)
        r = n.ram; f = n.frame
        d = dict(hole=k + 1, idx=int(r[0x2B]), b84=int(r[0x84]), par=int(r[0x83]), par70=int(r[0x70]), tee=[int(r[0x38]), int(r[0x3B])], pin=[int(r[0x66]), int(r[0x65])],
                 wind=int(r[0x1C]) * 10 + int(r[0x1B]), oam=[int(x) for x in r[0x210:0x214]], b67=[int(r[0x67]), int(r[0x68])], total=int(r[0x0F]), partotal=int(r[0x14]))
        print(d); info.append(d)
        maps.append(f[:240, 128:256].copy()); panels.append(f[16:56, 8:128].copy())
    Image.fromarray(np.concatenate(maps, 1)).save(os.path.join(CACHE, "holes.png"))
    json.dump(info, open(os.path.join(CACHE, "holes.json"), "w"))
    p = np.concatenate([np.concatenate(panels[i:i + 6], 1) for i in (0, 6, 12)], 0)
    Image.fromarray(p).resize((p.shape[1] * 2, p.shape[0] * 2), Image.NEAREST).save(os.path.join(CACHE, "holes_info.png"))
    m = np.concatenate([np.concatenate(maps[i:i + 9], 1) for i in (0, 9)], 0)
    Image.fromarray(m).save(os.path.join(CACHE, "holes_all.png"))


if __name__ == "__main__": main()
