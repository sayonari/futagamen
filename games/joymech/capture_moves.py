"""ゲーム内の「マニュアル」（デモ モード）を全ロボ・全技ぶん再生させ，デモが入れているボタン入力（$A0）を記録して技表を作る．
技の名前は PRG 内の表（11 文字×4 つ×36 体）から読む．
出力: .cache/joymech/moves.json（ROM 由来なので git には入れない．build.py が assets/moves.js にする）
  python3 games/joymech/capture_moves.py        （10 分ほど）
前提: .cache/joymech/vsel.st（「1P vs COM」のロボ選択画面）．無ければ自動で作る．"""
import json, os, pickle, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jl

NAME_TABLE = 0x2526B          # PRG 内の位置．11 バイト×4 技×36 体
# 名前の表の並び → ロボ番号（$053F）．ダミー（15,17,23,29〜31）は飛ばす．15・17 番目はジェルとジオーンで，番号は 128・129（クエストで戦うときの値）
TABLE_IDS = list(range(15)) + [128, 16, 129, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 32, 33, 34, 35, 36, 37, 38, 39]
KANA = "。「」、・ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン゛゜"


def text(b):
    s = "".join(KANA[x - 0xA1] if 0xA1 <= x <= 0xDF else (chr(x) if 32 <= x < 127 else "?") for x in b)
    out = ""
    for ch in s:                       # 濁点・半濁点を前の字に合成する
        if ch in "゛゜" and out:
            import unicodedata
            out = out[:-1] + unicodedata.normalize("NFC", out[-1] + ("゙" if ch == "゛" else "゚"))
        else: out += ch
    return " ".join(out.split())


step = jl.step


HIRA = [" 。「」、・をぁぃぅぇぉゃゅょっ", "ーあいうえおかきくけこさしすせそ", "たちつてとなにぬねのはひふへほま", "みむめもやゆよらりるれろわん゛゜",
        "!?178▼ヲァィゥェォャュョッ", " アイウエオカキクケコサシスセソ", "タチツテトナニヌネノハヒフヘホマ", "ミムメモヤユヨラリルレロワン  "]
_glyphs = None


def glyphs():
    """画面の文字を読むための見本：CHR 43 ページ目のかな 128 文字と，11 ページ目の A・B"""
    global _glyphs
    if _glyphs is None:
        import gamelib, numpy as np
        rom = open(os.path.join(jl.ROOT, "roms", "joymech.nes"), "rb").read()
        t = gamelib.chr_tiles(rom); _glyphs = {}
        for i in range(128):
            ch = HIRA[i >> 4][i & 15]
            if ch != " ": _glyphs.setdefault((t[43 * 256 + i] > 0).tobytes(), ch)
    return _glyphs


AB = {"A": ["........", "...##...", "..#..#..", "..#..#..", "..####..", "..#..#..", "..#..#..", "........"],
      "B": ["........", "..###...", "..#..#..", "..###...", "..#..#..", "..#..#..", "..###...", "........"]}


def read_text(frame):
    """説明の枠（画面の下）に出ている文を読む．文字は段 26，濁点・半濁点はその上の段 25 に出る．
    白い画素をかなの見本と突き合わせ，読めない形が混じるコマ（スクロールの途中）は None を返す"""
    import numpy as np
    G = glyphs()
    if "A" not in G.values():
        for ch, rows in AB.items(): G[np.array([[c == "#" for c in r] for r in rows]).tobytes()] = ch
    def cell(row, col):
        m = frame[row * 8:row * 8 + 8, col * 8:col * 8 + 8].min(axis=2) > 200
        if not m.any(): return " "
        return G.get(m.tobytes())
    s = ""
    for col in range(2, 30):
        ch = cell(26, col); mark = cell(25, col)
        if ch is None or mark is None: return None
        if mark in "゛゜" and ch != " ":
            import unicodedata
            ch = unicodedata.normalize("NFC", ch + ("\u3099" if mark == "゛" else "\u309A"))
        elif mark != " ": return None
        s += ch
    return " ".join(s.split())


def plain(t):
    import unicodedata
    return unicodedata.normalize("NFD", t).replace("\u3099", "").replace("\u309A", "")


def record(n, frames=1000):
    """デモを再生して，$A0（デモが入れている入力）を run-length で，説明の文を出た順に記録する．
    「もういちど」の文が出たら 1 回目が終わったとみなして止める．戻り値 (入力 [[値, コマ数], …], 文 [...])"""
    seq = []; msgs = []
    for i in range(frames):
        n.run(1); v = int(n.ram[0xA0])
        if seq and seq[-1][0] == v: seq[-1][1] += 1
        else: seq.append([v, 1])
        if i % 4 == 0:
            t = read_text(n.frame)
            if t and len(t) > 1 and (not msgs or msgs[-1] != t):
                if "もういちと" in plain(t): break
                if msgs and plain(t).startswith(plain(msgs[-1])): msgs[-1] = t        # 1 文字ずつ出てくる途中（濁点は後から付く）
                else: msgs.append(t)
    while seq and seq[-1][0] == 0: seq.pop()
    while seq and seq[0][0] == 0: seq.pop(0)
    return seq, msgs


def main():
    jl.ensure("vsel")
    rom = open(os.path.join(jl.ROOT, "roms", "joymech.nes"), "rb").read()[16:]
    out = {}; only = [int(x) for x in os.environ.get("JMF_ONLY", "").split(",") if x]
    dst = os.path.join(jl.CACHE, "moves.json")
    if only: out = {int(k): v for k, v in json.load(open(dst)).items() if int(k) in TABLE_IDS}      # 一部だけ撮り直す：JMF_ONLY=128,129
    for t, rid in enumerate(TABLE_IDS):
        if only and rid not in only: continue
        names = [text(rom[NAME_TABLE + (t * 4 + k) * 11:NAME_TABLE + (t * 4 + k) * 11 + 11]) for k in range(4)]
        moves = []
        for k in range(4):
            n = jl.load("vsel"); n.poke(0xA4, rid); n.poke(0xA6, rid)
            for name, f, a in (("a", 6, 92), ("down", 6, 32), ("a", 6, 242), ("a", 6, 62)): step(n, name, f, a)
            for _ in range(k): step(n, "right", 6, 30)      # 技の並びは「右」で 1 つずつ進む
            step(n, "a", 6, 0)
            seq, msgs = record(n)
            moves.append({"name": names[k], "seq": seq, "text": msgs})
        robot = text(bytes(jl.nes().ram[0x588:0x590]))
        out[rid] = {"robot": robot, "moves": moves}
        print(rid, robot, [(m["name"], m["text"]) for m in moves], flush=True)
    out = {rid: out[rid] for rid in TABLE_IDS if rid in out}
    json.dump(out, open(dst, "w"), ensure_ascii=False, indent=0)


if __name__ == "__main__":
    main()
