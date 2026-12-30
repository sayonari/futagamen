"""ロックマン6 の ROM 内の表の引き方（build.py と解析スクリプトの両方から使う．エミュレータは要らない）．
番地は NOTES.md の「ROM 内の表」を参照．"""
B37 = 0x37 * 0x2000          # 絵の組の表（$8000 から4バイトずつ）と，色の組の表（$9000＝下位，$9100＝上位）があるバンク
B38 = 0x38 * 0x2000          # ポーズ画面とロックマンの処理があるバンク
B3F = 0x3F * 0x2000          # 固定バンク（$E000〜）
FORM_SET = B38 + 0x16C7      # $96C7：合体（0 ふつう，1 ジェット，2 パワー）ごとの絵の組の番号
FORM_PAL = B38 + 0x16CA      # $96CA：合体ごとの色の組の番号（$AE に入る）
FORM_CHARGE = B38 + 0x1614   # $9614：合体ごとのチャージの上限（$6AB に入る）
WEAPON_SET = B3F + 0x170C    # $F70C：武器ごとの絵の組の番号
WEAPON_PAL = B38 + 0x162F    # $962F：武器ごとの色の組の番号（$AE に入る）
PAUSE_CALL = bytes([0x20, 0x95, 0x8E])   # JSR $8E95（ロックマンの毎コマの共通処理．先頭でポーズ画面の START 判定をする）
N_WEAPON = 10                # $699 の値：0 P，1 YS，2 WS，3 BA，4 FB，5 PB，6 KC，7 ST，8 CF，9 BEAT


def fixed(prg):
    """固定バンクの表（WEAPON_SET，FORT_TABLE，PW_…，倒した印）を引くための PRG．米国版は，中身は同じで4バイト手前にあるので，その分ずらす"""
    return prg if prg[PW_COLS:PW_COLS + 2] == bytes([0x3C, 0x4C]) else bytes(4) + prg


def chr_set(prg, s):
    """絵の組 s → (PPU の番地, 枚数, 中身)．ゲームの読み込み処理 $C95C と同じ引き方：[枚数, 送り先÷16, 元÷16 の下位, 上位1ビット＋バンク×2＋PPU $1000 の印]"""
    n, d, lo, b3 = prg[B37 + s * 4:B37 + s * 4 + 4]
    ppu = (0x1000 if b3 & 0x80 else 0) | d << 4
    off = ((b3 & 0x7E) >> 1) * 0x2000 + ((b3 & 1) << 12 | lo << 4)
    return ppu, n, prg[off:off + n * 16]


def pal_set(prg, i):
    """色の組 i → ($360 からの位置, 色の並び)．ゲームの処理 $C9EF と同じ：ビット6＝前に $0F を置く，ビット7＝終わり"""
    q = prg[B37 + 0x1000 + i] | prg[B37 + 0x1100 + i] << 8
    o = B37 + q - 0x8000; x = prg[o]; out = []; j = 1
    while True:
        v = prg[o + j]; j += 1
        if v & 0x40: out.append(0x0F)
        out.append(v & 0x3F)
        if v & 0x80: break
    return x, out


def choice(prg, k):
    """下画面の選択肢 k（0〜9＝武器，10＝ジェット，11＝パワー）→ 合体の番号，武器番号，絵の組の番号の並び，色の組の番号，色（$372，$373），チャージの上限"""
    form = k - 9 if k >= N_WEAPON else 0; w = 0 if k >= N_WEAPON else k
    sets = [prg[FORM_SET + form]] + ([fixed(prg)[WEAPON_SET + w]] if w else [])
    pid = prg[WEAPON_PAL + w] if w else prg[FORM_PAL + form]
    x, cols = pal_set(prg, pid)
    assert x == 0x10 and cols[:2] == [0x0F, 0x0F] and len(cols) >= 4, "色の組が想定と違う"
    for s in sets:
        ppu, n, data = chr_set(prg, s); assert 0x1000 <= ppu and ppu + n * 16 <= 0x1800 and n, "絵の組が想定と違う"
    return {"form": form, "weapon": w, "sets": sets, "palId": pid, "pal": cols[2:4], "charge": prg[FORM_CHARGE + form]}


def expect_chr(prg, k):
    """選択肢 k にしたとき PPU $1000〜$17FF（ロックマンと武器の絵 128 枚）に入っているはずの中身"""
    page = bytearray(0x800)
    for s in choice(prg, k)["sets"]:
        ppu, n, data = chr_set(prg, s); page[ppu - 0x1000:ppu - 0x1000 + n * 16] = data
    return bytes(page)


def pause_pcs(prg):
    """ロックマンの処理が「ポーズ画面を開ける場所」で止まっているときの再開番地（JSR $8E95 の直後）の一覧"""
    out = []; o = B38 - 1
    while True:
        o = prg.find(PAUSE_CALL, o + 1)
        if o < 0 or o >= B38 + 0x2000: break
        out.append(0x8000 + o - B38 + 3)
    assert len(out) == 14, "ポーズ画面の判定の呼び出しが想定の数と違う（%d）" % len(out)
    return out


