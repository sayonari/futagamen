# ゲームオーバー（ジングル・止まる）— 新曲・オリジナル（2026-12-27）
#   イ短調・96BPM・4 小節．iv – V7 – i – i/♭VII – #viø – V7 – i と下がって止まる．歌の音色＋弦＋エレピ，ドラムは最後の 1 打だけ
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
CH = dict(J=['Dm7 E7', 'Am Am/G', 'F#m7-5:2 E7:2', 'Am'])
P1 = "@vox l8 q7 v15 " + J(["o5 d4 f8. e16 ^2", "o5 c4 e8. <a16 ^2", "o5 c4 <a4 b4 g+4", "o4 a1"])
P2 = "@strpad l8 q8 v12 " + J(["o4 a2 g+2", "o4 e2 e2", "o4 e2 d2", "o4 c1"])
DR = dict(noi="r.......r......." * 3 + "c...............", dmc="................" * 3 + "k...............")
SONG = dict(title="GAME OVER", bpm=96, dmc_kit='band', key='C', chords=CH, noloop=True, seq="J", roles=dict(lead='p1', sub='p2', bass='tri'),
            sections={'J': sec(CH, 'J', 4, P1, P2, ('two', 'ep', (10, 9)), 'long', DR, 0)})
