"""ドラゴンクエストIV（日本版）の文字コードと，ROM の中の名前の表の読み取り．build.py と解析用スクリプトが使う．
名前は「長さ1バイト＋字」の並び．字の番号＝フォントの並び＋1，$3D＝次の字に濁点，$3E＝次の字に半濁点，$00＝空白．"""
ROWS = ["0123456789あいうえおか", "きくけこさしすせそたちつてとなに", "ぬねのはひふへほまみむめもやゆよ", "らりるれろわをんっゃゅょ\0\0。ア",
        "イエオカキクコサシスソタテトナニ", "ヌネノハヒフホマミムメモラルレロ", "ンャッドーじだどぶ\0\0．？！「＊", "：‥\0\0MP\0ABCDEFGH▼", "▶→"]
CH = {r * 16 + i + 1: c for r, row in enumerate(ROWS) for i, c in enumerate(row) if c != "\0"}
CH[0] = " "
DAKU = dict(zip("かきくけこさしすせそたちつてとはひふへほカキクコサシスソタテトハヒフホ", "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゴザジズゾダデドバビブボ"))
HANDAKU = dict(zip("はひふへほハヒフホ", "ぱぴぷぺぽパピプポ"))
KATA = dict(zip("りへうべぺ", "リヘウベペ"))        # ひらがなとカタカナで同じ絵を使う字


def text(bs):
    out = []; d = None
    for b in bs:
        if b == 0x3D: d = DAKU; continue
        if b == 0x3E: d = HANDAKU; continue
        if b == 0x6B and out: out[-1] = DAKU.get(out[-1], out[-1]); continue      # 仲間の名前の表だけは，濁点が後ろに付く
        if b == 0x6A and out: out[-1] = HANDAKU.get(out[-1], out[-1]); continue
        c = CH.get(b, "?")
        if d: c = d.get(c, c); d = None
        out.append(c)
    for i, c in enumerate(out):                        # となりがカタカナなら，カタカナとして扱う
        near = "".join(out[max(0, i - 1):i] + out[i + 1:i + 2])
        if c in KATA and any("ァ" <= n <= "ヶ" and n != "ー" for n in near): out[i] = KATA[c]
    return "".join(out)


def table(prg, off, n):
    """off から n 個の名前を読む → (名前の一覧, 次の位置)"""
    out = []
    for _ in range(n): ln = prg[off]; out.append(text(prg[off + 1:off + 1 + ln])); off += 1 + ln
    return out, off


NAMES = 0x2F018           # 名前の表の先頭（呪文 → 職業 → 性別 → 道具 → 場所 → 作戦 → 敵）
SPELL_SIG = bytes([0x21, 0x29, 0x1A, 0x2A, 0x19, 0x2B])      # 呪文の並びの表の中の，クリフトの先頭（スカラ，ホイミ，…）
# 呪文の並び：戦闘用（勇者 18，ほか 4 人が 12 ずつ），移動中（先頭 2 つは空き，勇者 6，ほか 4 人が 8 ずつ）
WHO = 0x405B6             # 仲間の名前（4 字ずつ．クリフトから順に 7 人）
PLACES = 0x3BE6C          # 世界地図の入口（マップ番号，X，Y）．$FF で終わり


def load(prg):
    D = {}; o = NAMES
    D["spells"], o = table(prg, o, 60)
    _, o = table(prg, o, 1); D["classes"], o = table(prg, o, 16)
    _, o = table(prg, o, 3); _, o = table(prg, o, 1); D["items"], o = table(prg, o, 0x7F)
    rest, o2 = [], o
    while True:                                        # 場所・作戦を読み飛ばして，敵の表（スライムから）へ
        t, o2 = table(prg, o2, 1); rest += t
        if t == ["スライム"]: break
        assert len(rest) < 60, rest
    D["towns"] = rest
    m, o2 = table(prg, o2, 210); D["mons"] = ["スライム"] + [x for x in m]
    q = prg.index(SPELL_SIG) - 18; s = prg[q:q + 18 + 48 + 40]
    D["battle"] = [list(s[:18])] + [list(s[18 + 12 * k:30 + 12 * k]) for k in range(4)]
    D["field"] = [list(s[68:74])] + [[x for x in s[74 + 8 * k:82 + 8 * k] if x != 0xFF] for k in range(4)]
    D["who"] = [text(prg[WHO + 4 * k:WHO + 4 * k + 4]).strip() for k in range(7)]
    q = WHO + 28; D["guest"] = [text(bytes(prg[q + 8 * r + c] for r in range(4))).strip() for c in range(8)]      # 一緒に歩く人（$C5〜$CC）は縦横が逆の並び
    D["places"] = []; o = PLACES
    while prg[o] != 0xFF: D["places"].append(list(prg[o:o + 3])); o += 3
    return D


if __name__ == "__main__":
    import os, sys
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "tools"))
    import gamelib
    D = load(gamelib.prg(gamelib.rom_bytes(gamelib.game("dq4"))))
    for k, v in D.items(): print(k, len(v), v if k not in ("items", "mons", "spells") else ["%02X%s" % (i, n) for i, n in enumerate(v)])
    for k in range(5): print([D["spells"][i] for i in D["battle"][k]], [D["spells"][i] for i in D["field"][k]])
