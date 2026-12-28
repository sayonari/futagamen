"""パスワードを入力して始める（解析用）． python3 games/battlekid1/pw.py <パスワード> <保存名>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gl import *
from PIL import Image
GRID = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.#!?"


def enter(n, word, shots=None):
    seq(n, "w:200 start:5 w:120 start:5 w:120 start:5 w:120 down:5 w:20 start:5 w:120")
    cx = cy = 0
    for ch in word:
        i = GRID.index(ch); ty, tx = divmod(i, 10)
        while cx != tx: n.press("right" if tx > cx else "left", 3, 6); cx += 1 if tx > cx else -1
        while cy != ty: n.press("down" if ty > cy else "up", 3, 6); cy += 1 if ty > cy else -1
        n.press("a", 3, 8)
    if shots is not None: shots.append(n.frame.copy())
    n.press("start", 5, 10)


if __name__ == "__main__":
    n = nes_at(); fr = []
    enter(n, sys.argv[1], fr)
    for i in range(9): n.run(60); fr.append(n.frame.copy())
    sheet(fr, "pw.png", cols=5); save(n, sys.argv[2])
