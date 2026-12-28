"""ふっかつのじゅもんの読み取りの検算．
サマルトリアの王様に呪文を言わせ，(1) 毎コマの画面の画素をフォントと照合して読んだ文字列 と
(2) 6 コマおきの RAM（会話の枠の控え $06F8〜）から下画面と同じ手順で読んだ文字列 が一致するかを確かめる．
枠には 4 行しか出ず，長い呪文は流れていくので，どちらも「見えている行をつなぎ合わせる」手順（app.js の mergePw と同じ）で組み立てる．
仲間・所持金・経験値・持ち物・紋章を変えて，短いもの（18 文字）から長いものまで何通りか試す．
あわせて，1 通りぶんの RAM の流れを下画面に流す値（.cache/dq2/pw_script.json）にして保存する．
使い方: python3 games/dq2/verify_password.py"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import warp
import gamelib
from nesrun import Nes

KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ"
DAKU_OK, DAKU_TO = "かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"
HAN_OK, HAN_TO = "はひふへほ", "ぱぴぷぺぽ"
PRE = {0x80: "じ", 0x81: "だ", 0x82: "ぶ", 0x8C: "ど"}
BLANK, MARK, HMARK, POS = 0x5F, 0x6A, 0x6B, [2, 3, 4, 6, 7, 8, 10, 11, 12, 13, 15, 16]


def kana(rows, r, c):
    b, d = rows[r][c], rows[r - 1][c]
    if b in PRE: return PRE[b] if d == BLANK else None
    if not 0x0A <= b <= 0x35: return None
    k = KANA[b - 0x0A]
    if d == MARK: return DAKU_TO[DAKU_OK.index(k)] if k in DAKU_OK else None
    if d == HMARK: return HAN_TO[HAN_OK.index(k)] if k in HAN_OK else None
    return k if d == BLANK else None


def pw_line(rows, r):
    for c in range(18):
        if c not in POS and (rows[r][c] != BLANK or rows[r - 1][c] != BLANK): return None
    s, done = "", False
    for c in POS:
        if rows[r][c] == BLANK and rows[r - 1][c] == BLANK: done = True; continue
        if done: return None
        k = kana(rows, r, c)
        if not k: return None
        s += k
    return s


def visible(rows):
    best, cur = [], []
    for r in range(1, 8, 2):
        l = pw_line(rows, r)
        cur = cur + [l] if l else []
        if len(cur) > len(best): best = list(cur)
    return best


class Merger:
    def __init__(self): self.acc = []; self.gone = 0
    def feed(self, vis, limit=12):
        if not vis:
            self.gone += 1
            if self.gone > limit: self.acc = []
            return
        self.gone = 0; acc = self.acc
        for st in range(len(acc) - len(vis) + 1):      # 描き直しの途中：すでに読んだ行の一部だけが見えている
            if all((acc[st + i].startswith(vis[i]) if i == len(vis) - 1 else acc[st + i] == vis[i]) for i in range(len(vis))): return
        for k in range(min(len(acc), len(vis)), 0, -1):
            if all((vis[j].startswith(acc[len(acc) - k + j]) if j == k - 1 else acc[len(acc) - k + j] == vis[j]) for j in range(k)):
                self.acc = acc[:len(acc) - k] + vis; return
        self.acc = list(vis)
    def string(self):
        a = self.acc
        if not 2 <= len(a) <= 5 or any(len(x) != 10 for x in a[:-1]) or (len(a[-1]) > 10 and len(a) != 5): return None
        s = "".join(a); return s if 18 <= len(s) <= 52 else None


def rows_from_ram(ram):
    return [[int(ram[0x6F8 + 20 * (r + 1) + 1 + c]) for c in range(18)] for r in range(8)]


def rows_from_screen(frame, font):
    """画面の画素から．枠の中は黒地に白字なので，白い画素の形をフォント 144 枚と照合する．合わないマスは -1"""
    white = frame.astype(int).sum(-1) > 600
    rows = []
    for r in range(8):
        row = []
        for c in range(18):
            y, x = (19 + r) * 8, (7 + c) * 8
            cell = white[y:y + 8, x:x + 8]
            if not cell.any(): row.append(BLANK); continue
            hit = [i for i in range(0x90) if (font[i] == cell).all()]
            row.append(hit[0] if hit else -1)
        rows.append(row)
    return rows


CASES = [
    [],
    [(0x624, 0x39), (0x625, 0x30), (0x633, 0xD2), (0x634, 0x04), (0x601, 0x06), (0x602, 0x3C)],
    [(0x63F, 0x84), (0x651, 0x84), (0x624, 0xFF), (0x625, 0xFF), (0x112, 0x1F), (0xCF, 2), (0x633, 0x40), (0x634, 0x42), (0x635, 0x0F),
     (0x645, 0x10), (0x646, 0x27), (0x657, 0x20), (0x658, 0x4E)] + [(0x600 + i, v) for i, v in enumerate(
         [0x4F, 0x5B, 0x60, 0x63, 0x24, 0x29, 0x37, 0x38, 0x4A, 0x52, 0x5D, 0x22, 0x3C, 0x3C, 0x35, 0x3A, 0x44, 0x53, 0x21, 0x3E, 0x2D, 0x31, 0x33, 0x3D])],
    [(0x63F, 0x84), (0x651, 0x84), (0x624, 0x10), (0x625, 0x27), (0x112, 0x0A), (0x633, 0xA0), (0x634, 0x86), (0x635, 0x01), (0x645, 0x50), (0x646, 0xC3),
     (0x657, 0x88), (0x658, 0x13)] + [(0x600 + i, v) for i, v in enumerate([0x46, 0x55, 0x5C, 0x3C, 0, 0, 0, 0, 0x45, 0x56, 0x3C, 0x3C, 0x39, 0, 0, 0, 0x43, 0x52, 0x3C, 0x3B])],
]

if __name__ == "__main__":
    g = gamelib.game("dq2"); rom = gamelib.rom_bytes(g); pts = gamelib.points(g)
    prg = gamelib.prg(rom)
    font = np.unpackbits(np.frombuffer(prg[0x2D8B:0x2D8B + 8 * 0x90], np.uint8).reshape(-1, 8)[:, :, None], axis=2) > 0
    nes = Nes(game="dq2"); S0 = warp.warp_state(nes)
    warp.warp(nes, S0, 6, 3, 5)                       # サマルトリアの城，王様の 1 歩下
    nes.hold("up"); nes.run(16); nes.pad = 0; nes.run(30)
    S = nes.save_state(); pickle.dump(S, open(os.path.join(g["cache"], "samal_king.st"), "wb"))
    ok = 0; shots = []
    for n, pokes in enumerate(CASES):
        nes.load_state(S); nes.run(1)
        for a, v in pokes: nes.poke(a, v)
        ma, mb = Merger(), Merger(); best_a = best_b = None; script = []; shot = None
        nes.press("a", 4, 30); nes.press("a", 4, 30)                  # コマンド → はなす
        for i in range(2400):
            if i % 50 == 0: nes.hold("a")
            if i % 50 == 5: nes.pad = 0
            nes.run(1)
            mb.feed(visible(rows_from_screen(nes.frame, font)), 72); sb = mb.string()
            if sb and (best_b is None or len(sb) >= len(best_b)): best_b = sb; shot = nes.frame.copy()
            if i % 6 == 0:
                ram = nes.ram; ma.feed(visible(rows_from_ram(ram))); sa = ma.string()
                if sa and (best_a is None or len(sa) >= len(best_a)): best_a = sa
                if n == 2: script.append({"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())})
            if best_a and best_b and i % 6 == 0 and not visible(rows_from_ram(nes.ram)) and ma.gone > 10: break      # 言い終わった
        print("場合 %d  RAM から（%s 文字）: %s\n        画面から（%s 文字）: %s  → %s" % (n, len(best_a or ""), best_a, len(best_b or ""), best_b, "一致" if best_a and best_a == best_b else "不一致"))
        ok += bool(best_a) and best_a == best_b
        if shot is not None: shots.append(shot)
        if n == 2: json.dump({"pw": best_a, "steps": script}, open(os.path.join(g["cache"], "pw_script.json"), "w"), separators=(",", ":"))
    Image.fromarray(np.hstack(shots)).save(os.path.join(g["cache"], "pw_screens.png"))
    print("一致 %d / %d" % (ok, len(CASES)))
