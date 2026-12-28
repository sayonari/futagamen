# ゲームオーバーのジングル（MATA ASHITA）— 新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : やられたとき．責めずに「また明日」と言う感じ．しょんぼり → 少しだけ明るく終わる
#   調     : 変ロ長調（サブドミナントマイナーとディミニッシュで陰らせる）
#   テンポ : 1拍 26 フレーム（139BPM）．4小節 ≒ 6.9 秒
#   和音   : IVM7–iv6 | I/III–♭iii°7 | ii7–V7sus4 | Iadd9（ベースが ファ→ファ→ミ→ミ♭→レ→ソ→ド と下がる）
#   声部   : パルス1 = ピアノ風の旋律，パルス2 = ストリングス風の白玉（iv6 の6度，dim の音をなぞる），MMC5 2声 = 内声の白玉，三角波 = ベース．ドラムなし
#   高速アルペジオ: 使わない
from common import *

CH = dict(J=['FM7 Fm6', 'C/E Ebdim7', 'Dm7 G7sus4', 'Cadd9'])
MEL = "@piano o4 l8 q8 v15 >e4. c8 d4 <a-4 | g4. >c8 <a2 | f8 a8 >d4 c4 <g4 | >e1< "
PAD = "@strpad o4 l8 q8 v11 a2 >d2< | g2 g-2 | f2 f2 | g1 "

SONG = dict(
    title="MATA ASHITA", name='gameover', fpb=26, noloop=True,
    seq="J", roles=dict(lead='p1', sub='p2', bass='tri'), key='Bb', chords=CH,
    design=dict(scene='ゲームオーバー（1回だけ鳴る）', mood='しょんぼり → また明日', key='変ロ長調', feel='ゆったりした4分',
                entry='旋律と和音が同時', mod='なし（iv6 と ♭iii°7 は借用・経過）', drums='なし', lead='ピアノ風のパルス（減衰する音）',
                diff='ドラムなし・減衰音だけ', idioms='サブドミナントマイナー（iv6），経過ディミニッシュ，下がるベース，add9 で終わる'),
    sections={'J': sec(CH, 'J', 4, MEL, PAD, ('two', 'ep', (10, 9)), 'whole', None, -2)})