# ---- ボスのダメージ表 ----
BOSS8_PTR = 0x31 * 0x2000 + 0x1A35   # バンク $31 の $9A35（下位×8），$9A3D（上位×8）：ボス8体それぞれの16バイトの表（弾の種類＝ダメージコードの上位4ビットで引く）
FORT_TABLE = B3F + 0x0FE4            # $EFE4：後半ステージのボスの表（弾の種類×8＋ステージ番号−8）
CLASS = [1, 5, 6, 7, 8, 9, 0xA, 0xB, 0xC]   # 武器番号 0〜8 → 弾の種類（弾の枠の $583 の上位4ビット．実測）．種類 1（バスター）は弾の下位4ビットがそのままダメージ


def boss_damage(prg):
    """[ステージ番号 0〜15][武器番号 0〜8] → 1発で減る体力．バスターは溜めなしの 1"""
    out = []; fx = fixed(prg)
    for st in range(8):
        p = prg[BOSS8_PTR + st] | prg[BOSS8_PTR + 8 + st] << 8
        row = prg[0x31 * 0x2000 + p - 0x8000:][:16]
        assert p == 0x9A45 + 16 * st and row[1] == 0xFF, "ボスのダメージ表が想定の場所にない"
        out.append([1] + [row[c] & 15 for c in CLASS[1:]])
    for st in range(8, 16):
        out.append([1] + [fx[FORT_TABLE + c * 8 + st - 8] & 15 for c in CLASS[1:]])
    return out


# ---- パスワード（ゲームの作成処理 $F477〜 と同じ表）----
PW_BASE = B3F + 0x1583     # $F583：形（0〜3）ごとの表の位置
PW_MARK_X = B3F + 0x158B   # $F58B：形の目印の点の横位置
PW_MARK_Y = B3F + 0x158F   # $F58F：同じく縦位置
PW_IDX = B3F + 0x1593      # $F593＋位置：マス（0〜35）→ どのバイト（$692〜$695）の点か（$FF＝使わない）
PW_VAL = B3F + 0x1623      # $F623＋位置：マス → そのバイトの値
PW_COLS = B3F + 0x1567     # $F567：列（1〜6）の横位置
PW_ROWS = B3F + 0x156D     # $F56D：段（A〜F）の縦位置


def pw_tables(prg):
    """app.js に渡す形：形 v（ビット0＝エネルギーバランサー，ビット1＝ゲームが乱数で選ぶ）ごとに mark（目印のマス），idx[36]，val[36]"""
    prg = fixed(prg); cols = list(prg[PW_COLS:PW_COLS + 6]); rows = list(prg[PW_ROWS:PW_ROWS + 6]); out = []
    assert cols == [0x3C + 16 * i for i in range(6)] and rows == [0x33 + 16 * i for i in range(6)], "パスワードの位置の表が想定と違う"
    for v in range(4):
        b = prg[PW_BASE + v]
        out.append({"mark": rows.index(prg[PW_MARK_Y + v]) * 6 + cols.index(prg[PW_MARK_X + v]),
                    "idx": list(prg[PW_IDX + b:PW_IDX + b + 36]), "val": list(prg[PW_VAL + b:PW_VAL + b + 36])})
    return out


def pw_model(prg, flags, bal, rnd):
    """flags＝$692〜$695 の4バイト，bal＝$696（0/1），rnd＝ゲームが選ぶ乱数のビット（0/1）→ 点のマス番号の集合（段×6＋列）．app.js の pwCells と同じ"""
    t = pw_tables(prg)[(rnd << 1) | (bal & 1)]; out = {t["mark"]}
    for x in range(4):
        for y in range(35, -1, -1):
            if t["idx"][y] == x and t["val"][y] == flags[x]: out.add(y); break
    return out


# ---- 倒した印・入手する武器・文字板（app.js の GAME.bosses／GAME.plates と同じ内容．build.py が照合する）----
def stage_flags(prg):
    """ステージ番号 0〜7 → [倒した印が $692 から何バイト目か, ビット]（ゲームの処理 $F533 が引く表 $F6B3／$F6BB）"""
    prg = fixed(prg); return [[prg[B3F + 0x16B3 + y], prg[B3F + 0x16BB + y]] for y in range(8)]


def stage_weapons(prg):
    """ステージ番号 0〜7 → そのボスを倒した印で持たされる武器番号（パスワード入力後の処理 バンク $3B $9A45〜 が引く表 $BA79／$BA85／$BA91）"""
    t = 0x3B * 0x2000 + 0x1A79; out = []
    for b, m in stage_flags(prg):
        y = [i for i in range(12) if prg[t + i] == b and prg[t + 12 + i] == m]
        assert len(y) == 1, "武器の入手の表が想定と違う"
        out.append(prg[t + 24 + y[0]])
    return out


def plate_bytes(prg):
    """文字板 B・E・A・T の印（ビット2）が $692 から何バイト目にあるか（ポーズ画面の表示 $92F2〜 が引く表 $937D）"""
    return list(prg[B38 + 0x137D:B38 + 0x1381])
