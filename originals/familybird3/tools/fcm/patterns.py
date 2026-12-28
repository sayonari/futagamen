#!/usr/bin/env python3
"""ジャンル別のドラム／ベース型のひな形（1小節単位）．曲を書き始めるときの出発点．そのまま全小節に並べない（4小節目・8小節目は崩す）．

ドラムはステップ記法（文字の意味は instruments.DEFAULT_KIT）．steps = 1小節の分割数．
ベースは MML のひな形で，R=根音 T=3度 F=5度 S=7度(6度) O=根音のオクターブ上 A=次の根音へ寄る音 を fill() で音名に置き換える．
拍位置は一般的な型をもとにこの研究室で決めたもの（ネット調査で拍位置まで裏が取れたのはワルツ・ハーフタイム・4つ打ち・シャッフルのみ）．
"""

GENRES = {
    'rock8': dict(desc='ロックの8ビート．キック 1・3拍（＋3拍裏），スネア 2・4拍', bpm=(120, 170), swing=0.5, beats=4, steps=16,
                  noi='h.h.S.h.h.h.S.h.', tk='', dmc='k.......k.k.....',
                  fill=dict(noi='h.h.S.h.S.S.SSSS', dmc='k.......k...t.l.'),
                  bass='@tri l8 q6 R R R R R R R A', kit='std'),
    'drive332': dict(desc='3-3-2 の疾走．キックとハットのアクセントを付点8分・付点8分・8分に置く', bpm=(140, 180), swing=0.5, beats=4, steps=16,
                     noi='h.ihS.hih.ihS.hi', tk='', dmc='k..ks.k.k..ks.k.',
                     fill=dict(noi='h.ihS.hih.SgS.tt', dmc='k..ks.k.k.s.s.tl'),
                     bass='@tstac l16 q7 R8 R R r R R8 R8 R R R8 l8 A', kit='punch'),
    'four': dict(desc='4つ打ち．表は三角波キック，ベースは裏だけ，裏拍に開いたハット', bpm=(120, 150), swing=0.5, beats=4, steps=16,
                 noi='h.o.S.o.h.o.S.o.', tk='q...q...q...q...', dmc='....s.......s...',
                 fill=dict(noi='h.o.S.o.S.g.SSSS', tk='q...q...q...t.ml', dmc='....s...s.s.sstl'),
                 bass='@tpop l8 q6 r R r R r F r R', kit='punch'),
    'half': dict(desc='ハーフタイム．スネアは3拍目だけ．ベースは長く伸ばす（同じテンポで半分の速さに感じる）', bpm=(120, 180), swing=0.5, beats=4, steps=16,
                 noi='h...i...S...i.h.', tk='', dmc='k.......s.....k.',
                 fill=dict(noi='h.h.h.h.S.S.SSSS', dmc='k...k...k.k.kkkk'),
                 bass='@tscoop l4 q8 R2. r8 R8', kit='std'),
    'funk16': dict(desc='16ビートのファンク．16分の裏にキック，ゴーストノート，ベースは休符で跳ねる', bpm=(96, 126), swing=0.5, beats=4, steps=16,
                   noi='h.hgS.hgh.hgS.ho', tk='', dmc='k..k..k...k.....',
                   fill=dict(noi='h.hgS.hgS.g.SgSS', dmc='k..k..k...k.t.l.'),
                   bass='@tpop l16 q5 R8 r R r8 O r r R T8 F8 A8', kit='punch'),
    'shuffle': dict(desc='シャッフル（8分を跳ねる）．ハットが跳ね，スネア 2・4拍．swing 0.62〜0.667 で使う', bpm=(100, 150), swing=0.64, beats=4, steps=8,
                    noi='hiSihiSi', tk='', dmc='k..kk...',
                    fill=dict(noi='hiSiSgSS', dmc='k..ks.tl'),
                    bass='@tri l4 q7 R T F A', kit='soft'),
    'swing': dict(desc='ジャズのスウィング．ライド「チーン・チッキ」，2・4拍にリム，ベースは4分で歩く', bpm=(110, 180), swing=0.667, beats=4, steps=8,
                  noi='r.rxr.rx', tk='', dmc='k.......',
                  fill=dict(noi='r.rxS.SS', dmc='k...s.t.'),
                  bass='@tri l4 q7 R T F A', kit='soft'),
    'bossa': dict(desc='ボサノバ風．リムが 3-3-4-3-3 に散る，シェイカーの8分，ベースは根音と5度', bpm=(110, 140), swing=0.5, beats=4, steps=16,
                  noi='a.axa.a.a.xaa.xa', tk='', dmc='k.....k.k.....k.',
                  fill=dict(noi='a.axa.a.x.x.x.xx', dmc='k.....k.k...t.l.'),
                  bass='@tri l8 q7 R4. F R4. F', kit='latin'),
    'samba': dict(desc='サンバ風．キックが「ドッ・ドド」，16分のシェイカー，高低のタム', bpm=(100, 130), swing=0.5, beats=4, steps=16,
                  noi='aaaaaaaaaaaaaaaa', tk='', dmc='k..kk..kk..kk..k',
                  fill=dict(noi='aaaaSaaSaSaSSSSS', dmc='k..kt.tlk..kt.ll'),
                  bass='@tstac l16 q7 R8. F R8. F R8. F R8 A8', kit='latin'),
    'march': dict(desc='マーチ．小太鼓のロール（16分とゴースト），キックは 1・3拍，ベースは根音と5度の交互', bpm=(108, 132), swing=0.5, beats=4, steps=16,
                  noi='S.ggS.ggS.ggSgSg', tk='q.......q.......', dmc='',
                  fill=dict(noi='S.ggS.ggSSSSSSSS', tk='q.......q...t.l.'),
                  bass='@tri l4 q5 R F R F', kit='std'),
    'waltz': dict(desc='ワルツ（3拍子）．1拍目に低音とキック，2・3拍目は軽く', bpm=(84, 180), swing=0.5, beats=3, steps=12,
                  noi='....i...i...', tk='q...........', dmc='',
                  fill=dict(noi='....S...S.SS', tk='q...........'),
                  bass='@tri l4 q6 R r r', kit='soft'),
    'ballad12': dict(desc='12/8 のバラード（1拍を3つに割る）．steps=12 で4拍子のまま書く', bpm=(60, 90), swing=0.5, beats=4, steps=12,
                     noi='hiihiihiihii', tk='', dmc='k.....s.....',
                     fill=dict(noi='hiihiiSiiSSS', dmc='k.....s..t.l'),
                     bass='@tri l4 q8 R2 F4 A4', kit='soft'),
    'break': dict(desc='ブレイクビーツ寄り．キックとスネアが食い合う（2拍裏のスネア，3拍裏のキック）', bpm=(130, 175), swing=0.5, beats=4, steps=16,
                  noi='h.h.S.hSh.h.S.h.', tk='', dmc='k.....k...k..k..',
                  fill=dict(noi='h.h.S.hSS.SSS.SS', dmc='k.....k...k.tltl'),
                  bass='@tstac l16 q7 R8 r R r8 R8 r R R r R8 A8', kit='punch'),
    'matsuri': dict(desc='祭り囃子風．「ドン・ドン・ドドン」の太鼓，チャンチキ（金属音），陽音階の旋律と合わせる', bpm=(100, 140), swing=0.58, beats=4, steps=8,
                    noi='b.bbb.bb', tk='l...l.ll', dmc='',
                    fill=dict(noi='bbbbb.b.', tk='l.l.llll'),
                    bass='@tri l2 q6 R F', kit='std'),
}

