# ステージクリア（ジングル・止まる）— 新曲・オリジナル（2026-12-27）
#   ハ長調・160BPM・4 小節．IVM7 – V/IV – iii7 – VI7 – ii7 – V7 – I と半小節ずつ進んで止まる．金管 2 声＋カッティング＋タムのフィル
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import *
CH = dict(J=['FM7 G/F', 'Em7 A7', 'Dm7 G7', 'C:1 N.C.:3'])
P1 = "@brass l8 q7 v15 " + J(["o5 e4 c8. d16 ^4 <b4", "o5 d4 <b8. >c+16 ^4 e4", "o5 f4 d8. f16 ^4 d4", "o5 e4 r2."])
P2 = "@brass l8 q7 v12 " + J(["o5 c4 <a8. b16 ^4 g4", "o4 b4 g8. a16 ^4 >c+4", "o5 d4 <a8. >d16 ^4 <b4", "o5 c4 r2."])
R = ['cut', 'cut', 'cut', ['X4 ', 'r2. ']]
DR = dict(noi="c..h..h.c..h..h." * 2 + "c.h.h.h.RRRRRRRR" + "c...............", dmc="k..k..s.k..k..s." * 2 + "k...k...s.tmtmll" + "k...............")
SONG = dict(title="STAGE CLEAR", bpm=160, dmc_kit='band', key='C', chords=CH, noloop=True, seq="J", roles=dict(lead='p1', sub='p2', bass='tri'),
            sections={'J': sec(CH, 'J', 4, P1, P2, (R, 'cut', (12, 11)), ['drive', 'drive', 'drive', ['X4 ', 'r2. ']], DR, 0)})
