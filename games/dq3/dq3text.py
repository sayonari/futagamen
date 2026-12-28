"""ドラゴンクエストIII の文字コード（＝窓に出すタイル番号）と，名前の表の読み取り．build.py と解析用スクリプトが使う．"""
ROWS = ["\0" + "0123456789あいうえお", "かきくけこさしすせそたちつてとな", "にぬねのはひふへほまみむめもやゆ", "よらりるれろわをんっゃゅょアイオ",
        "カキクコサシスタテトナソヌハヒフ", "ホマミムメモラルレロンエニネノャ", "ッ\0\0LMPV×。.゛゜\0\0？！", "「＊▶▼：‥\0\0\0\0\0\0\0\0\0ー",
        "\0\0\0\0→ABCDEFGH"]
CH = {r * 16 + i: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
CH.update({0x62: "ど", 0x80: "じ", 0x81: "だ", 0x82: "ぶ", 0x83: "ド", 0x00: " "})
INV = {c: i for i, c in CH.items()}
# 半濁点つきの字は別の番号を持ち（絵は元の字と同じ），濁点の位置の印が立っていると半濁点が付く：$A8 ぽ，$CD パ，$CE ピ，$CF プ
HCODE = {0xA8: "ぽ", 0xCD: "パ", 0xCE: "ピ", 0xCF: "プ"}
DAKU = dict(zip("かきくけこさしすせそたちつてとはひふへほカキクコサシスソタテトハヒフホ", "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゴザジズゾダデドバビブボ"))
HANDAKU = dict(zip("はひふへほハヒフホ", "ぱぴぷぺぽパピプポ"))
KATA = {"へ": "ヘ", "り": "リ", "べ": "ベ", "ぺ": "ペ"}


def fixed(bs, n):
    """n 文字（$00 詰め）＋濁点の位置（上位ビットが 1 文字目）＋文字数 の形の名前"""
    mask, ln = bs[n], bs[n + 1]; out = []
    for i in range(min(ln, n)):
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