# ---- 2010年代後半以降のアニソン／アイドル曲向け（band キット: DPCM に k s t m l，ノイズに H h i e o g R c）
GENRES.update({
    'idol4': dict(desc='速いアイドル曲のサビ．4つ打ち寄り＋裏に開いたハット．3拍目の16分前のキックは旋律の「食い」に合わせる', bpm=(170, 195), swing=0.5, beats=4, steps=16,
                  noi='h.o.h.o.h.o.h.o.', tk='', dmc='k...s..k..k.s...', fill=dict(noi='h.o.h.o.........', dmc='k...s..kssttmmll'),
                  bass='@tri l8 q7 R R R R R R R O', kit='band'),
    'twobeat': dict(desc='2ビート（8分ごとにキックとスネアが交代）．最後のサビなど一番速く聞かせたい所に', bpm=(170, 200), swing=0.5, beats=4, steps=16,
                    noi='h.h.h.h.h.h.h.h.', tk='', dmc='k.s.k.s.k.s.k.s.', fill=dict(noi='h.h.h.h.h.h.RRRR', dmc='k.s.k.s.k.s.tmll'),
                    bass='@tri l8 q7 R R R R R R R O', kit='band'),
    'talk16': dict(desc='早口の Aメロ用．スネアは3拍目だけ，16分ハットに強弱，ゴースト', bpm=(160, 195), swing=0.5, beats=4, steps=16,
                   noi='H.hgh.hiH.hgh.hi', tk='', dmc='k.....k.s..k....', fill=dict(noi='H.hgh.hic...RRH.', dmc='k.....k.s.sss.ml'),
                   bass='@tri l16 q7 R8. R8. R8 ^8 R8 r8 R8', kit='band'),
    'tomhalf': dict(desc='Bメロ用．タム回しのハーフタイム（半開きのハット）', bpm=(150, 195), swing=0.5, beats=4, steps=16,
                    noi='e.......e.......', tk='', dmc='k.....t.s...m.l.', fill=dict(noi='RRRRRRRRRRRRRRRR', dmc='k...k...k.k.k.k.'),
                    bass='@tri l4 q8 R2. r8 R8', kit='band'),
    'funk16s': dict(desc='跳ねる16分のファンク（swing_unit=16）．2・4拍のスネア，16分の裏のキック，ゴースト多め，半開きのハット', bpm=(100, 125), swing=0.6, beats=4, steps=16,
                    noi='H.hgh.hgH.hih.eg', tk='', dmc='k..ks....kk.s...', fill=dict(noi='H.hgh.hgc.......', dmc='k..ks...k.s.tmll'),
                    bass='@tstac l16 q7 R8 r R r R r8 R8 r R F8 S8', kit='band', swing_unit=16),
})
# 速いフィルの型（1小節．DPCM のステップ記法．スネア → タム高 → 中 → 低．フィルの間はハットを抜く）
FILLS = {
    'half':   'k...s...ssttmmll',     # 後半2拍
    'beat':   'k...s..k..k.tmll',     # 最後の1拍だけ
    'run':    'sstmsstmsstmllll',     # 1小節ぜんぶ
    'kick2':  'k...s...k.kksstl',     # キックの2連打から
    'stop':   'k...s...k.s.....',     # 叩いて止まる（キメのあとの全休止へ）
}

