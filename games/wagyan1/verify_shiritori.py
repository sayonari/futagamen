"""しりとりの助っ人の考え方が，ゲームの判定と合っているかを実機（エミュレータ）で確かめる．
下画面と同じ決まり（読みの頭の文字 & $BF ＝ $D4 & $BF）で「つながるパネル」を選び，カーソルを動かして A を押す．
ゲームがそのパネルを受け取り（入力待ちの状態を抜ける），つなぐ文字 $D4 が予想した末尾の文字になるかを見る．
逆に「つながらない」と判定したパネルを選ぶと受け取られないことも見る．"""
import sys
from wg import *
import wgdata, gamelib

PLAYER = 16      # プレイヤーの番（入力待ち）の $72

def goto(nes, t):
    for _ in range(40):
        d = int(nes.ram[0xD6])
        if d == t: return True
        k = "down" if d // 6 < t // 6 else "up" if d // 6 > t // 6 else "right" if d % 6 < t % 6 else "left"
        nes.press(k, 3, 5)
    return False

def candidates(W, board, d4):
    out = []
    for i, v in enumerate(board):
        if v >= 0x80: continue
        for w in W[v]:
            if w["h"] == d4 & 0xBF: out.append((i, v, w)); break
    return out

if __name__ == "__main__":
    g = gamelib.game(GID); prg = gamelib.prg(open(g["rom_path"], "rb").read()); W = wgdata.words(prg)
    nes = Nes(game=GID); nes.run(5)
    verbose = "-v" in sys.argv; ok = ng = nrej = 0
    for lv in (0, 1, 2, 3, 4):
        load(nes, "mg4_%d" % lv); last = None; turns = 0
        for f in range(9000):
            r = nes.ram; st = int(r[0x72])
            if r[0x71] != 4: break
            if st == PLAYER:
                board = [int(x) for x in r[0x570:0x588]]; d4 = int(r[0xD4]); c = candidates(W, board, d4)
                if not c: print(lv, "つながるパネルなし", "%02X" % d4); break
                if turns == 0:      # つながらないパネルを1回わざと選ぶ → 受け取られず，つなぐ文字も変わらないはず
                    bad = next(k for k in range(24) if board[k] < 0x80 and k not in [x[0] for x in c])
                    st0 = nes.save_state(); nes.run(20); goto(nes, bad); nes.press("a", 4, 40); r2 = nes.ram
                    rej = int(r2[0xD4]) == d4 and r2[0x570 + bad] == board[bad]
                    print(lv, "つながらないパネル", bad, "→", "受け取られない（予想どおり）" if rej else "受け取られた（予想と違う）"); nrej += rej
                    nes.load_state(st0)
                i, v, w = c[0]; nes.run(20); goto(nes, i); nes.press("a", 4, 40)
                r = nes.ram; acc = r[0x72] != PLAYER and (int(r[0xD4]) & 0xBF) == w["l"]
                if verbose: print(lv, "つなぐ文字", wgdata.char(d4 & 0xBF), "→", w["t"], "受理" if acc else "不受理", "次の文字 %02X（予想 %02X）" % (int(r[0xD4]) & 0xBF, w["l"]))
                if acc: ok += 1
                else: ng += 1
                turns += 1
                if turns >= 8: break
            nes.run(1)
    print("つながると判定したパネル：受理", ok, "不受理", ng, "／つながらないと判定したパネル：受け取られない", nrej, "/ 5")
