; ===== ハードウェア定義 =====
PPUCTRL   = $2000
PPUMASK   = $2001
PPUSTATUS = $2002
OAMADDR   = $2003
PPUSCROLL = $2005
PPUADDR   = $2006
PPUDATA   = $2007
OAMDMA    = $4014
APUSTATUS = $4015
JOY1      = $4016
APUFRAME  = $4017

M5_PRGMODE = $5100
M5_CHRMODE = $5101
M5_RAMPROT1= $5102
M5_RAMPROT2= $5103
M5_EXMODE  = $5104     ; 0/1=拡張属性, 2=RAM, 3=読み取り専用
M5_NTMAP   = $5105
M5_PRGRAM  = $5113
M5_PRG8    = $5114     ; $8000
M5_PRGA    = $5115     ; $A000
M5_PRGC    = $5116     ; $C000
M5_PRGE    = $5117     ; $E000
M5_CHRSPR  = $5120     ; $5120-$5127 スプライト用 1KB x8
M5_CHRBG   = $5128     ; $5128-$512B BG 用 (ExGrafix 中は未使用)
M5_CHRHI   = $5130
M5_VSPLIT  = $5200
M5_IRQLINE = $5203
M5_IRQSTAT = $5204
M5_MULA    = $5205
M5_MULB    = $5206
M5_EXRAM   = $5C00

OAM       = $0200

; 下画面との受け渡し (スタックの底．使っているのは $01FF から下の数十バイトだけ)
io_sig    = $0100     ; "FB3D"
tk_flap   = $0104     ; 触った回数 (下画面が +1 する): はばたく
tk_dash   = $0105     ;   スターダッシュ
tk_start  = $0106     ;   START
tk_notec  = $0107     ;   五線譜の音を鳴らす
tk_note   = $0108     ; 鳴らす音 (0-7)
tk_nstg   = $0109     ; どの面の音階か (0-4)
tk_lang   = $010A     ; 頼み: 1=日本語 2=英語 (読んだら 0 に戻す)
tk_easy   = $010B     ; 頼み: 1=ふつう 2=やさしい
tk_go     = $010C     ; 頼み: 題名・ゲームオーバーから n 面 (1-5) を始める
sn_flap   = $010D
sn_dash   = $010E
sn_start  = $010F
sn_note   = $0110
lang      = $0111     ; 0=日本語 1=英語
easy      = $0112     ; 1=やさしい (ハート 5，すき間 +2 行，ゆっくり)
io_notes  = $0113     ; この面で取ったおんぷの数
io_ring   = $0114     ; 取ったおんぷの高さ (0-7) x 8 の輪
gq        = $011C     ; これから出る関門の上下 (gate_delta の番号) x 8．下画面が先の地形を描くために先に決めておく
gq_h      = $0124
trng      = $0126     ; 洞くつのうねりだけに使う乱数 (2 バイト)．下画面が同じ計算で先を描く
io_dead   = $0125     ; やられた回数 (この電源で)

; ボタン
PAD_A      = $80
PAD_B      = $40
PAD_SELECT = $20
PAD_START  = $10
PAD_UP     = $08
PAD_DOWN   = $04
PAD_LEFT   = $02
PAD_RIGHT  = $01

; PRG バンク割り当て (8KB 単位)
BANK_GAME   = 0     ; $8000 ゲーム本体
BANK_SCENE  = 1     ; $8000 タイトル・幕間・エンディング
BANK_SND    = 2     ; $8000 サウンドドライバ本体と音色表 (snd_frame の間だけ出す)
BANK_STAGE  = 3     ; $A000 ステージのグラフィック表
BANK_FIXC   = 14
BANK_FIXE   = 15

MASK_ON   = $18     ; BG+スプライト表示, 左端 8px は隠す
MASK_ONL  = $1E     ; 左端も表示 (一枚絵用)

MAXBAND   = 16
