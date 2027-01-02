# 1曲目: STARLIGHT SEVEN（オリジナル・入門向け）第2版 2026-12-27
#
# 設計（先に決めたこと）
#   役割   : 音楽ゲームの1曲目．疾走感．叩いて気持ちいい「食い込み」のリズム
#   調     : イ長調（最後のサビだけ全音上のロ長調へ転調）  テンポ: 160BPM（16分 = 5.6 フレーム）
#   リズムの核: 3-3-2（付点8分・付点8分・8分）．旋律・キック・伴奏の刻みで共有する
#   構成   : intro 4 / A 8（下がっていくベース）/ B 8（ハーフタイム・♭VI ♭VII の借用和音）/ C 8（サビ・4つ打ち）/ jam 4 / C2 8（全音上）/ out 4
#   進行   : A = I  V/7  vi  iii | IV  I/3  ii7  V     B = ♭VI ♭VII I I | ♭VI ♭VII V V     C = IV V iii vi | IV V I I
#   音色   : intro グロッケン → A 鋭いリード(thin) → B デューティが回る伸ばし(pwm) → C 太いリード(fat)
#            伴奏パルスは1音で和音になる高速アルペジオ（A・C）と2フレーム保持のつま弾き（B）
#            ベースは A 歯切れ(tstac) / B しゃくり(tscoop) / C 裏打ち＋三角波キック
#   聴きどころ: サビ頭の「タータタ ター」（表拍で伸ばして裏で食い込む）と，B で半分の速さに落ちてからの加速
#   ねらい: 調・テンポ・進行・リズムの型・音色・構成をはっきり変えて，曲の表情を出す

# ---------------------------------------------------------------- 伴奏の部品
def chug(root, inst, o=4):
    """3-3-2 の刻み（1音で和音）"""
    return "@%s o%d l16 q5 %s8. %s8. %s8 r8 %s8 %s8. %s " % (inst, o, root, root, root, root, root, root)

def pad(note, o=4):
    return "@pad25 o%d l1 q8 %s " % (o, note)

def strum(root, inst, o=4):
    return "@%s o%d l2 q8 %s %s " % (inst, o, root, root)

def pump(root, inst, o=4):
    """サビ: 8分の刻み（表は短く，裏は長く）"""
    return "@%s o%d l8 q4 %s q6 %s q4 %s q6 %s q4 %s q6 %s q4 %s q6 %s " % ((inst, o) + (root,) * 8)

def bass_drive(root, o, last):
    """A: 16分の推進力．最後の8分は次の根音へ寄っていく音"""
    return "@tstac o%d l16 q7 %s8 %s %s r %s %s8 %s8 %s %s %s8 l8 %s " % (o, root, root, root, root, root, root, root, root, root, last)

def bass_off(root, o, fifth):
    """C: 裏打ち（表は三角波キックに譲る）"""
    return "@tpop o%d l8 q6 r %s r %s r %s r %s " % (o, root, root, fifth, root)

# ---------------------------------------------------------------- ドラム（16 ステップ/小節）
N_A = "h.ihS.hih.ihS.hi"          # ハットに 3-3-2 のアクセント，スネアは 2・4 拍
D_A = "k..ks.k.k..ks.k."          # キックが 3-3-2
N_AF = "h.ihS.hih.SgS.tt"
D_AF = "k..ks.k.k.s.s.tl"
N_B = "h...i...S...i.h."          # ハーフタイム: スネアは3拍目だけ
D_B = "k.......s.....k."
N_C = "h.o.S.o.h.o.S.o."          # サビ: 裏にオープンハット
T_C = "q...q...q...q..."          # 三角波キックの4つ打ち
D_C = "k...s...k...s..."
N_CF = "h.o.S.o.S.g.SSSS"
T_CF = "q...q...q...t.ml"
D_CF = "k...s...s.s.sstl"
Z = "................"

def drums(pat, n, fill=None):
    return {k: pat[k] * (n - 1) + (fill or pat)[k] for k in pat}

