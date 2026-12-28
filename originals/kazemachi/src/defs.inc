; 風待ちの砦 第2版 共通の定義  GPL-3.0-or-later
.setcpu "6502"
NE = 14          ; 嵐の生き物の数
NA = 6           ; 矢
NB = 8           ; 落ちてくる物
NP = 20          ; 糸くず
NQ = 12          ; 予定表の件数
NSP = 4          ; 出現口
BK_ENEMY = 0
BK_BOSS = 1
BK_SCENE = 2
BK_MUS = 3
BK_STG = 4
M_TITLE = 0
M_STORY = 1
M_PLAY = 2
M_RESULT = 3
M_OVER = 4
M_END = 5
M_MENU = 6
BT_A = $80
BT_B = $40
BT_SEL = $20
BT_START = $10
BT_UP = 8
BT_DOWN = 4
BT_LEFT = 2
BT_RIGHT = 1
FL_CHG = 1
FL_WIND = 2
FL_FOG = 4
FL_ICE = 8
FL_WHIRL = 16
FL_LAND = 64
; 言葉で画面を選ぶ：A=日本語 か 英語
.macro LSCR ja, en
  .local @j
  lda #ja
  ldx io_lang
  beq @j
  lda #en
@j:
.endmacro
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
