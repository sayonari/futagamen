"""ゲーム自身に描かせて全エリアの全体図を作る．
このゲームの世界は「ページ」（1ページ＝1画面ぶんの幅）が番号順に並んだもので，ドアは ±10 ページ（奥／手前の部屋）か ±100 ページ（裏側）へ移る．
ページ番号（$80）を書き換えて「場面の描き直し」（モード $00=4，段階 $01=0）を起こすと，ゲームがそのページを描く．
人や敵が写らないよう，描いている間は物体の種類（$70〜$7F）を 0 にし続ける．
部屋の左右の端は ROM の表（左端 $D79E，右端 $D783），エリアの範囲は $D7CC の表から読む．
出力: .cache/goonies/map/area<番号>.png と map.json（ROM 由来の絵なので git には入れない）"""
import json
from gl import *

PRG = open(os.path.join(ROOT, "roms", "goonies.nes"), "rb").read()[16:16 + 0x8000]
TOP, BOT = 48, 224          # ゲーム画面のうち地形が描かれる行（上は LIFE・TIMER の帯）
PH = BOT - TOP


def table(addr):
    out = []; i = addr - 0x8000
    while PRG[i] != 0xFF: out.append(PRG[i]); i += 1
    return out


def rooms():
    """[(左端ページ, 右端ページ)]．右端は「これ以上右へスクロールできないページ」"""
    L = sorted(table(0xD79E)); R = sorted(table(0xD783))
    assert len(L) == len(R)
    return list(zip(L, R))


def areas():
    """{エリア番号: [(lo, hi)]}（$D7CC．$FE で次のエリア，$FF で終わり）"""
    out = {}; n = 0; i = 0xD7CC - 0x8000; out[0] = []
    while PRG[i] != 0xFF:
        if PRG[i] == 0xFE: n += 1; out[n] = []; i += 1; continue
        out[n].append((PRG[i], PRG[i + 1])); i += 2
    return out


def area_of(page, A):
    for n, segs in A.items():
        for lo, hi in segs:
            if lo <= page < hi: return n
    return None


def draw_page(nes, S, page):
    nes.load_state(S); nes.run(1)
    nes.poke(0x80, page); nes.poke(0x81, 0); nes.poke(0x01, 0); nes.poke(0x00, 4)
    for _ in range(110):
        nes.run(1)
        for x in range(16): nes.poke(0x70 + x, 0)
    nes.run(2)
    r = nes.ram
    assert r[0x00] == 5 and r[0x80] == page and r[0x18] == 0, "ページ %02X を描けません" % page
    return nes.frame[TOP:BOT].copy()


if __name__ == "__main__":
    OUT = os.path.join(C, "map"); os.makedirs(OUT, exist_ok=True)
    nes = start_state(); S = nes.save_state()
    A = areas(); info = {}
    for lo, hi in rooms():
        n = area_of(lo, A)
        info.setdefault(n, []).append((lo, hi))
    meta = {}
    for n in sorted(info):
        rs = info[n]
        cells = []                                   # (ページ, 層 0=表 1=裏, 行, 列)
        for lo, hi in rs:
            for p in range(lo, hi + 1):
                q = p - 100 if p >= 100 else p
                cells.append((p, 1 if p >= 100 else 0, q // 10, q % 10))
        c0 = min(c[3] for c in cells); c1 = max(c[3] for c in cells)
        frows = sorted(set(c[2] for c in cells if c[1] == 0)); brows = sorted(set(c[2] for c in cells if c[1] == 1))
        rowpos = {}
        for i, r in enumerate(frows): rowpos[(0, r)] = i
        for i, r in enumerate(brows): rowpos[(1, r)] = len(frows) + i
        W = (c1 - c0 + 1) * 256; H = (len(frows) + len(brows)) * PH
        img = np.zeros((H, W, 3), np.uint8); pages = {}
        for p, layer, r, c in cells:
            x = (c - c0) * 256; y = rowpos[(layer, r)] * PH
            img[y:y + PH, x:x + 256] = draw_page(nes, S, p)
            pages[p] = [x, y]
        Image.fromarray(img).save(os.path.join(OUT, "area%d.png" % n))
        meta[n] = {"w": W, "h": H, "ph": PH, "front": len(frows), "back": len(brows), "pages": pages, "rooms": rs}
        print(n, W, H, ["%02X-%02X" % r for r in rs], flush=True)
    json.dump(meta, open(os.path.join(OUT, "map.json"), "w"))
