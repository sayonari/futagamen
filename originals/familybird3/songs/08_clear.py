# ステージクリアのジングル（HOSHI HITOTSU）— 新曲・オリジナル 2026-12-27
#
# 設計
#   場面   : ステージクリア．ゲーム側は 150 フレーム（2.5 秒）で次へ進むので，2小節（144 フレーム）に収める
#   調     : 変ロ長調（タイトルのサビと同じ調）
#   テンポ : 1拍 18 フレーム（200BPM）
#   和音   : 1小節目は 1拍ごとに上がる（ii7–iii7–IVM7–V），旋律は各拍を16分先取りする．2小節目は iv6–V7–I（サブドミナントマイナーの終止）
#   声部   : パルス1・2 = ブラスの3度重ね，MMC5 2声 = 内声，三角波 = ベース，DPCM = キック・スネア・タム
#   高速アルペジオ: 使わない
from common import *

CH = dict(J=['Dm7 Em7 FM7 G', 'Fm6:1 G7:1 C:2'])
MEL = "@brass o4 l8 q7 v15 a8 a16 >d16 ^8 <b16 >e16 ^8 c16 f16 ^8 g8< | >d8. f16 ^8 d8 q8 g2< "
HAR = "@brass o4 l8 q7 v12 f8 f16 a16 ^8 g16 b16 ^8 a16 >c16 ^8 d8< | a-8. b16 ^8 b8 q8 >e2< "
R = ['pulse', ['X4 ', 'X4 ', 'X2 ']]

SONG = dict(
    title="HOSHI HITOTSU", name='clear', fpb=18, dmc_kit='band', noloop=True,
    seq="J", roles=dict(lead='p1', sub='p2', bass='tri'), key='Bb', chords=CH,
    design=dict(scene='ステージクリア（1回だけ鳴る）', mood='やった！', key='変ロ長調', feel='16分の食いで駆け上がり → 長い主和音',
                entry='いきなり全員', mod='なし（iv6 は借用）', drums='スネアのロール → キメに合わせたキックとクラッシュ', lead='ブラス風パルスの3度重ね',
                diff='最短（2小節）．1拍ごとに和音が変わる', idioms='1拍ごとの和音，16分の食い，iv6–V7–I'),
    sections={'J': sec(CH, 'J', 2, MEL, HAR, (R, 'cut', (12, 11)), ['drive', R[1]], dict(noi="c.h.h.h.h.h.RRRR" + "c..c....c.......", dmc="k...s..k.k..s.ss" + "k..k....k......."), -2)})
