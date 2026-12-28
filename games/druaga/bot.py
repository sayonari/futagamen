"""確認用の自動操作：RAM の迷路（$0100〜）を読んで，鍵→扉などへ歩かせる．
  壁の向き：柱ごとに 1=上 2=右 4=下 8=左 へ壁が伸びる．柱 (r,c) の番地は $0100 + r*16 + c．
  マス (row 0..6, col 0..15) の右下の柱が (row+1, col)．自機のマスは $63 = (row+1)*16 + (col+1)．"""
from collections import deque
from probe import *

ROWS, COLS = 7, 16

def walls(ram):
    """(right[r][c], down[r][c])：マスの右／下に壁があるか"""
    m = ram[0x100:0x180]
    P = lambda r, c: int(m[r * 16 + c]) if 0 <= r <= 7 and 0 <= c <= 15 else 0
    right = [[False] * COLS for _ in range(ROWS)]; down = [[False] * COLS for _ in range(ROWS)]
    for r in range(ROWS):
        for c in range(COLS):
            # 右の辺：柱 (r, c) と (r+1, c) の間．c=15 の右は外壁
            right[r][c] = c == COLS - 1 or bool(P(r, c) & 4) or bool(P(r + 1, c) & 1)
            # 下の辺：柱 (r+1, c-1) と (r+1, c) の間（c=0 の左は外壁）
            down[r][c] = r == ROWS - 1 or bool(P(r + 1, c - 1) & 2) or bool(P(r + 1, c) & 8)
    return right, down

def cell(ram):
    v = int(ram[0x63]); return (v >> 4) - 1, (v & 15) - 1

def pos(ram):
    """自機の位置（迷路内の画素．左端のマスが x=9，上端のマスが y=0x20．1マス 24）"""
    return (int(ram[0x61]) * 256 + int(ram[0x62]) - 0x21) & 0xFFFF, int(ram[0x59])

def at(ram, dst):
    x, y = pos(ram); return x == 9 + 24 * dst[1] and y == 0x20 + 24 * dst[0]

def obj_cell(ram, base):
    x = int(ram[base]) * 256 + int(ram[base + 1]); y = int(ram[base + 2])
    return (y - 0x20) // 24, (x - 33) // 24   # 物体の表の X は，自機の座標より 24 大きい

def path(ram, src, dst):
    right, down = walls(ram)
    prev = {src: None}; q = deque([src])
    while q:
        r, c = q.popleft()
        if (r, c) == dst: break
        for d, (dr, dc) in (("up", (-1, 0)), ("down", (1, 0)), ("left", (0, -1)), ("right", (0, 1))):
            nr, nc = r + dr, c + dc
            if not (0 <= nr < ROWS and 0 <= nc < COLS) or (nr, nc) in prev: continue
            if d == "right" and right[r][c]: continue
            if d == "left" and right[r][nc]: continue
            if d == "down" and down[r][c]: continue
            if d == "up" and down[nr][c]: continue
            prev[(nr, nc)] = ((r, c), d); q.append((nr, nc))
    if dst not in prev: return None
    out = []; cur = dst
    while prev[cur]: out.append(prev[cur][1]); cur = prev[cur][0]
    return out[::-1]

def walk(nes, dst, sword=True, limit=6000, frames=None):
    """dst のマスまで歩く．着いたら True"""
    n = 0; last = None
    while n < limit:
        ram = nes.ram; cur = cell_px(ram)
        if at(ram, dst):
            nes.pad = 0; return True
        p = path(ram, cur, dst)
        if p is None: return False
        if p: last = p[0]
        btn = [last] + (["a"] if sword else [])
        nes.hold(*btn); nes.run(2); n += 2
        if frames is not None and n % 40 == 0: frames.append(nes.frame.copy())
    nes.pad = 0; return False

def draw_maze(ram, scale=8):
    """確認用：迷路を画像にする"""
    right, down = walls(ram); s = scale
    a = np.zeros((ROWS * s + 1, COLS * s + 1, 3), np.uint8)
    a[0, :] = a[-1, :] = a[:, 0] = a[:, -1] = 255
    for r in range(ROWS):
        for c in range(COLS):
            if right[r][c]: a[r * s:(r + 1) * s + 1, (c + 1) * s] = 255
            if down[r][c]: a[(r + 1) * s, c * s:(c + 1) * s + 1] = 255
    return a

def slots(ram):
    """物体の表（8バイト×24）：[(番号, マス, 種類)]"""
    out = []
    for i in range(24):
        b = 0x600 + i * 8
        out.append((i, obj_cell(ram, b), int(ram[b + 5])))
    return out

def hunt(nes, kinds, want_flag=0xE5, limit=9000, frames=None):
    """種類が kinds の敵のうち一番近いものへ剣を出したまま歩く．want_flag が 0 以外になったら止まる．
    同じマスまで来たら相手のいる向きを向く（横から触られるとやられるため）"""
    n = 0; last = "left"
    while n < limit:
        ram = nes.ram
        if ram[want_flag]: nes.pad = 0; return True
        if not ram[0xBB]: nes.run(2); n += 2; continue
        cur = cell_px(ram); px, py = pos(ram); best = None
        for i, c, k in slots(ram)[2:]:
            if k in kinds and 0 <= c[0] < ROWS and 0 <= c[1] < COLS:
                p = path(ram, cur, c)
                if p is not None and (best is None or len(p) < len(best[0])): best = (p, i)
        if best:
            if best[0]: last = best[0][0]
            else:
                b = 0x600 + best[1] * 8
                dx = int(ram[b]) * 256 + int(ram[b + 1]) - px; dy = int(ram[b + 2]) - py
                last = ("right" if dx > 0 else "left") if abs(dx) >= abs(dy) else ("down" if dy > 0 else "up")
        nes.hold(last, "a"); nes.run(2); n += 2
        if frames is not None and n % 60 == 0: frames.append(nes.frame.copy())
    nes.pad = 0; return False

def cell_px(ram):
    x, y = pos(ram); return (y - 0x20 + 12) // 24, (x - 9 + 12) // 24