DR_A = drums(dict(noi=N_A, dmc=D_A), 8, dict(noi=N_AF, dmc=D_AF))
DR_B = dict(noi=N_B * 7 + "h.h.h.h.S.S.....", dmc=D_B * 7 + "k...k...k.k.....")      # サビ前の1拍は伴奏が全員止まる
DR_C = drums(dict(noi=N_C, tk=T_C, dmc=D_C), 8, dict(noi=N_CF, tk=T_CF, dmc=D_CF))
DR_J = drums(dict(noi=N_C, tk=T_C, dmc=D_C), 4)
DR_I = dict(noi="y...y...y...y..." * 2 + "h.i.h.i.h.i.h.i." + "h.i.h.i.S.g.SSSS", tk=Z * 3 + "q...q...q...q.q.", dmc=Z * 3 + "........s...s.ss")
DR_O = dict(noi=N_C * 2 + "c..............." + Z, tk=T_C * 2 + "q..............." + Z, dmc=D_C + "....s...s.s.sstl" + "k..............." + Z)

# ---------------------------------------------------------------- 旋律（キー音）
INTRO_KEY = "@glock o5 l8 q8 e4 a4 >c+4< a4 | e4 a4 >e4< a4 | d4 g4 b4 g4 | ~>e1< "
INTRO_SCR = "r1 r1 r1 r2 U8 D8 r4 "

A_MEL = ("@thin o4 l8 q7 "
         "e8. a8. >c+8< b8 a8 r8 e8 | g+8. b8. >e8 ^4< r8 b8 |"
         "r8 >c+8< a4 f+8 a8 >c+4< | g+8. e8. g+8 ^4. r8 |"                  # 3小節目だけ休符から入る（3-3-2 を続けすぎない）
         "f+8. a8. >d8 f+8 e8 d8< a8 | >e8. c+8.< a8 ^4 r8 a8 |"
         "b8. >d8. f+8 e8 d8< b8 >d8< | ~>e2< r4 {l16 >e f+ g+ b<} ")                       # 駆け上がって B の頭（半音上）へつなぐ
A_SCR = "S4 r2. r1 r1 r2 r4 U8 D8 | S4 r2. r1 r1 r1 "

B_MEL = ("@pwm o5 l4 q8 "
         "~>c2< r8 a8 >f4< | ~>d2< r8 b8 >g4< | ~>e1< | @glock l8 r4 >e c+< a >c+ e4< |"
         "@pwm l4 ~>f2< r8 >c8< a4 | ~>g2< r8 >d8< b4 | [g+b]2 [b>e<]2 | @thin l8 q7 e g+ b >e< g+ b >e g+< ")
B_SCR = "r1 r1 r1 r1 | r1 r1 r1 r1 "

C_TMPL = ("@fat o5 l8 q7 "
         "f+4 e8 d8 ^8 r8 f+8 r8 | g+4 f+8 e8 ^8 r8 g+8 r8 |"
         "e8 r8 e8 g+8 ^8 e8 c+4 | c+8 <a8 ^4.> r8 r4 |"                         # 4小節目は長く着地する
         "f+4 e8 d8 ^8 e8 f+4 | g+4 f+8 e8 ^8 g+8 b4 |"
         "%s | a4 r4 K8 K8 N8 T16 Y16 ")
C_MEL = C_TMPL % "~a2 ^8 e8 c+8 e8"
C2_MEL = C_TMPL % "a4 e8 c+8 ~e2"          # 最後のサビは7小節目の伸ばす位置を変える
C_SCR = "r1 r1 r1 r2 r4 U8 D8 | r1 r1 r1 r1 "

JAM_DEMO = ("@glock o5 l8 q8 ?a ?>f+< ?e ?a ?>e< ?>f+< ?a4 | ?b ?>e< ?g+ ?b ?>f+< ?>e< ?b4 |"
            "?>c+ ?e ?f+ ?e ?c+< ?a ?>c+4< | ?b ?>e ?c+< ?b ?>e2< ")

OUT_KEY = "@fat o5 l8 q7 f+4 e8 d8 ^8 e8 f+4 | g+4 f+8 e8 ^8 g+8 b4 | @glock l4 q8 [a>c+<] e [a>e<] r | @pwm ~>a1< "
OUT_SCR = "r1 r1 r2 r4 Z4 | r1 "

# ---------------------------------------------------------------- 伴奏（和音ごと）
A_P1B = (chug('a', 'arpM') + chug('e', 'arpM') + chug('f+', 'arpm') + chug('c+', 'arpm') +
         chug('d', 'arpM') + chug('a', 'arpM') + chug('b', 'arpm7', 3) +
         "@arpsus4 o4 l16 q5 e8. e8. e8 @arpM r8 e8 e8. e ")          # 8小節目: sus4 → 後半で長3度へ解決（ベースの g+ とぶつけない）
