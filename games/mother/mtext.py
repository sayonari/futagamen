"""MOTHER の文字コード ⇔ 文字（build.py と解析スクリプトが使う）．
$40〜$FF は字形の番号そのまま（CHR の最後の 4KB．$40＝$，$41〜＝A〜Z，$5B〜$5F＝0〜4，$7B〜$7F＝5〜9，$91〜＝ひらがな，$D1〜＝カタカナ）．
$06〜$3E は濁点・半濁点つきの字（名前の表の中だけで使われる．画面に出すときは字と濁点の 2 枚に分かれる）．"""
ROWS = {
    0x40: "$ABCDEFGHIJKLMNOPQRSTUVWXYZ01234",
    0x7B: "56789",
    0x87: "ぁぃぅぇぉゃゅょっ",
    0x90: "◆あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん",
    0xC0: " !?‥→▶ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン゛゜",
}
CH = {}
for base, s in ROWS.items():
    for i, c in enumerate(s): CH[base + i] = c
CH[0x70] = "."; CH[0x76] = "/"; CH[0x77] = "♪"
for i, c in enumerate("αβγπΩ"): CH[0x61 + i] = c
for i, c in enumerate("がぎぐげござじずぜぞだぢづでどぱぴぷぺぽばびぶべぼ"): CH[0x06 + i] = c
for i, c in enumerate("ガギグゲゴザジズゼゾダヂヅデドパピプペポバビブベボ"): CH[0x26 + i] = c


def dec(bs):
    out = []
    for b in bs:
        if b == 0: break
        out.append(CH.get(b, "<%02X>" % b))
    return "".join(out)


def enc(s):
    inv = {c: k for k, c in CH.items()}
    return bytes(inv[c] for c in s)
