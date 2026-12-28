; 奈落の裏方　共通の定義  GPL-3.0-or-later
.setcpu "6502"
NE = 6            ; 共演者
NS = 8            ; 飛び物
NP = 12           ; 紙ふぶき・火花
NB = 5            ; 画面の帯
BK_PLAY = 0       ; $8000 側
BK_BOSS = 1
BK_MUS = 4        ; $A000 側
BK_SCR = 5
BK_BASE = 6
M_TITLE = 0
M_STORY = 1
M_PLAY = 2
M_RESULT = 3
M_OVER = 4
M_END = 5
BT_A = $80
BT_B = $40
BT_SEL = $20
BT_START = $10
BT_UP = 8
BT_DOWN = 4
BT_LEFT = 2
BT_RIGHT = 1
GND = 176
; 役者の状態
H_NORM = 0
H_SLASH = 1
H_MIEW = 2
H_MIEH = 3
H_MIEP = 4
H_HURT = 5
H_DOWN = 6
H_GAG = 7
H_CHG = 8
H_THROW = 9
H_AUTO = 10
; 裏方の道具
Q_LIFT = 1
Q_BON = 2
Q_LIGHT = 3
Q_SNOW = 4
Q_TSUKE = 5
Q_DRUM = 6
Q_WIRE = 7
.macro BANK8 n
  lda #6
  sta bsel
  sta $8000
  lda n
  sta cur8
  sta $8001
.endmacro
.macro BANKA n
  lda #7
  sta bsel
  sta $8000
  lda n
  sta curA
  sta $8001
.endmacro
.macro BRA lbl
  clv
  bvc lbl
.endmacro
.macro SFX n
  lda #n
  jsr sfx
.endmacro