# 和音の種類ごとの構成音（根音からの半音）．bass のひな形を音名にするときに使う
QUALITY = {'M': (4, 7, 9), 'm': (3, 7, 10), '7': (4, 7, 10), 'm7': (3, 7, 10), 'M7': (4, 7, 11), 'sus4': (5, 7, 10), 'dim': (3, 6, 9)}
NAMES = ['c', 'c+', 'd', 'e-', 'e', 'f', 'f+', 'g', 'a-', 'a', 'b-', 'b']


def note(midi, base_oct, length=''):
    """MIDI 番号 → base_oct を基準にした MML（> < つき．長さは音名の直後に入れる）"""
    o = midi // 12 - 1
    s = NAMES[midi % 12]
    d = o - base_oct
    return ('>' * d if d > 0 else '<' * -d) + s + length + ('<' * d if d > 0 else '>' * -d)


def fill(template, root, quality='M', nxt=None, octave=2):
    """ベースのひな形を音名にする．root, nxt = MIDI 番号（根音・次の小節の根音）"""
    t3, t5, t7 = QUALITY[quality]
    nxt = root if nxt is None else nxt
    appr = nxt - 1 if nxt > root else nxt + 1 if nxt < root else root + t5      # 次の根音へ半音で寄る（同じ根音なら5度）
    m = {'R': root, 'T': root + t3, 'F': root + t5, 'S': root + t7, 'O': root + 12, 'A': appr}
    out = 'o%d ' % octave
    i = 0
    while i < len(template):
        ch = template[i]
        i += 1
        if ch in m:
            j = i
            while j < len(template) and (template[j].isdigit() or template[j] == '.'):
                j += 1
            out += note(m[ch], octave, template[i:j])
            i = j
        else:
            out += ch
    return out + ' '


def drums(genre, bars, fill_every=4):
    """bars 小節ぶんのドラム（fill_every 小節ごとにフィル）"""
    g = GENRES[genre]
    out = {}
    for k in ('noi', 'tk', 'dmc'):
        if not g[k]:
            continue
        s = ''
        for b in range(bars):
            s += g['fill'].get(k, g[k]) if (b + 1) % fill_every == 0 else g[k]
        out[k] = s
    return out


if __name__ == '__main__':
    for k, g in GENRES.items():
        print('%-9s %s' % (k, g['desc']))
