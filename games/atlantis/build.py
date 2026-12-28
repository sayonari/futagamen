"""アトランチスの謎の素材：フォント，アイテムの絵，扉の表（どの扉がどのゾーンへ行くか），ゾーンごとの宝箱・アイテムの表．
絵と表はどれも手元の ROM から作る（git には入れない）．先に games/atlantis/ で python3 capture_items.py を実行して .cache/atlantis/items.png を作っておく．
PRG の表（NOTES.md「扉の表」）：
  $D5E0 から 4 バイトずつ：ゾーン（0 始まり），X，Y，行き先の入口番号．$FF で終わり．入口番号＝この表の何番目か
  $D9A0＋入口番号：扉の種類．$82 開いた扉，$81 閉じた扉（ボンで開く），$84 隠し扉（ボンで現れる），$88 落ちる・入るだけで移るワープ
  $DA90 から 4 バイトずつ：ゾーン，X，Y，中身（$80 以上＝アイテム．下位 3 ビットが種類．それ以外＝宝箱）
  表に無い特別なワープ：$C013（ゾーン 69 → 入口 $C0），$C3B6（合言葉 → 入口 $E8＝裏 FINAL），$C3D7（FINAL でダイヤを取ると出る扉）"""
import json, os, shutil
import gamelib


def tables(prg):
    B = lambda a: prg[a - 0x8000]
    doors = []; i = 0xD5E0
    while B(i) != 0xFF: doors.append([B(i), B(i + 1), B(i + 2), B(i + 3), B(0xD9A0 + len(doors))]); i += 4
    chests = {}; items = []; i = 0xDA90
    while B(i) != 0xFF:
        z, c = B(i), B(i + 3)
        if c & 0x80: items.append([z, c & 7])
        else: chests[z] = chests.get(z, 0) + 1
        i += 4
    # 表に無いワープ：[元のゾーン（0 始まり），行き先の入口，種類]．合言葉のワープ（$C3B6）は行き先の入口 $E8 が表の隠し扉と同じなので，表示側で種類だけ差し替える
    special = [[68, B(0xC013), "s"], [99, B(0xC3DA), "d"]]
    assert B(0xC3B6) == 0xE8
    return doors, chests, items, special


def build(g, theme, rom):
    prg = gamelib.prg(rom); tiles = gamelib.chr_tiles(rom)
    c = g["cache"]; a = os.path.join(theme, "assets")
    assert os.path.exists(os.path.join(c, "items.png")), "素材がありません．games/atlantis/ で capture_items.py を実行してください"
    # CHR の最後の 4KB の先頭が 0〜9・A〜Z．文字の形は色番号 3 の所（ほかの番号は影）
    gamelib.font_png([tiles[768 + i] for i in range(36)], os.path.join(a, "font.png"), plane=3)
    shutil.copy(os.path.join(c, "items.png"), os.path.join(a, "items.png"))
    doors, chests, items, special = tables(prg)
    data = {"doors": doors, "chests": chests, "items": items, "special": special}
    with open(os.path.join(a, "data.js"), "w") as f:
        f.write("window.ATLANTIS_DATA=" + json.dumps(data, separators=(",", ":")) + ";")
