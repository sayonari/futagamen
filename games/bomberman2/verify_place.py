"""全 48 面（エリア $3D＝0〜5，ステージ $3E＝0〜7）を始めて，下画面が使う値を拡張 RAM の盤面（答え）と突き合わせる．
  アイテムの位置＝($0517-1, $0508-1)，出口の位置の控え＝($04AC>>1)-3, $04AB-1(+16：$04AA の bit2)，ブロック＝属性表の写し（$0420〜$049F）がエリアごとの番号，幅＝$1E
結果は .cache/bomberman2/verify_place.txt にも書く．"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gl, wram
gl._nes = wram.NesW(game="bomberman2")
from gl import *
n = nes(); load("play"); st = n.save_state(); lines = []; ok_i = ok_e = ok_b = ok_w = tot = 0
BRICK = [3, 2, 3, 2, 3, 3]   # エリアごとの，ブロックに使われる背景パレットの番号


def attr(r, row, col):
    b = r[(0x460 if col >= 16 else 0x420) + (row // 2) * 8 + ((col & 15) // 2)]
    return (b >> (((row & 1) * 2 + (col & 1)) * 2)) & 3


for area in range(6):
    for stage in range(8):
        n.load_state(st); n.poke(0x3D, area); n.poke(0x3E, stage)
        for k in range(200):
            n.run(10)
            if n.ram[0x31] == 1 and n.ram[0x8E] == 1: break
        n.run(30); r = n.ram; w = n.wram
        wide = r[0x1E] == 1; cols = 29 if wide else 13; pal = BRICK[area]
        truew = 29 if any(w[0x314 + rr * 32 + 20] == 0 for rr in range(11)) else 13; ok_w += truew == cols
        item = [divmod(i - 0x314, 32) for i in range(0x314, 0x474) if w[i] == 0x21]
        ex = [divmod(i - 0x314, 32) for i in range(0x314, 0x474) if w[i] == 0x22]
        bricks = {divmod(i - 0x314, 32) for i in range(0x314, 0x474) if w[i] & 0xF0 == 0x20 and (i - 0x314) % 32 < cols}
        mine = {(rr, c) for rr in range(11) for c in range(cols) if attr(r, rr + 3, c + 1) == pal}
        gi = (int(r[0x517]) - 1, int(r[0x508]) - 1)
        ge = ((int(r[0x4AC]) >> 1) - 3, int(r[0x4AB]) - 1 + (16 if r[0x4AA] & 4 else 0))
        others = sorted(set(int(w[0x314 + rr * 32 + c]) for rr in range(11) for c in range(cols)) - {0, 0x20, 0x21, 0x22, 0x40})
        tot += 1; ok_i += item == [gi] or (not item and r[0x508] == 0); ok_e += ex == [ge]; ok_b += bricks == mine
        s = "%d-%d 幅%d(答え%d) T%d%d%d アイテム %s/%s 出口 %s/%s%s ブロック %d/%d%s 他の値 %s" % (
            area + 1, stage + 1, cols, truew, r[0x55B], r[0x55A], r[0x559], item, gi, ex, ge, "" if ex == [ge] else (" ×（控えのマスはブロック%s）" % ("" if ge in mine else "でない")),
            len(bricks), len(mine), "" if bricks == mine else " × 差 %s" % sorted(bricks ^ mine)[:6], [hex(v) for v in others])
        print(s, flush=True); lines.append(s)
        n.screenshot(os.path.join(C, "lv_%d_%d.png" % (area + 1, stage + 1)), 1)
s = "一致：アイテム %d/%d，出口の控え %d/%d，ブロック %d/%d，幅 %d/%d" % (ok_i, tot, ok_e, tot, ok_b, tot, ok_w, tot); print(s); lines.append(s)
open(os.path.join(C, "verify_place.txt"), "w").write("\n".join(lines) + "\n")
