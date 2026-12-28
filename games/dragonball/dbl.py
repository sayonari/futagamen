"""ドラゴンボール 大魔王復活：解析用の操作部品（メニューを番号で選ぶ・会話を送る）"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *


def settle(nes, quiet=30, limit=600):
    """画面が落ち着くまで待つ（文字送りの ▼ の点滅は無視）"""
    def f():
        a = nes.frame[:, :256].copy(); a[150:168, 112:144] = 0; return a
    prev = f(); n = 0
    for _ in range(limit):
        nes.run(1); cur = f()
        n = n + 1 if (cur == prev).all() else 0
        prev = cur
        if n >= quiet: return True
    return False


def tap(nes, btn, fr=None):
    nes.hold(btn); nes.run(6); nes.pad = 0; nes.run(4)


def pick(nes, i, fr=None):
    """2 列メニューの i 番目（0=左上 1=右上 2=左下 3=右下 4=3段目左…）を選んで決定"""
    settle(nes)
    for _ in range(i // 2): tap(nes, "down")
    if i % 2: tap(nes, "right")
    nes.run(6)
    if fr is not None: fr.append(nes.frame.copy())
    tap(nes, "a"); settle(nes)
    if fr is not None: fr.append(nes.frame.copy())


def talk(nes, n, fr=None):
    for _ in range(n):
        settle(nes); tap(nes, "a"); settle(nes)
        if fr is not None: fr.append(nes.frame.copy())


def run(nes, script, fr=None):
    """"p0 t3 p1" の形：pN=メニューの N 番目，tN=A を N 回"""
    for s in script.split():
        if s[0] == "p": pick(nes, int(s[1:]), fr)
        elif s[0] == "t": talk(nes, int(s[1:]), fr)
        else: seq(nes, s, fr)


def is_menu(nes):
    a = nes.frame[132:144, 28:42].astype(int)
    return bool(((a[..., 2] > a[..., 0] + 40)).sum() >= 4)


def adv(nes, fr=None, limit=40):
    """メニュー（左上に ▶）が出るまで A で送る"""
    settle(nes)
    for _ in range(limit):
        if is_menu(nes): break
        if fr is not None: fr.append(nes.frame.copy())
        tap(nes, "a"); settle(nes)
    return is_menu(nes)


def go(nes, script, fr=None):
    """"0 1 / 2" の形：数字はメニューの番号（選んだあとメニューが出るまで自動で送る）"""
    for s in script.split():
        adv(nes, fr)
        settle(nes)
        i = int(s)
        for _ in range(i // 2): tap(nes, "down")
        if i % 2: tap(nes, "right")
        nes.run(6); tap(nes, "a"); settle(nes)
    adv(nes, fr)
    if fr is not None: fr.append(nes.frame.copy())


def strip(frames, path, cols=4, y0=120, y1=170):
    """会話の枠だけを切り出して並べる（読む画像を小さくする）"""
    h = y1 - y0; rows = (len(frames) + cols - 1) // cols
    a = np.zeros((rows * h, cols * 256, 3), np.uint8)
    for i, f in enumerate(frames):
        r, c = divmod(i, cols); a[r * h:(r + 1) * h, c * 256:(c + 1) * 256] = f[y0:y1, :256]
    Image.fromarray(a).resize((a.shape[1] * 3 // 2, a.shape[0] * 3 // 2), Image.NEAREST).save(os.path.join(C, path))


def is_board(nes):
    """すごろく盤（上半分が緑と水色）が出ているか"""
    a = nes.frame[0:120, 0:256].astype(int)
    g = ((a[..., 1] > 200) & (a[..., 0] < 140) & (a[..., 2] < 100)).mean()
    return g > 0.15


def pos(nes):
    r = nes.ram; return (int(r[0x90]) | int(r[0x92]) << 8, int(r[0x91]) | int(r[0x93]) << 8)


def walk(nes, n, prefer=("up", "left", "right", "down"), fr=None, stop=None, log=True):
    """盤ではカードを選んで進み，それ以外は A で送る．stop(nes) が真になったら止まる"""
    OPP = {"up": "down", "down": "up", "left": "right", "right": "left"}
    lastdir = None
    for it in range(n):
        settle(nes, quiet=30, limit=500)
        if stop and stop(nes): return it
        r = nes.ram
        if is_board(nes) and r[0x6A] == 0x13:
            if r[0x9A] == 0 or r[0x9A] >= 0x80:
                tap(nes, "a"); settle(nes, quiet=20, limit=200)
            p0 = pos(nes); moved = False; s0 = nes.ram[0x9A]
            order = [d for d in prefer if d != OPP.get(lastdir)] + ([OPP[lastdir]] if lastdir else [])
            for d in order:
                tap(nes, d); settle(nes, quiet=20, limit=300)
                if nes.ram[0x9A] != s0 or pos(nes) != p0 or not is_board(nes): lastdir = d; moved = True; break
            if log is True: print(it, "brd", p0, "->", pos(nes), lastdir if moved else "stuck", "steps=%02X" % nes.ram[0x9A])
            elif log is not False: log.append((p0, pos(nes), int(s0), int(nes.ram[0x9A])))
        else:
            tap(nes, "a")
            if fr is not None and it % 3 == 0: fr.append(nes.frame.copy())
    return n
