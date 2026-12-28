"""コースの中身（敵・はてなブロックや隠しブロックの中身・土管の行き先）を，手元の ROM の表から読む．
絵は作らない．表の場所と並びの意味は NOTES.md（実測で確かめた範囲も書いた）．結果は使う人の手元の dist/ にだけ入る．"""

EH, EL, EHI = 0x9CE0, 0x9CE4, 0x9D06        # 敵の並び：種類ごとの始まり，下位，上位
AH, AL, AHI = 0x9D28, 0x9D2C, 0x9D4E        # 地形の並び：同じ
# 小さな物の番号（行 0〜11，種類の欄が 0）→ 中身
SMALL = {0: "P", 1: "C", 2: "hC", 3: "h1", 4: "bP", 5: "bV", 6: "bS", 7: "bC", 8: "b1"}
# P＝キノコかフラワー，C＝コイン，1＝1UP，V＝つる，S＝スター．先頭の h は見えないブロック，b はレンガ


def types(ptr): return (ptr >> 5) & 3       # 0 水中 1 地上 2 地下 3 城


def addr(prg, ptr):
    r = lambda a: prg[a - 0x8000]; t, n = types(ptr), ptr & 31
    e = r(EH + t) + n; a = r(AH + t) + n
    return r(EL + e) | r(EHI + e) << 8, r(AL + a) | r(AHI + a) << 8


def terrain(prg, ptr):
    """→ (ブロックの中身 [[マスx, 行, 種類]…], 土管 [[マスx, 行, 入れるなら 1]…], 物がある最後のページ)"""
    a = addr(prg, ptr)[1] - 0x8000 + 2; page = 0; sec, pipe, last = [], [], 0
    while prg[a] != 0xFD:
        b0, b1 = prg[a], prg[a + 1]; a += 2; row = b0 & 15
        if b1 & 0x80: page += 1
        if row == 13 and not b1 & 0x40: page = b1 & 31; continue
        x = page * 16 + (b0 >> 4); last = max(last, page)
        if row < 12:
            k = b1 >> 4 & 7
            if k == 0 and b1 & 15 in SMALL: sec.append([x, row, SMALL[b1 & 15]])
            elif k == 7: pipe.append([x, row, b1 >> 3 & 1])
        elif row == 12 and b1 >> 4 & 7 == 6: sec += [[x + i, 3, "C"] for i in range((b1 & 15) + 1)]       # 上の段に並ぶ はてな
        elif row == 12 and b1 >> 4 & 7 == 7: sec += [[x + i, 7, "C"] for i in range((b1 & 15) + 1)]       # 下の段に並ぶ はてな
    return sec, pipe, last


def foes(prg, ptr):
    """→ (敵 [[ドットx, 行, 番号, 難しい時だけ 1/0]…], 行き先 [[ドットx, ワールド, 行き先の番号, 入口のページ]…])
    最後の行き先だけは，ページの左端を入れる（8-4 の最後の土管がそうしないと合わなかった．この形で全部の土管 25 本が実測と合う）"""
    a = addr(prg, ptr)[0] - 0x8000; page = 0; out, go = [], []
    while prg[a] != 0xFF:
        b0, b1 = prg[a], prg[a + 1]; row = b0 & 15
        if row == 15: page = b1 & 63; a += 2; continue
        if b1 & 0x80: page += 1
        x = page * 256 + (b0 & 0xF0)
        if row == 14: go.append([x, prg[a + 2] >> 5, b1 & 127, prg[a + 2] & 31]); a += 3; continue
        out.append([x, row, b1 & 63, b1 >> 6 & 1]); a += 2
    if go: go[-1][0] &= ~255
    return out, go


def goes_to(go, world, x):
    """マス x の土管が今どこへつながるか：画面の少し先（右へ 12 マス）までに出てくる，いちばん後の行き先の指定"""
    q = [g for g in go if g[1] == world and g[0] <= (x + 12) * 16]
    return q[-1][2:] if q else None
