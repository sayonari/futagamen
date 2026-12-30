"""フォントと道具の絵をゲーム画面から切り出す（絵は CHR-RAM なので ROM からは直接取れない）．
  フォント … 名前登録画面の文字表（カタカナ・数字・英字）を 8×8 で切り出す
  道具の絵 … 持ち物の番地を書き換えて，上部表示の B・A の枠とサブ画面に出た絵を「何も無いとき」との差で切り出す
出力: .cache/zelda/font.png（16列），icons.png（16×16 を 8 列），icons.json（名前の並び）  ※ROM 由来なので git には入れない"""
import json
from zl import *

FONT_ROWS = ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ.+ーァィゥェォャュョッ",
             "アイウエオカキクケコサシスセソタ", "チツテトナニヌネノハヒフヘホマミ", "ムメモヤユヨラリルレロワヲン゛゜"]
# 名前登録画面の文字表：(タイル行, [(タイル列, 文字)…])
TABLE = [(17, "アイウエオ ハヒフヘホ ァィゥェォ ABCDEF"), (19, "カキクケコ マミムメモ ャュョ ッ GHIJKL"), (21, "サシスセソ ヤ ユ ヨ ゛゜ー.+ MNOPQR"),
         (23, "タチツテト ラリルレロ 01234 STUVWX"), (25, "ナニヌネノ ワ  ヲン 56789 YZ")]
TABLE_US = [(17, "A B C D E F G H I J K"), (19, "L M N O P Q R S T U V"), (21, "W X Y Z ー .       "), (23, "0 1 2 3 4 5 6 7 8 9")]      # 米国版は英数字だけ
US = json.load(open(os.path.join(ROOT, "games", "zelda", "game.json"))).get("tag") == "us"


def font():
    nes = Nes(game="zelda"); nes.run(300); nes.press("start", 5, 60); nes.press("start", 5, 60)
    white = np.ones((240, 256), bool)
    for _ in range(40):                       # カーソル（点滅する桃色）を避けるため，ずっと白い画素だけを文字とする
        nes.run(1); white &= nes.frame.min(-1) > 200
    where = {}
    for ty, row in TABLE_US if US else TABLE:
        for i, ch in enumerate(row):
            if ch != " ": where[ch] = ((6 if US else 4) + i, ty)
    out = np.zeros((len(FONT_ROWS) * 8, 128, 4), np.uint8)
    for r, row in enumerate(FONT_ROWS):
        for c, ch in enumerate(row):
            if ch not in where: continue                  # 仮名の無い米国版：マスを空けておき，下画面では本体の字で代わりに出す
            tx, ty = where[ch]
            out[r * 8:r * 8 + 8, c * 8:c * 8 + 8][white[ty * 8:ty * 8 + 8, tx * 8:tx * 8 + 8]] = 255
    Image.fromarray(out).save(os.path.join(C, "font.png"))
    return nes


ALL = list(range(0x656, 0x667)) + [0x674, 0x675, 0x676]
B_ITEMS = [("boom1", 0, {0x674: 1}), ("boom2", 0, {0x675: 1}), ("bomb", 1, {0x658: 1}), ("arrow1", 2, {0x659: 1, 0x65A: 1}), ("arrow2", 2, {0x659: 2, 0x65A: 1}),
           ("bow", 3, {0x65A: 1}), ("candle1", 4, {0x65B: 1}), ("candle2", 4, {0x65B: 2}), ("recorder", 5, {0x65C: 1}), ("food", 6, {0x65D: 1}),
           ("letter", 7, {0x666: 1}), ("potion1", 7, {0x65E: 1}), ("potion2", 7, {0x65E: 2}), ("rod", 8, {0x65F: 1})]
SWORDS = [("sword1", {0x657: 1}), ("sword2", {0x657: 2}), ("sword3", {0x657: 3})]
PASSIVE = [("raft", {0x660: 1}), ("book", {0x661: 1}), ("ring1", {0x662: 1}), ("ring2", {0x662: 2}), ("ladder", {0x663: 1}), ("mkey", {0x664: 1}), ("bracelet", {0x665: 1})]


