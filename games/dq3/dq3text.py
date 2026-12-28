"""ドラゴンクエストIII の文字コード（＝窓に出すタイル番号）と，名前の表の読み取り．build.py と解析用スクリプトが使う．"""
ROWS = ["\0" + "0123456789あいうえお", "かきくけこさしすせそたちつてとな", "にぬねのはひふへほまみむめもやゆ", "よらりるれろわをんっゃゅょアイオ",
        "カキクコサシスタテトナソヌハヒフ", "ホマミムメモラルレロンエニネノャ", "ッ\0\0LMPV×。.゛゜\0\0？！", "「＊▶▼：‥\0\0\0\0\0\0\0\0\0ー",
        "\0\0\0\0→ABCDEFGH"]
CH = {r * 16 + i: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
CH.update({0x62: "ど", 0x80: "じ", 0x81: "だ", 0x82: "ぶ", 0x83: "ド", 0x00: " "})
INV = {c: i for i, c in CH.items()}
# 半濁点つきの字は別の番号を持ち（絵は元の字と同じ），濁点の位置の印が立っていると半濁点が付く：$A8 ぽ，$CD パ，$CE ピ，$CF プ，$D0 ポ
HCODE = {0xA8: "ぽ", 0xCD: "パ", 0xCE: "ピ", 0xCF: "プ", 0xD0: "ポ"}
DAKU = dict(zip("かきくけこさしすせそたちつてとはひふへほカキクコサシスソタテトハヒフホ", "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゴザジズゾダデドバビブボ"))
HANDAKU = dict(zip("はひふへほハヒフホ", "ぱぴぷぺぽパピプポ"))
KATA = {"へ": "ヘ", "り": "リ", "べ": "ベ", "ぺ": "ペ"}


def fixed(bs, n, grow=False):
    """n 文字（$00 詰め）＋濁点の位置（上位ビットが 1 文字目）＋文字数 の形の名前．grow＝文字数の欄より長く入っている字も読む（地名の表の 14 番）"""
    mask, ln = bs[n], bs[n + 1]; out = []
    for i in range(min(max(ln, len(bytes(bs[:n]).rstrip(b"\0"))) if grow else ln, n)):
        on = mask >> (n - 1 - i) & 1
        if bs[i] in HCODE and on: out.append(HCODE[bs[i]]); continue
        c = CH.get(bs[i], "?")
        if on: c = DAKU.get(c, c + "゛")
        out.append(c)
    return "".join(out)


def ffstr(bs):
    """$FF 終わりの名前．$F7＝次の字に濁点，$F6＝次の字に半濁点"""
    out = []; d = None
    for b in bs:
        if b == 0xFF: break
        if b == 0xF7: d = DAKU; continue
        if b == 0xF6: d = HANDAKU; continue
        c = CH.get(b, "?")
        if d: c = d.get(c, c); d = None
        out.append(c)
    return "".join(out)


# ゲーム機の 64 色（エミュレータの画面に出る色）
RGB = ("666666002a881412a73b00a45c007e6e00406c0600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d00388700"
       "0c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8ff"
       "fbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000")
RGB = [tuple(int(RGB[i * 6 + k:i * 6 + k + 2], 16) for k in (0, 2, 4)) for i in range(64)]


def monster(r):
    """敵の表（PRG $32F8 から 23 バイト×139）の 1 行 → 強さ．こうげき・しゅび・HP・ゴールドの上位 2 ビットは 18〜21 バイト目の下位 2 ビット"""
    return {"hp": r[7] | (r[21] & 3) << 8, "atk": r[5] | (r[19] & 3) << 8, "def": r[6] | (r[20] & 3) << 8, "exp": r[1] | r[2] << 8, "g": r[4] | (r[18] & 3) << 8}
