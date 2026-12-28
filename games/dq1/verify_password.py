"""ふっかつのじゅもんの読み取りの検算．
王様に呪文を言わせ，(1) 画面の画素をフォントと照合して読んだ文字列 と (2) RAM（会話の枠の控え $0660〜$075F）から
下画面と同じ手順で読んだ文字列 が一致するかを確かめる．所持金・経験値・持ち物を変えて何通りか試す．
あわせて，呪文が出るまでの RAM を 6 コマおきに記録し，下画面に順に流す値（.cache/dq1/pw_script.json）を作る．
使い方: python3 games/dq1/verify_password.py"""
import json, os, pickle, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gamelib
from nesrun import Nes
import capture_tiles as ct

KANA = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ"
DAKU_OK, DAKU_TO = "かきくけこさしすせそたちつてとはひふへほ", "がぎぐげござじずぜぞだぢづでどばびぶべぼ"
BLANK, MARK = 0x5F, 0x51


def parse(rows):
    """rows[8][14]：枠の中のタイル番号．app.js の readPassword と同じ手順"""
    def kana(r, c):
        b = rows[r][c]
        if not 0x0A <= b <= 0x35: return None
        ch = KANA[b - 0x0A]; d = rows[r - 1][c]
        if d == MARK: return DAKU_TO[DAKU_OK.index(ch)] if ch in DAKU_OK else None
        return ch if d == BLANK else None
    def group(r, c0, n):
        s = [kana(r, c0 + i) for i in range(n)]
        return None if None in s else "".join(s)
    def blank(r, c0, c1): return all(rows[r][c] == BLANK and rows[r - 1][c] == BLANK for c in range(c0, c1 + 1))
    for r in range(1, 6):
        p = [group(r, 0, 5), group(r, 6, 7), group(r + 2, 0, 5), group(r + 2, 6, 3)]
        if None not in p and blank(r, 5, 5) and blank(r, 13, 13) and blank(r + 2, 5, 5) and blank(r + 2, 9, 13): return "".join(p)
    return None


def rows_from_ram(ram):
    return [[int(ram[0x660 + r * 0x20 + 9 + c]) for c in range(14)] for r in range(8)]


def rows_from_screen(frame, font):
    """画面の画素から．枠の中は黒地に白字なので，白い画素の形を CHR のフォント 112 枚と照合する"""
    white = (frame.astype(int).sum(-1) > 600)
    rows = []
    for r in range(8):
        row = []
        for c in range(14):
            y, x = (19 + r) * 8, (9 + c) * 8
            cell = white[y:y + 8, x:x + 8]
            hit = [i for i in range(0x70) if (font[i] == cell).all()]
            row.append(BLANK if BLANK in hit else (hit[0] if hit else -1))
        rows.append(row)
    return rows


def to_king(nes):
    """電源投入から，一度下の階へ降りて戻り，王様の前（3,4）に立つまで"""
    nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)
    for _ in range(4): nes.press("a", 5, 30)
    for _ in range(24): nes.press("a", 5, 120)
    nes.poke(0xBF, 1)
    ct.goto(nes, [(4, 4), (4, 6)]); ct.keys(nes, "a w30 down down down a w60")
    ct.goto(nes, [(4, 8), (8, 8)]); ct.keys(nes, "a w30 down down a w150")
    assert nes.ram[0x45] == 4
    ct.keys(nes, "a w30 down down a w150")
    assert nes.ram[0x45] == 5
    ct.goto(nes, [(4, 8), (4, 4), (3, 4)])


if __name__ == "__main__":
    g = gamelib.game("dq1"); rom = gamelib.rom_bytes(g)
    font = gamelib.chr_tiles(rom)[:0x70] > 0
    pts = gamelib.points(g)
    nes = Nes(game="dq1"); to_king(nes); S = nes.save_state()
    pickle.dump(S, open(os.path.join(g["cache"], "king_front.st"), "wb"))
    cases = [[], [(0xBC, 0x39), (0xBD, 0x30), (0xBA, 0xD2), (0xBB, 0x04), (0xC0, 3)],
             [(0xBC, 0xFF), (0xBD, 0xFF), (0xBA, 0x10), (0xBB, 0x27), (0xBE, 0xFF), (0xC1, 0x21), (0xC2, 0xE7), (0xBF, 6)],
             [(0xBA, 0xFF), (0xBB, 0xFF), (0xC1, 0x54), (0xC2, 0xDC), (0xC3, 0x9B), (0xC4, 0xA8)]]
    ok = 0; shots = []
    for n, pokes in enumerate(cases):
        nes.load_state(S); nes.run(1)
        for a, v in pokes: nes.poke(a, v)
        ct.keys(nes, "a w30 a w30 a w120")           # はなす → きた
        got = None; script = []
        for i in range(400):
            if i % 40 == 0: nes.hold("a")
            if i % 40 == 5: nes.pad = 0
            nes.run(6)
            ram = nes.ram
            if n == 1: script.append({"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())})
            a = parse(rows_from_ram(ram))
            if a and a == got:      # 2 回つづけて同じ → 画面に出きるのを少し待ってから比べる
                nes.pad = 0; nes.run(20)
                rs = rows_from_screen(nes.frame, font); b = parse(rs)
                if "-v" in sys.argv: print(rs)
                print("場合 %d  RAM から: %s  画面から: %s  %s" % (n, a, b, "一致" if a == b else "不一致"))
                ok += a == b; shots.append(nes.frame.copy())
                if n == 1:          # 下画面は 3 回つづけて読めたら控えるので，表示が続いている間をもう少し記録する
                    for _ in range(8):
                        nes.run(6); ram = nes.ram
                        script.append({"v": gamelib.decode(pts, lambda a, s: ram[a:a + s].tobytes())})
                    json.dump(script, open(os.path.join(g["cache"], "pw_script.json"), "w"), separators=(",", ":"))
                break
            got = a
        else:
            print("場合 %d  呪文が見つからない" % n)
    Image.fromarray(np.hstack(shots)).save(os.path.join(g["cache"], "pw_screens.png"))
    print("一致 %d / %d" % (ok, len(cases)))
