"""ロックマン5 の ROM 内の表（build.py と解析スクリプトの両方から使う．エミュレータは要らない）．"""
PW_BASE = 0x2F0DD      # パスワード：組ごとの表の先頭位置3個（バンク $17 の $90DD）
PW_CELL = 0x2F0E1      # マスの番号の表（$90E1）
PW_SAME = 0x2F0F8      # ボスの組と文字板の組が同じ値のときに青が入るマスの表（$90F8）
PW_POS = 0x2F11E       # マスの番号 → スプライトの位置（縦，横）の表（$911E）


US = 3                 # 米国版では，上の4つの表が3バイト後ろにある（中身は同じ）


def pw_tables(prg):
    """app.js に渡す形：base[3]，cell[]，same[]（どれもマス番号 0〜35 に直してある）"""
    d = US if prg[PW_BASE:PW_BASE + 3] != bytes([0, 5, 14]) else 0

    def cell(code):
        if code % 4 or code >= 144: return -1                   # 区切りの値（使われない）
        y, x = prg[PW_POS + d + code // 2], prg[PW_POS + d + code // 2 + 1]
        c = (y - 47) // 16 * 6 + (x - 56) // 16
        assert 0 <= c < 36 and (y - 47) % 16 == 0 and (x - 56) % 16 == 0, "パスワードの位置の表が想定と違う"
        return c
    base = list(prg[PW_BASE + d:PW_BASE + d + 3]); n = max(base) + 8
    assert base == [0, 5, 14], "パスワードの表が想定の場所にない"
    return {"base": base, "cell": [cell(prg[PW_CELL + d + i]) for i in range(n)], "same": [cell(prg[PW_SAME + d + i]) for i in range(n)]}


def pw_model(prg, beat, letters):
    """ゲームのパスワード作成（バンク $17 $87B6〜）と同じ決まり → {マス番号: 1 赤 / 2 青}．app.js の pwCells と同じ"""
    t = pw_tables(prg); out = {}
    for i in range(3):
        r = (beat >> 6, beat >> 3 & 7, beat & 7)[i]; b = (letters >> 6, letters >> 3 & 7, letters & 7)[i]
        out[t["cell"][t["base"][i] + r]] = 1
        out[(t["same"] if r == b else t["cell"])[t["base"][i] + b]] = 2
    return out
