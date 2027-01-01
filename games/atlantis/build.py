"""アトランチスの謎の素材：100 のゾーンの地形の絵（zones.py が ROM から組み立てる），人物とアイテムの絵，扉の表（どの扉がどのゾーンへ行くか），ゾーンごとの宝箱・アイテムの表．
絵と表はどれも手元の ROM から作る（git には入れない）．先に games/atlantis/ で python3 capture_items.py を実行して .cache/atlantis/items.png を作っておく．
PRG の表（NOTES.md「扉の表」）：
  $D5E0 から 4 バイトずつ：ゾーン（0 始まり），X，Y，行き先の入口番号．$FF で終わり．入口番号＝この表の何番目か
  $D9A0＋入口番号：扉の種類．$82 開いた扉，$81 閉じた扉（ボンで開く），$84 隠し扉（ボンで現れる），$88 落ちる・入るだけで移るワープ
  $DA90 から 4 バイトずつ：ゾーン，X，Y，中身（$80 以上＝アイテム．下位 3 ビットが種類．それ以外＝宝箱）
  表に無い特別なワープ：$C013（ゾーン 69 → 入口 $C0），$C3B6（合言葉 → 入口 $E8＝裏 FINAL），$C3D7（FINAL でダイヤを取ったあと，99 面に出る扉）"""
import json, os, sys
import numpy as np
from PIL import Image
import gamelib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import zones


def tables(prg):
    B = lambda a: prg[a - 0x8000]
    doors = []; i = 0xD5E0
    while B(i) != 0xFF: doors.append([B(i), B(i + 1), B(i + 2), B(i + 3), B(0xD9A0 + len(doors))]); i += 4
    chests = {}; items = []; i = 0xDA90
    while B(i) != 0xFF:
        z, c = B(i), B(i + 3)
        if c & 0x80: items.append([z, c & 7, B(i + 1), B(i + 2)])
        else: chests.setdefault(z, []).append([B(i + 1), B(i + 2)])
        i += 4
    # 表に無いワープ：[元のゾーン（0 始まり），行き先の入口，種類]．合言葉のワープ（$C3B6）は行き先の入口 $E8 が表の隠し扉と同じなので，表示側で種類だけ差し替える
    special = [[68, B(0xC013), "s", 0x83, 48], [98, B(0xC3DA), "d", B(0xC3D8), B(0xC3D9)]]          # ダイヤの扉の処理（$C3C1）を使うのは 99 面だけ（ゾーンごとの処理の表 $BEA6）
    assert B(0xC3B6) == 0xE8
    return doors, chests, items, special


def build(g, theme, rom):
    prg = gamelib.prg(rom); T = np.stack(gamelib.chr_tiles(rom)); c = g["cache"]; a = os.path.join(theme, "assets"); here = os.path.dirname(os.path.abspath(__file__)); s = {}
    assert os.path.exists(os.path.join(c, "items.png")), "素材がありません．games/atlantis/ で capture_items.py を実行してください"
    gamelib.font_png([T[768 + i] for i in range(36)], os.path.join(a, "font.png"), plane=3)
    it = np.array(Image.open(os.path.join(c, "items.png")).convert("RGBA"))
    for k in range(8): q = it[:, k * 16:k * 16 + 16]; ys, xs = np.nonzero(q[..., 3]); s["i%d" % k] = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    for n, d in json.load(open(os.path.join(here, "sprites.json"))).items():
        im = np.zeros((max(q[1] for q in d["t"]) + 8, max(q[0] for q in d["t"]) + 8, 4), np.uint8)
        for x, y, t, f in d["t"]:
            q = T[t]; q = q[:, ::-1] if f & 64 else q; q = q[::-1] if f & 128 else q
            for v in (1, 2, 3): im[y:y + 8, x:x + 8][q == v] = tuple(d["c"][str(f & 3)][v - 1]) + (255,)
        ys, xs = np.nonzero(im[..., 3]); s[n] = im[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    x = y = row = 0; P = {}; S = np.zeros((200, 256, 4), np.uint8)
    for n, q in sorted(s.items(), key=lambda k: -k[1].shape[0]):
        h, w = q.shape[:2]
        if x + w > 256: x, y, row = 0, y + row + 1, 0
        S[y:y + h, x:x + w] = q; P[n] = [x, y, w, h]; x += w + 1; row = max(row, h)
    Image.fromarray(S[:y + row + 1]).save(os.path.join(a, "art.png"), optimize=True)
    with open(os.path.join(a, "art.js"), "w") as f: f.write("window.ART=" + json.dumps(P, separators=(",", ":")) + ";")
    doors, chests, items, special = tables(prg); os.makedirs(os.path.join(a, "z")); mini = Image.new("RGB", (640, 300)); start = {}
    for d in doors: start.setdefault(d[0], d[1]) if d[4] != 0x88 else None
    for z in range(100):
        im, pal = zones.render(prg, T, z); p = Image.fromarray(im, "P"); p.putpalette(pal.tobytes()); p.save(os.path.join(a, "z", "%d.png" % z), bits=4)
        x0 = max(0, min(4096 - 512, start.get(z, 16) * 16 - 200)); mini.paste(p.crop((x0, 0, x0 + 512, 240)).convert("RGB").resize((64, 30), 1), (z % 10 * 64, z // 10 * 30))
    mini.quantize(128).save(os.path.join(a, "mini.png"), optimize=True)
    with open(os.path.join(a, "data.js"), "w") as f: f.write("window.ATLANTIS_DATA=" + json.dumps({"doors": doors, "chests": chests, "items": items, "special": special}, separators=(",", ":")) + ";")