A_P1A = pad('c+', 5) + pad('b') + pad('a') + pad('g+') + pad('f+') + pad('e') + pad('d') + pad('e')
A_TRI = (bass_drive('a', 2, 'a') + bass_drive('g+', 2, 'e') + bass_drive('f+', 2, 'f+') +
         "@tri o2 l8 q6 e4 r8 e8 g+4 b8 e8 " +                                # 4小節目はベースを疎にして息をつく
         bass_drive('d', 2, 'd') + bass_drive('c+', 2, 'c+') + bass_drive('b', 1, '>d<') +      # 小節の最後は次の根音へ寄る音（調の音だけを使う）
         "@tstac o2 l16 q7 e8 e e r e e8 @tri l8 e f+ g+ b ")

B_P1B = (strum('f', 'strM') + strum('g', 'strM') + strum('a', 'strM') + strum('a', 'stradd9') +
         strum('f', 'strM') + strum('g', 'strM') + strum('e', 'strM') + "@str7 o4 l2 q8 e r ")
B_P1A = pad('a') + pad('b') + pad('c+', 5) + pad('c+', 5) + pad('a') + pad('b') + pad('b') + "@pad25 o4 l2 q8 g+ r "
B_TRI = ("@tscoop o2 l4 q8 f2. r8 f8 | g2. r8 g8 | a1 | a2 r4 @tri l8 c+ e |"
         "@tscoop l4 f2. r8 f8 | g2. r8 g8 | e1 | @tstac l8 q7 e e e e e e r r ")

C_P1B = (pump('d', 'arpM') + pump('e', 'arpM') + pump('c+', 'arpm') + pump('f+', 'arpm') +
         pump('d', 'arpM') + pump('e', 'arpM') + pump('a', 'arpM') + pump('a', 'arpadd9'))
C_P1A = pad('f+') + pad('g+') + pad('g+') + pad('a') + pad('f+') + pad('g+') + pad('a') + pad('a')
C_TRI = (bass_off('d', 3, 'a') + bass_off('e', 3, 'b') + bass_off('c+', 3, 'g+') + bass_off('f+', 2, '>c+<') +
         bass_off('d', 3, 'a') + bass_off('e', 3, 'b') + bass_off('a', 2, '>e<') + "@tri o2 l8 q7 a4 r4 a b >c+ e< ")

# 最後のサビ: 伴奏パルスはアルペジオをやめて対旋律（旋律が伸ばす所で動く）
C2_P1B = ("@lead25 o4 l4 q7 a2 >d< a | b2 >e< b | g+2 >c+< g+ | a2 f+ r |"
          "a2 >d f+< | b2 >e g+< | >c+2 e c+< | >c+< r2. ")

J_P1B = pump('d', 'arpM') + pump('e', 'arpM') + pump('f+', 'arpm') + pump('e', 'arpM')
J_P1A = pad('f+') + pad('g+') + pad('a') + pad('g+')
J_TRI = bass_off('d', 3, 'a') + bass_off('e', 3, 'b') + bass_off('f+', 2, '>c+<') + bass_off('e', 3, 'b')

I_P1B = "@strM o4 l1 q8 a | a | @strM g | @strsus4 e "
I_P1A = pad('c+', 5) + pad('e') + pad('d') + pad('b', 3)                  # 和音の星だけでも響きが分かるよう，きらきら（I_P1B）とは別の音を伸ばす
I_TRI = "@tri o2 l1 q8 a | a | g | @tstac l8 q7 e e e e e e e e "

O_P1B = pump('d', 'arpM') + pump('e', 'arpM') + "@strM o4 l1 q8 a | @stradd9 a "
O_P1A = pad('f+') + pad('g+') + pad('a') + pad('a')
O_TRI = bass_off('d', 3, 'a') + bass_off('e', 3, 'b') + "@tri o2 l1 q8 a | @tvib a "