def cell(img, mask=None):
    """絵を 16×16 の透過マスの中央に置く（黒は透明）"""
    h, w = img.shape[:2]; out = np.zeros((16, 16, 4), np.uint8)
    a = (img.sum(-1) > 0) if mask is None else mask
    y0, x0 = (16 - h) // 2, (16 - w) // 2
    out[y0:y0 + h, x0:x0 + w, :3] = img; out[y0:y0 + h, x0:x0 + w, 3] = a * 255
    return out


def bbox(m):
    ys, xs = np.nonzero(m); return ys.min(), ys.max() + 1, xs.min(), xs.max() + 1


def icons(nes):
    nes.load_state(pickle.load(open(os.path.join(C, "start.pkl"), "rb"))); nes.run(1)
    S = nes.save_state(); cells = []; names = []

    def hud(pokes, sub=False):
        nes.load_state(S); nes.run(1)
        for a in ALL: nes.poke(a, 0)
        for a, v in pokes.items(): nes.poke(a, v)
        nes.run(10)
        if sub: nes.press("start", 5, 130)
        return nes.frame.copy()
    base = hud({}); subbase = hud({}, True)
    for name, slot, pk in B_ITEMS:
        pk = dict(pk); pk[0x656] = slot
        f = hud(pk); d = (f[:64] != base[:64]).any(-1); d[:, :120] = False; d[:, 140:] = False      # B の枠の中だけ
        y0, y1, x0, x1 = bbox(d)
        assert y1 - y0 <= 16 and x1 - x0 <= 16, (name, y0, y1, x0, x1)
        cells.append(cell(f[y0:y1, x0:x1])); names.append(name)
    for name, pk in SWORDS:
        f = hud(pk); d = (f[:64] != base[:64]).any(-1); d[:, :144] = False; d[:, 164:] = False      # A の枠の中だけ
        y0, y1, x0, x1 = bbox(d)
        cells.append(cell(f[y0:y1, x0:x1])); names.append(name)
    for name, pk in PASSIVE:
        f = hud(pk, True); y0, y1, x0, x1 = bbox((f[:120] != subbase[:120]).any(-1))
        assert y1 - y0 <= 16 and x1 - x0 <= 16, (name, y0, y1, x0, x1)
        cells.append(cell(f[y0:y1, x0:x1])); names.append(name)
    # 上部表示の小さい絵：ルピー・鍵・爆弾，ハート（満・半分・空）
    f = hud({0x66F: 0x21, 0x670: 0x40})
    for name, (x, y) in [("rupee", (88, 24)), ("key", (88, 40)), ("sbomb", (88, 48)), ("heart2", (176, 48)), ("heart1", (184, 48)), ("heart0", (192, 48))]:
        cells.append(cell(f[y:y + 8, x:x + 8])); names.append(name)
    rows = (len(cells) + 7) // 8; sheet = np.zeros((rows * 16, 128, 4), np.uint8)
    for i, c in enumerate(cells): sheet[(i // 8) * 16:(i // 8) * 16 + 16, (i % 8) * 16:(i % 8) * 16 + 16] = c
    Image.fromarray(sheet).save(os.path.join(C, "icons.png"))
    json.dump(names, open(os.path.join(C, "icons.json"), "w"))
    bg = np.zeros_like(sheet[:, :, :3]) + 40; a = sheet[:, :, 3:] > 0
    Image.fromarray(np.where(a, sheet[:, :, :3], bg)).resize((128 * 4, rows * 64), Image.NEAREST).save(os.path.join(C, "icons_check.png"))
    print(len(names), "icons")


if __name__ == "__main__":
    start_state_exists = os.path.exists(os.path.join(C, "start.pkl"))
    assert start_state_exists, "先に capture_overworld.py を実行してください（開始直後の状態を作ります）"
    nes = font(); icons(nes)
    f = Image.open(os.path.join(C, "font.png")); bg = Image.new("RGBA", f.size, (40, 40, 40, 255)); bg.alpha_composite(f)
    bg.resize((512, 192), Image.NEAREST).save(os.path.join(C, "font_check.png"))
