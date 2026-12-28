"""しりとりの助っ人の考え方が，ゲームの判定と合っているかをエミュレータで確かめる．
下画面と同じ決まり（絵の読みのどれかの頭の文字 ＝ つなぐ文字 $C0）で「つながるパネル」を選び，カーソルを動かして A を押す．
ゲームがそのパネルを受け取り（手数 $BC が1つ進み，つなぐ文字 $C0 が予想した末尾の文字になる）かを見る．
逆に「つながらない」と判定したパネルを選ぶと受け取られない（盤面も $C0 も変わらず，持ち時間が 5 減る）ことも見る．
先に capture_pal.py で場面（shiri_<面>.st）を作っておく．"""
import sys
from wg import *
import wgdata, gamelib

STATES = ("shiri_28", "shiri_00", "shiri_07", "shiri_0B", "shiri_0F", "shiri_14")


def my_turn(r): return r[0x60] == 8 and r[0x61] == 5 and r[0x94] == 1 and r[0x9F] == 1


def goto(nes, t, cols=6):
    for _ in range(60):
        d = int(nes.ram[0xA1])
        if d == t: return True
        k = "down" if d // cols < t // cols else "up" if d // cols > t // cols else "right" if d % cols < t % cols else "left"
        nes.press(k, 3, 6)
    return False


def candidates(W, board, letter):
    out = []
    for i, v in enumerate(board):
        if v >= 0x48: continue
        for w in W[v]:
            if w["h"] == letter: out.append((i, v, w)); break
    return out


def wait_turn(nes, maxf=3000, hook=None):
    for f in range(maxf):
        r = nes.ram
        if my_turn(r): return True
        if r[0x60] != 8: return False
        if f % 20 == 0: nes.press("a", 2, 0)        # 会話を送る
        else: nes.run(1)
        if hook: hook(f)
    return False


if __name__ == "__main__":
    g = gamelib.game(GID); prg = gamelib.prg(open(g["rom_path"], "rb").read()); W = wgdata.words(prg)
    nes = Nes2(game=GID); nes.run(5)
    verbose = "-v" in sys.argv; ok = ng = nrej = ntry = 0
    for name in STATES:
        load(nes, name); turns = 0
        while turns < 8 and wait_turn(nes):
            nes.run(20); r = nes.ram
            board = [int(x) for x in r[0x400:0x418]]; letter = int(r[0xC0]); c = candidates(W, board, letter)
            if not c: print(name, "つながるパネルなし", "%02X" % letter); break
            if turns == 0:      # つながらないパネルを1回わざと選ぶ → 受け取られないはず
                bad = next(k for k in range(24) if board[k] < 0x48 and k not in [x[0] for x in c])
                st0 = nes.save_state(); goto(nes, bad); nes.press("a", 4, 40); r2 = nes.ram
                rej = int(r2[0xC0]) == letter and r2[0x400 + bad] == board[bad] and r2[0x5A5] < r[0x5A5]
                print(name, "つながらないパネル", bad, wgdata.char(letter), "→", W[board[bad]][0]["t"], "受け取られない（予想どおり）" if rej else "受け取られた（予想と違う）"); nrej += rej; ntry += 1
                nes.load_state(st0); nes.run(1)
            safe = [x for x in c if x[2]["l"] != 0x2D] or c          # 「ん」で終わる読みは負けになるので避ける
            i, v, w = safe[0]; goto(nes, i); bc = int(nes.ram[0xBC]); nes.press("a", 4, 40)
            r = nes.ram; acc = int(r[0xC0]) == w["l"] and r[0xBC] == bc + 1 and r[0xA0] == i      # 手数 $BC が1つ進み，選んだ位置 $A0 がそのパネル
            if verbose or not acc: print(name, "つなぐ文字", wgdata.char(letter), "→", w["t"], "受理" if acc else "不受理", "次の文字 %02X（予想 %02X）" % (int(r[0xC0]), w["l"]))
            if acc: ok += 1
            else: ng += 1
            turns += 1
    print("つながると判定したパネル：受理", ok, "不受理", ng, "／つながらないと判定したパネル：受け取られない", nrej, "/", ntry)