# ---------------------------------------------------------------- 譜面（4鍵：1=左 2=下 3=B 4=A，-=自動で鳴る．書き方は tools/songc.py の頭）
# 考え方: 旋律の上がり下がり＝列の左右．3-3-2 の型は左から右へ渡り，下りは A→B→下→左 と折り返す．同じ句は同じ指づかい
#         伸ばす音の間と小節の終わりを円盤（SELECT）に空ける．むずかしいだけ，左＋下・B＋A の同時押しと，鍵＋円盤の同時押しが出る
CHART = {
    'intro': ("1 2 3 2 | 1 2 4 2 | 1 2 3 2 | 4",) * 3,
    'A': ("1 - 4 - 2 - | 2 - 4 3 | - 2 - - 4 | 3 - 3 | - 2 - 4 - 2 - | 4 - 1 - | 2 - 4 - 3 - - | 4 - - - -",
          "1 2 4 - 2 1 | 2 3 4 3 | 4 2 - 2 4 | 3 1 3 | 1 2 3 4 - 2 - | 4 3 1 1 | 2 3 4 - 3 - 3 | 4 - - - -",
          "1 2 4 3 2 1 | 2 3 4 3 | 4 2 1 2 4 | 3 1 3 | 1 2 3 4 3 2 1 | 4 3 1 1 | 2 3 4 3 2 1 2 | 4 1 2 3 4"),
    'B': ("2 - 4 | 3 - 4 | 3 | 4 - 2 - 4 | 4 - 2 | 4 - 2 | 2 4 | 1 - 3 - 2 - 4 -",
          "2 - 4 | 3 - 4 | 3 | 4 - 2 3 4 | 4 - 2 | 4 - 2 | 13 24 | 1 - 3 - 2 - 4 -",
          "2 1 4 | 3 2 4 | 3 | 4 3 2 3 4 | 4 3 2 | 4 3 2 | 12 34 | 1 2 3 4 1 2 3 4"),
    'C': ("3 2 - 3 | 4 3 - 4 | 2 2 - - 1 | 2 - | 3 2 - - 3 | 4 3 - - 4 | 4 - - - | 4 1 - 3 - -",
          "3 2 1 3 | 4 3 2 4 | 2 2 4 - 1 | 2 - | 3 2 1 - 3 | 4 3 2 - 4 | 4 - 1 - | 4 1 - 3 - -",
          "3 2 1 3 | 4 3 2 4 | 2 2 4 2 1 | 2 1 | 3 2 1 2 3 | 4 3 2 3 4 | 4 2 1 2 | 4 1 2 3 4 2"),
    'C2': ("3 2 - 3 | 4 3 - 4 | 2 2 - - 1 | 2 - | - 2 - - 3 | 4 3 - - 4 | 4 2 - 2 | 4 1 - 3 - -",
           "3 2 1 3 | 4 3 2 4 | 2 2 4 - 1 | 2 - | 3 2 1 - 3 | 4 3 2 - 4 | 4 2 - 2 | 4 1 - 3 - -",
           "3 2 1 3 | 4 3 2 4 | 2 2 4 2 1 | 2 1 | 3 2 1 2 3 | 4 3 2 3 4 | 4 2 1 2 | 4 1 2 3 4 2"),
    'out': ("3 2 - - 3 | 4 3 - - 4 | 3 1 4 | 4",
            "3 2 1 - 3 | 4 3 2 - 4 | 3 1 24 | 4",
            "3 2 1 2 3 | 4 3 2 3 4 | 23 1 34 | 4"),
}

SONG = dict(
    chart=CHART,
    parts=[('はじめ', 4), ('Aメロ', 8), ('Bメロ', 8), ('サビ', 8), ('ジャム', 4), ('大サビ', 8), ('おわり', 4)],      # 七つの区間：名前と小節数（4拍で1）
    hat=3,
    title="STARLIGHT SEVEN", bpm=160, stage=0, kit='lab', dmc_kit='punch',
    seq="intro A B C jam C2 out",
    sections={
        'intro': dict(bars=4, key=[INTRO_KEY, INTRO_SCR], p1b=I_P1B, p1a=I_P1A, tri=I_TRI, **DR_I),
        'A': dict(bars=8, key=[A_MEL, A_SCR], p1b=A_P1B, p1a=A_P1A, tri=A_TRI, **DR_A),
        'B': dict(bars=8, key=[B_MEL, B_SCR], p1b=B_P1B, p1a=B_P1A, tri=B_TRI, **DR_B),
        'C': dict(bars=8, key=[C_MEL, C_SCR], p1b=C_P1B, p1a=C_P1A, tri=C_TRI, **DR_C),
        'jam': dict(bars=4, key=JAM_DEMO, jam=dict(beat=0, beats=15, scale="o5 a b >c+ e f+ a b", inst='glock'),
                    p1b=J_P1B, p1a=J_P1A, tri=J_TRI, **DR_J),
        'C2': dict(bars=8, transpose=2, key=[C2_MEL, C_SCR], p1b=C2_P1B, p1a=C_P1A, tri=C_TRI, **DR_C),
        'out': dict(bars=4, transpose=2, key=[OUT_KEY, OUT_SCR], p1b=O_P1B, p1a=O_P1A, tri=O_TRI, **DR_O),
    })
