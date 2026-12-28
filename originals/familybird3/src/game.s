; =====================================================================
; game.s : ゲーム本体 (バンク 0, $8000-)
; =====================================================================

PX          = 72        ; 自機の画面 X (固定)
NOBJ        = 12
NFAR        = 8
HEART_MAX   = 5
GAUGE_MAX   = 8
DASH_COST   = 4
DASH_TIME   = 48
INV_TIME    = 90

; オブジェクト種別
OT_NONE   = 0
OT_NOTE   = 1
OT_STAR   = 2
OT_HEART  = 3
OT_GATE   = 4           ; 見えない通過判定
OT_MOYA   = 5
OT_SPIKE  = 6
OT_COMET  = 7
OT_BULLET = 8
OT_PUFF   = 9
OT_SPARK  = 10
OT_GOAL   = 11

; ステージ台本の命令
SEG_END    = 0
SEG_OPEN   = 1          ; n 列の空間
SEG_GATES  = 2          ; 個数, すき間(行), 幅(列), 間隔(列), フラグ
SEG_TUNNEL = 3          ; 列数, すき間(行), フラグ
SEG_SPEED  = 4          ; 速度 (小数, 整数)
GF_NOTE   = 1
GF_STAR   = 2
GF_MOYA   = 4
GF_SPIKE  = 8
GF_COMET  = 16
GF_HEART  = 32

.segment "ZEROPAGE"
stage:      .res 1
cam_f:      .res 1
cam_lo:     .res 1
cam_hi:     .res 1
speed_f:    .res 1
speed_i:    .res 1
py_f:       .res 1
py:         .res 1
pvy_f:      .res 1
pvy:        .res 1
p_inv:      .res 1
p_dash:     .res 1
p_dead:     .res 1
hearts:     .res 1
gauge:      .res 1
combo:      .res 1
hud_dirty:  .res 1
play_mode:  .res 1      ; 0=READY 1=プレイ中 2=クリア演出 3=やられ演出 4=ポーズ
play_timer: .res 1
main_top:   .res 1
main_bot:   .res 1
fixnt_ptr:  .res 2
fixex_ptr:  .res 2
stg_ptr:    .res 2
gen_ptr:    .res 2
gen_col:    .res 2      ; 次に作る列 (ワールド座標の列番号)
str_col:    .res 2      ; 次に画面へ流す列
gen_type:   .res 1
gen_cnt:    .res 1
gen_k:      .res 1
gen_c:      .res 1      ; すき間の中心 (行)
gen_gap:    .res 1
gen_w:      .res 1
gen_space:  .res 1
gen_flags:  .res 1
gen_top:    .res 1
gen_bot:    .res 1
gen_done:   .res 1
bc_lo:      .res 1
c_top:      .res 1
c_bot:      .res 1
l_top:      .res 1
l_bot:      .res 1
r_top:      .res 1
r_bot:      .res 1
c31:        .res 1
c_par:      .res 1
grav:       .res 1
flap_f:     .res 1
flap_i:     .res 1
prog_per:   .res 1
prog_cnt:   .res 1
prog_cell:  .res 1
popup:      .res 1      ; 0=なし, それ以外 = 表示するスプライト文字の番号
popup_t:    .res 1
popup_y:    .res 1
boss_on:    .res 1      ; 0=なし 1=登場準備 2=戦闘 3=撃破演出
boss_x:     .res 1
boss_y:     .res 1
boss_hp:    .res 1
boss_t:     .res 1
boss_t2:    .res 1
boss_flash: .res 1
boss_row:   .res 1
boss_id:    .res 1
wind_on:    .res 1
obj_i:      .res 1
sx_lo:      .res 1
sx_hi:      .res 1
draw_y:     .res 1
shake:      .res 1
draw_pass:  .res 1      ; 0 = 敵・アイテムを描く, 1 = エフェクトだけ描く
bird_tile:  .res 1

.segment "BSS"
sky_nt:     .res 32
sky_ex:     .res 32
obs_nt:     .res 16
obs_ex:     .res 16
rowtype:    .res 32
stg_misc:   .res 16     ; main_top, main_bot, 帯 (行*8, 種類) x7
ring_top:   .res 64
ring_bot:   .res 64
o_type:     .res NOBJ
o_xl:       .res NOBJ
o_xh:       .res NOBJ
o_y:        .res NOBJ
o_p:        .res NOBJ
o_q:        .res NOBJ
far_x:      .res NFAR
far_xf:     .res NFAR
far_y:      .res NFAR
score:      .res 6      ; 10 進 6 桁 (score+0 が最上位)
far_kind:   .res 1
far_n:      .res 1

; ---------------------------------------------------------------------
.segment "B00"

; ステージごとの設定: 速度(小数,整数), 重力, はばたき(小数,整数), 曲, 遠景(0=雲 1=星), 遠景の数, ボス, 進行1目盛りあたりの関門数
stage_param:
    .byte $80, 1,  $30, $20, $FD,  SONG_STAGE1, 0, 4, 0, 3
    .byte $A0, 1,  $30, $20, $FD,  SONG_STAGE2, 1, 6, 0, 4
    .byte $90, 1,  $30, $20, $FD,  SONG_STAGE3, 1, 8, 1, 4
    .byte $A0, 1,  $1C, $E0, $FD,  SONG_STAGE4, 1, 8, 0, 4
    .byte $C0, 1,  $30, $20, $FD,  SONG_STAGE5, 1, 8, 2, 5
stage_script_lo: .byte <script1, <script2, <script3, <script4, <script5
stage_script_hi: .byte >script1, >script2, >script3, >script4, >script5

script1:
    .byte SEG_OPEN, 20
    .byte SEG_GATES, 6, 9, 4, 14, GF_NOTE
    .byte SEG_GATES, 6, 8, 4, 13, GF_NOTE|GF_STAR
    .byte SEG_OPEN, 6
    .byte SEG_GATES, 6, 8, 3, 11, GF_NOTE|GF_STAR|GF_HEART
    .byte SEG_GATES, 6, 7, 4, 12, GF_NOTE|GF_STAR
    .byte SEG_END
script2:
    .byte SEG_OPEN, 20
    .byte SEG_GATES, 6, 8, 4, 14, GF_NOTE|GF_STAR
    .byte SEG_GATES, 6, 8, 5, 15, GF_NOTE|GF_MOYA
    .byte SEG_OPEN, 6
    .byte SEG_GATES, 8, 8, 3, 12, GF_NOTE|GF_STAR|GF_MOYA|GF_HEART
    .byte SEG_GATES, 8, 7, 4, 13, GF_NOTE|GF_STAR|GF_MOYA
    .byte SEG_GATES, 4, 7, 6, 12, GF_NOTE|GF_STAR
    .byte SEG_END
script3:
    .byte SEG_OPEN, 20
    .byte SEG_GATES, 5, 8, 4, 13, GF_NOTE|GF_STAR
    .byte SEG_TUNNEL, 40, 9, GF_NOTE
    .byte SEG_OPEN, 8
    .byte SEG_GATES, 6, 8, 4, 12, GF_NOTE|GF_STAR|GF_SPIKE|GF_HEART
    .byte SEG_TUNNEL, 48, 8, GF_NOTE|GF_STAR
    .byte SEG_OPEN, 6
    .byte SEG_GATES, 5, 7, 3, 11, GF_NOTE|GF_STAR|GF_SPIKE
    .byte SEG_END
script4:
    .byte SEG_OPEN, 20
    .byte SEG_GATES, 6, 8, 4, 13, GF_NOTE|GF_STAR|GF_COMET
    .byte SEG_GATES, 6, 7, 5, 13, GF_NOTE|GF_STAR|GF_MOYA
    .byte SEG_OPEN, 30
    .byte SEG_TUNNEL, 40, 8, GF_NOTE|GF_STAR
    .byte SEG_OPEN, 8
    .byte SEG_GATES, 8, 7, 3, 11, GF_NOTE|GF_STAR|GF_COMET|GF_HEART
    .byte SEG_GATES, 6, 7, 4, 11, GF_NOTE|GF_STAR|GF_SPIKE|GF_COMET
    .byte SEG_END
script5:
    .byte SEG_OPEN, 20
    .byte SEG_GATES, 6, 8, 4, 13, GF_NOTE|GF_STAR|GF_MOYA
    .byte SEG_TUNNEL, 40, 8, GF_NOTE|GF_STAR
    .byte SEG_OPEN, 8
    .byte SEG_GATES, 8, 7, 3, 11, GF_NOTE|GF_STAR|GF_SPIKE|GF_HEART
    .byte SEG_SPEED, $00, 2
    .byte SEG_GATES, 8, 8, 4, 13, GF_NOTE|GF_STAR|GF_COMET
    .byte SEG_TUNNEL, 32, 8, GF_NOTE|GF_STAR
    .byte SEG_OPEN, 8
    .byte SEG_GATES, 6, 7, 4, 12, GF_NOTE|GF_STAR|GF_MOYA|GF_COMET|GF_HEART
    .byte SEG_SPEED, $C0, 1
    .byte SEG_END

sin64:  ; 振幅 24
    .byte 0,2,5,7,9,11,13,15,17,19,20,21,22,23,24,24
    .byte 24,24,24,23,22,21,20,19,17,15,13,11,9,7,5,2
    .byte 0,<-2,<-5,<-7,<-9,<-11,<-13,<-15,<-17,<-19,<-20,<-21,<-22,<-23,<-24,<-24
    .byte <-24,<-24,<-24,<-23,<-22,<-21,<-20,<-19,<-17,<-15,<-13,<-11,<-9,<-7,<-5,<-2
gate_delta: .byte <-5, <-3, <-2, <-1, 1, 2, 3, 5
fixoff:     .byte 0, 32, 64, 96, 128, 160, 192, 224
wave8:      .byte 0, 1, 2, 3, 2, 1, 0, 0

; =====================================================================
; 状態: プレイ
state_play:
    lda state_new
    beq :+
    jmp play_init
:   lda play_mode
    cmp #4
    bne :+
    jmp play_pause
:   jsr play_input
    jsr play_physics
    jsr play_scroll
    jsr obj_update
    jsr play_collide
    jsr boss_update
    jsr play_mode_step
    jsr hud_update
play_draw:
    ; OAM の並び = 優先順位: 自機 → 敵・アイテム → 文字 → 気流 → 遠景
    ; (1 ライン 8 個を超えたとき，後ろのものから欠ける)
    jsr oam_begin
    jsr draw_bird
    lda #0
    sta draw_pass
    jsr obj_draw
    jsr draw_popup
    jsr draw_trail
    inc draw_pass           ; きらめき・けむりは欠けてもよいので後ろへ
    jsr obj_draw
    jsr draw_wind
    jsr far_update
    jsr oam_finish
    jmp build_bands

; 上昇気流の矢印 (3 本が下から上へ流れる)
draw_wind:
    lda wind_on
    beq @done
    lda play_mode
    cmp #1
    bne @done
    ldx #2
@l: stx tmp3
    lda frame_cnt
    asl a
    asl a
    eor #$FF
    clc
    adc wind_ph,x
    and #127
    clc
    adc #40
    sta draw_y
    lda wind_x,x
    sta sx_lo
    lda #$23
    sta tmp1
    lda #SPR_ARROW_UP
    jsr put8
    ldx tmp3
    dex
    bpl @l
@done:
    rts
wind_x:  .byte 40, 120, 200
wind_ph: .byte 0, 50, 90

; ---------------------------------------------------------------------
play_init:
    lda #0
    sta state_new
    jsr fade_out
    ; ---- ステージ名のカード ----
    jsr text_screen
    lda #<t_stage
    sta ptr0
    lda #>t_stage
    sta ptr0+1
    ldx #12
    ldy #11
    jsr text_put
    lda stage
    clc
    adc #'1'
    sta PPUDATA
    ldx stage
    lda stage_name_lo,x
    sta ptr0
    lda stage_name_hi,x
    sta ptr0+1
    ldx #10
    ldy #15
    jsr text_put
    jsr show_screen
    lda #100
    jsr wait_frames
    jsr fade_out
    jsr ppu_off
    lda #BANK_STAGE
    jsr set_bankA
    lda #0
    ldx #(shake - cam_f)
:   sta cam_f,x
    dex
    bpl :-
    ldx #NOBJ-1
:   sta o_type,x
    dex
    bpl :-
    ; ---- ステージのグラフィック表を RAM へ ----
    ldx stage
    lda stg_gfx_lo,x
    sta stg_ptr
    lda stg_gfx_hi,x
    sta stg_ptr+1
    lda stg_ptr
    sta ptr0
    lda stg_ptr+1
    sta ptr0+1
    jsr pal_load            ; BG 16 + スプライト 16
    ldy #32
:   lda (stg_ptr),y
    sta sky_nt-32,y         ; sky_nt, sky_ex, obs_nt, obs_ex, rowtype, stg_misc が並んでいる
    iny
    cpy #32+144
    bne :-
    lda stg_misc
    sta main_top
    lda stg_misc+1
    sta main_bot
    clc
    lda stg_ptr
    adc #176
    sta fixnt_ptr
    lda stg_ptr+1
    adc #0
    sta fixnt_ptr+1
    sta fixex_ptr+1
    lda fixnt_ptr
    sta fixex_ptr
    inc fixex_ptr+1         ; +256
    ; ---- 変数の初期化 ----
    lda stage
    asl a
    sta tmp0
    asl a
    asl a
    clc
    adc tmp0                ; x10
    tax
    lda stage_param,x
    sta speed_f
    lda stage_param+1,x
    sta speed_i
    lda stage_param+2,x
    sta grav
    lda stage_param+3,x
    sta flap_f
    lda stage_param+4,x
    sta flap_i
    lda stage_param+6,x
    sta far_kind
    lda stage_param+7,x
    sta far_n
    lda stage_param+8,x
    sta boss_id
    lda stage_param+9,x
    sta prog_per
    ldx stage
    lda stage_script_lo,x
    sta gen_ptr
    lda stage_script_hi,x
    sta gen_ptr+1
    lda #3
    ldx easy
    beq :+
    lda #HEART_MAX
:   sta hearts
    jsr easy_speed
    ldx #7
:   jsr rand
    and #7
    sta gq,x
    dex
    bpl :-
    jsr rand
    sta trng
    jsr rand
    ora #1
    sta trng+1
    lda #0
    sta gq_h
    sta io_notes
    lda #96
    sta py
    lda main_top
    clc
    adc main_bot
    lsr a
    sta gen_c
    ; リングバッファを「何もない」で埋める
    ldx #63
:   lda main_top
    sta ring_top,x
    lda main_bot
    sta ring_bot,x
    dex
    bpl :-
    ; ---- 画面 ----
    lda #0
    jsr clear_nt
    lda #2
    jsr clear_nt
    lda #SPR_BANK
    jsr set_sprite_bank
    lda #SPR_BANK
    jsr set_sprite_bank2
    jsr hud_draw_all
    ; 最初の 34 列を作って 32 列を流す
:   jsr gen_column
    lda gen_col
    cmp #36
    bne :-
:   jsr stream_one
    jsr col_flush
    lda str_col
    cmp #32
    bne :-
    jsr far_init
    lda boss_id
    beq :+
    jsr boss_load_nt
:   lda #4
    sta fade_level
    jsr pal_commit
    jsr oam_begin
    jsr draw_bird
    jsr oam_finish
    jsr build_bands
    jsr ppu_on
    ldx stage
    lda stage_param_song,x
    jsr snd_play_song
    jsr fade_in
    lda #SPR_TXT_READY
    sta popup
    lda #90
    sta popup_t
    sta play_timer
    lda #96
    sta popup_y
    rts
t_stage: .byte "STAGE ", 0
stage_name_lo: .byte <sn1, <sn2, <sn3, <sn4, <sn5
stage_name_hi: .byte >sn1, >sn2, >sn3, >sn4, >sn5
sn1: .byte " BREEZY SKY", 0
sn2: .byte "SUNSET  TOWN", 0
sn3: .byte "CRYSTAL CAVE", 0
sn4: .byte "STARRY SPACE", 0
sn5: .byte "RAINBOW  SKY", 0
stage_param_song: .byte SONG_STAGE1, SONG_STAGE2, SONG_STAGE3, SONG_STAGE4, SONG_STAGE5

; ---------------------------------------------------------------------
; 入力
play_input:
    lda play_mode
    cmp #1
    bne @done
    lda pad_new
    and #PAD_START
    beq :+
    lda #4
    sta play_mode
    lda #SFX_PAUSE
    jsr snd_sfx
    jsr snd_pause_on
    rts
:   lda pad_new
    and #PAD_A
    beq :+
    lda flap_f
    sta pvy_f
    lda flap_i
    sta pvy
    lda wind_on
    jsr wind_half           ; 上昇気流の中は重力が弱いので，はばたきも半分 (昇る高さが同じになる)
    lda #SFX_FLAP
    jsr snd_sfx
:   lda pad_new
    and #PAD_B
    beq @done
    lda p_dash
    bne @done
    lda gauge
    cmp #DASH_COST
    bcc @nodash
    sbc #DASH_COST
    sta gauge
    lda #DASH_TIME
    sta p_dash
    lda hud_dirty
    ora #4
    sta hud_dirty
    lda #SFX_DASH
    jmp snd_sfx
@nodash:
    lda #SFX_NG
    jmp snd_sfx
@done:
    rts

; A が 0 でなければ，昇る速さを半分にする
wind_half:
    beq @r
    lda pvy
    bpl @r
    sec
    ror pvy
    ror pvy_f
@r: rts

play_pause:
    lda pad_new
    and #PAD_START
    beq :+
    lda #1
    sta play_mode
    jsr snd_pause_off
:   lda #SPR_TXT_PAUSE
    sta popup
    lda #2
    sta popup_t
    lda #104
    sta popup_y
    jmp play_draw

; ---------------------------------------------------------------------
; 自機の運動
play_physics:
    lda play_mode
    bne :+
    jmp @ready
:   cmp #2
    bne :+
    jmp @clear
:   ; 洞くつ: 周期的に上昇気流が吹く (256 フレーム中 96 フレーム)
    lda wind_on
    sta tmp7
    lda #0
    sta wind_on
    lda stage
    cmp #2
    bne :+
    lda boss_on
    bne :+
    lda frame_cnt
    cmp #160
    bcc :+
    inc wind_on
    lda tmp7                ; 昇っている途中で吹き始めたら，その勢いも半分に
    eor #1
    jsr wind_half
:   ; 重力 (ダッシュ中は 1/4, 上昇気流の中は 1/4)
    lda grav
    ldx p_dash
    beq :+
    lsr a
    lsr a
:   ldx wind_on
    beq :+
    lsr a
    lsr a
:   clc
    adc pvy_f
    sta pvy_f
    bcc :+
    inc pvy
:   ; 落下速度の上限 +4
    lda pvy
    bmi :+
    cmp #4
    bcc :+
    lda #4
    sta pvy
    lda #0
    sta pvy_f
:   clc
    lda py_f
    adc pvy_f
    sta py_f
    lda py
    adc pvy
    sta py
    ; 上端
    lda main_top
    asl a
    asl a
    asl a
    cmp py
    bcc :+
    sta py
    lda #0
    sta pvy
    sta pvy_f
:   lda p_inv
    beq :+
    dec p_inv
:   lda p_dash
    beq :+
    dec p_dash
:   rts
@ready:
    ; READY 中は上下にゆれるだけ
    lda frame_cnt
    and #63
    tax
    lda sin64,x
    cmp #$80
    ror a
    cmp #$80
    ror a
    clc
    adc #96
    sta py
    rts
@clear:
    ; クリア演出: 画面中央へ寄っていく
    lda py
    cmp #96
    beq :++
    bcc :+
    dec py
    rts
:   inc py
:   rts

; ---------------------------------------------------------------------
; スクロール・台本の先読み・列の流し込み
play_scroll:
    lda play_mode
    cmp #3
    beq @stop
    lda speed_f
    sta tmp0
    lda speed_i
    sta tmp1
    lda p_dash
    beq :+
    asl tmp0
    rol tmp1
:   clc
    lda cam_f
    adc tmp0
    sta cam_f
    lda cam_lo
    adc tmp1
    sta cam_lo
    bcc :+
    inc cam_hi
:
@stop:
    ; 必要な列 = (cam + 255) / 8 + 1
    clc
    lda cam_lo
    adc #255
    sta tmp0
    lda cam_hi
    adc #0
    sta tmp1
    lsr tmp1
    ror tmp0
    lsr tmp1
    ror tmp0
    lsr tmp1
    ror tmp0                ; tmp0/1 = 右端の列
    ; 台本は 3 列先まで作っておく
    clc
    lda tmp0
    adc #3
    sta tmp2
    lda tmp1
    adc #0
    sta tmp3
    lda gen_col
    cmp tmp2
    lda gen_col+1
    sbc tmp3
    bcs :+
    jsr gen_column
:   ; ボスの拡張属性を書き始めたら列は流さない (それまでは柱を流し去る)
    lda boss_on
    beq @stream
    cmp #1
    bne @nostream
    lda boss_t
    cmp #BOSS_PREP
    bcs @nostream
@stream:
    lda col_pending
    bne @nostream
    lda tmp1
    cmp str_col+1
    bne :+
    lda tmp0
    cmp str_col
:   bcc @nostream
    jsr stream_one
@nostream:
    rts

; str_col の列を列バッファへ作り，転送を予約して str_col を進める
stream_one:
    lda str_col
    sta bc_lo
    jsr build_column
    lda bc_lo
    and #31
    sta col_x
    lda #1
    sta col_pending
    inc str_col
    bne :+
    inc str_col+1
:   rts

; ---------------------------------------------------------------------
; 列 bc_lo の NT/拡張属性を作る
build_column:
    lda bc_lo
    and #63
    tax
    lda ring_top,x
    sta c_top
    lda ring_bot,x
    sta c_bot
    dex
    txa
    and #63
    tax
    lda ring_top,x
    sta l_top
    lda ring_bot,x
    sta l_bot
    inx
    inx
    txa
    and #63
    tax
    lda ring_top,x
    sta r_top
    lda ring_bot,x
    sta r_bot
    lda bc_lo
    and #31
    sta c31
    and #1
    sta c_par
    ldy #3
@row:
    ldx rowtype,y
    beq @main
    lda fixoff-1,x
    ora c31
    sty tmp4
    tay
    lda (fixnt_ptr),y
    ldx tmp4
    sta colnt,x
    lda (fixex_ptr),y
    sta colex,x
    ldy tmp4
    jmp @next
@main:
    cpy c_top
    bcs @notceil
    tya
    clc
    adc #1
    cmp c_top
    beq @ceilcap
    cpy l_top
    bcs @edgeL
    cpy r_top
    bcs @edgeR
@inner:
    tya
    and #1
    asl a
    ora c_par
    bpl @obs
@edgeL:
    tya
    and #1
    ora #4
    bne @obs
@edgeR:
    tya
    and #1
    ora #6
    bne @obs
@ceilcap:
    lda #8
    cpy l_top
    bcs @obs
    lda #11
    cpy r_top
    bcs @obs
    lda c_par
    ora #$08
    clc
    adc #1
    bne @obs
@notceil:
    cpy c_bot
    bcc @sky
    beq @floorcap
    cpy l_bot
    bcc @edgeL
    cpy r_bot
    bcc @edgeR
    bcs @inner
@floorcap:
    lda #12
    cpy l_bot
    bcc @obs
    lda #15
    cpy r_bot
    bcc @obs
    lda c_par
    clc
    adc #13
@obs:
    tax
    lda obs_nt,x
    sta colnt,y
    lda obs_ex,x
    sta colex,y
    jmp @next
@sky:
    lda sky_nt,y
    sta colnt,y
    lda sky_ex,y
    sta colex,y
@next:
    iny
    cpy #30
    beq @fx725_7
    jmp @row
@fx725_7:
    rts

; ---------------------------------------------------------------------
; 台本から 1 列ぶんの地形を作って gen_col を進める
gen_column:
    lda main_top
    sta gen_top
    lda main_bot
    sta gen_bot
    lda gen_done
    beq @fx736_6
    jmp @store
@fx736_6:
@again:
    lda gen_cnt
    bne @have
    jsr gen_next
    lda gen_done
    beq @fx742_5
    jmp @store
@fx742_5:
    jmp @again
@have:
    lda gen_type
    cmp #SEG_OPEN
    bne :+
    dec gen_cnt
    jmp @store
:   cmp #SEG_GATES
    beq @gates
    jmp @tunnel
@gates:
    lda gen_k
    cmp gen_space
    bcs @pillar
    ; ---- 柱と柱のあいだ ----
    asl a
    cmp gen_space
    bne @gk
    ; 中間点: 敵
    lda gen_flags
    and #GF_MOYA
    beq :+
    jsr rand
    and #1
    beq :+
    jsr rand
    and #63
    clc
    adc #64
    tay
    lda #OT_MOYA
    jsr gen_spawn
:   lda gen_flags
    and #GF_COMET
    beq @gk
    jsr rand
    and #3
    bne @gk
    jsr rand
    and #63
    clc
    adc #56
    tay
    lda #OT_COMET
    jsr gen_spawn_far
    jmp @gk
@pillar:
    bne @pcont
    ; 柱の最初の列: すき間の位置を決める
    ldy gq_h
    ldx gq,y
    jsr rand
    and #7
    sta gq,y
    iny
    tya
    and #7
    sta gq_h
    lda gen_c
    clc
    adc gate_delta,x
    sta gen_c
    jsr gen_clamp
@pcont:
    jsr gen_gap_rows
    ; 柱のまんなかの列: アイテム
    lda gen_k
    sec
    sbc gen_space
    asl a
    cmp gen_w
    beq @item
    clc
    adc #1
    cmp gen_w
    bne @gk
@item:
    jsr gen_item
@gk:
    inc gen_k
    lda gen_space
    clc
    adc gen_w
    cmp gen_k
    bne @store
    lda #0
    sta gen_k
    dec gen_cnt
    lda #OT_GATE
    ldy gen_c
    jsr gen_spawn_next
    jmp @store
@tunnel:
    ; 2 列ごとにすき間を上下にずらす
    lda gen_k
    and #1
    bne :+
    jsr tun_rand
    and #3
    tax
    lda gen_c
    clc
    adc tun_delta,x
    sta gen_c
    jsr gen_clamp
:   jsr gen_gap_rows
    inc gen_k
    lda gen_k
    and #7
    bne :+
    lda #OT_GATE
    ldy gen_c
    jsr gen_spawn_next
:   lda gen_k
    and #7
    cmp #4
    bne :+
    jsr gen_item
:   dec gen_cnt
@store:
    lda gen_col
    and #63
    tax
    lda gen_top
    sta ring_top,x
    lda gen_bot
    sta ring_bot,x
    inc gen_col
    bne :+
    inc gen_col+1
:   rts
tun_delta: .byte <-1, 0, 0, 1
; rand と同じ計算を trng で
tun_rand:
    lda trng
    lsr a
    ror trng+1
    bcc @s
    eor #$B4
@s: sta trng
    eor trng+1
    rts

; すき間の中心 gen_c を範囲内に収める
gen_clamp:
    lda gen_gap
    lsr a
    clc
    adc main_top
    adc #1
    cmp gen_c
    bcc :+
    sta gen_c
:   lda gen_gap
    lsr a
    sta tmp4
    lda gen_gap
    sec
    sbc tmp4
    sta tmp4
    lda main_bot
    sec
    sbc #1
    sec
    sbc tmp4
    cmp gen_c
    bcs :+
    sta gen_c
:   rts

; gen_c と gen_gap から gen_top / gen_bot を作る
gen_gap_rows:
    lda gen_gap
    lsr a
    sta tmp4
    lda gen_c
    sec
    sbc tmp4
    sta gen_top
    clc
    adc gen_gap
    sta gen_bot
    rts

; すき間の中心にアイテムを置く
gen_item:
    lda gen_flags
    and #GF_SPIKE
    beq :+
    jsr rand
    and #3
    bne :+
    lda #OT_SPIKE
    bne @sp
:   lda gen_flags
    and #GF_HEART
    beq :+
    jsr rand
    and #7
    bne :+
    lda gen_flags
    and #<~GF_HEART
    sta gen_flags
    lda #OT_HEART
    bne @sp
:   lda gen_flags
    and #GF_STAR
    beq :+
    jsr rand
    and #3
    bne :+
    lda #OT_STAR
    bne @sp
:   lda gen_flags
    and #GF_NOTE
    beq @no
    lda #OT_NOTE
@sp:
    pha
    lda gen_c
    asl a
    asl a
    asl a
    sec
    sbc #8
    tay
    pla
    jmp gen_spawn
@no:
    rts

; A=種別, Y=行(GATE) : 次の列の左端に置く
gen_spawn_next:
    pha
    tya
    asl a
    asl a
    asl a
    tay
    pla
    ldx #8
    bne gen_spawn_x
; A=種別, Y=Y座標 : 画面の右外 (いまの列 + 4 列) に置く
gen_spawn_far:
    ldx #32
    bne gen_spawn_x
; A=種別, Y=Y座標 : いまの列に置く
gen_spawn:
    ldx #0
gen_spawn_x:
    sta tmp4
    stx tmp5
    sty tmp6
    jsr obj_alloc
    bcs @full
    lda tmp4
    sta o_type,x
    lda tmp6
    sta o_y,x
    sta o_q,x
    lda #0
    sta o_p,x
    ; ワールド X = 列 * 8 + オフセット
    lda gen_col+1
    sta tmp7
    lda gen_col
    asl a
    rol tmp7
    asl a
    rol tmp7
    asl a
    rol tmp7
    clc
    adc tmp5
    sta o_xl,x
    lda tmp7
    adc #0
    sta o_xh,x
@full:
    rts

; おんぷを取った: 取った高さが，そのまま音の高さになる (高い所ほど高い音)
take_note:
    lda py
    sec
    sbc #28
    bcs :+
    lda #0
:   ldx #0
:   cmp #21
    bcc :+
    sbc #21
    inx
    cpx #7
    bne :-
:   stx tmp0
    lda #7
    sec
    sbc tmp0
    sta tmp1
    lda io_notes
    and #7
    tax
    lda tmp1
    sta io_ring,x
    inc io_notes
    tax
    lda stage
    jmp note_sfx

; やさしい: すき間を 2 行広げる
easy_gap:
    ldx easy
    beq :+
    clc
    adc #2
:   sta gen_gap
    rts
; やさしい: 0.375 px/フレームおそく
easy_speed:
    lda easy
    beq :+
    sec
    lda speed_f
    sbc #$60
    sta speed_f
    bcs :+
    dec speed_i
:   rts

; 次の台本命令を読む
gen_next:
    ldy #0
    lda (gen_ptr),y
    sta gen_type
    cmp #SEG_END
    bne :+
    lda #1
    sta gen_done
    rts
:   cmp #SEG_OPEN
    bne :+
    iny
    lda (gen_ptr),y
    sta gen_cnt
    lda #2
    bne @adv
:   cmp #SEG_GATES
    bne :+
    iny
    lda (gen_ptr),y
    sta gen_cnt
    iny
    lda (gen_ptr),y
    jsr easy_gap
    iny
    lda (gen_ptr),y
    sta gen_w
    iny
    lda (gen_ptr),y
    sta gen_space
    iny
    lda (gen_ptr),y
    sta gen_flags
    lda #0
    sta gen_k
    lda #6
    bne @adv
:   cmp #SEG_TUNNEL
    bne :+
    iny
    lda (gen_ptr),y
    sta gen_cnt
    iny
    lda (gen_ptr),y
    jsr easy_gap
    iny
    lda (gen_ptr),y
    sta gen_flags
    lda #0
    sta gen_k
    lda #4
    bne @adv
:   ; SEG_SPEED
    iny
    lda (gen_ptr),y
    sta speed_f
    iny
    lda (gen_ptr),y
    sta speed_i
    jsr easy_speed
    lda #3
@adv:
    clc
    adc gen_ptr
    sta gen_ptr
    bcc :+
    inc gen_ptr+1
:   rts

; ---------------------------------------------------------------------
; オブジェクト
; 空きスロットを探す. 見つかれば C=0, X=番号
obj_alloc:
    ldx #NOBJ-1
:   lda o_type,x
    beq @ok
    dex
    bpl :-
    sec
    rts
@ok:
    clc
    rts

; 画面座標 (A=x, Y=y) にエフェクト (tmp4=種別) を出す
fx_spawn:
    sta tmp5
    sty tmp6
    jsr obj_alloc
    bcs @full
    lda tmp4
    sta o_type,x
    lda tmp6
    sta o_y,x
    lda #0
    sta o_p,x
    sta o_q,x
    clc
    lda cam_lo
    adc tmp5
    sta o_xl,x
    lda cam_hi
    adc #0
    sta o_xh,x
    clc
@full:
    rts

obj_update:
    ldx #NOBJ-1
@loop:
    stx obj_i
    lda o_type,x
    bne :+
    jmp @next
:   ; 画面 X
    sec
    lda o_xl,x
    sbc cam_lo
    sta sx_lo
    lda o_xh,x
    sbc cam_hi
    sta sx_hi
    bpl :+
    ; 左へ出た: 消す
    lda sx_lo
    cmp #$E0
    bcs :+
    jmp @kill
:   lda o_y,x
    sta draw_y
    lda o_type,x
    cmp #OT_SHOT
    bne :+
    jsr shot_update
    jmp @next
:   cmp #OT_GATE
    bne :+
    jmp @gate
:   cmp #OT_GOAL
    bne :+
    jmp @goal
:   cmp #OT_PUFF
    bcc :+
    cmp #OT_GOAL
    bcs :+
    ; エフェクト
    inc o_p,x
    lda o_p,x
    cmp #16
    bcc @jnext
    jmp @kill
@jnext:
    jmp @next
:   cmp #OT_MOYA
    bcs @fx1163_4
    jmp @pickup
@fx1163_4:
    ; ---- 敵 ----
    cmp #OT_COMET
    bne :+
    sec
    lda o_xl,x
    sbc #2
    sta o_xl,x
    bcs @hit
    dec o_xh,x
    jmp @hit
:   cmp #OT_BULLET
    bne :+
    sec
    lda o_xl,x
    sbc o_p,x
    sta o_xl,x
    bcs @bv
    dec o_xh,x
@bv:
    lda o_y,x
    clc
    adc o_q,x
    sta o_y,x
    cmp #24
    bcc @jkill
    cmp #208
    bcc @hit
@jkill:
    jmp @kill
:   ; MOYA / SPIKE: 上下にゆれる
    inc o_p,x
    lda o_type,x
    cmp #OT_SPIKE
    bne :+
    inc o_p,x
:   lda o_p,x
    and #63
    tay
    lda o_type,x
    cmp #OT_SPIKE
    bne @big
    lda sin64,y
    cmp #$80
    ror a
    jmp @osc
@big:
    lda sin64,y
@osc:
    clc
    adc o_q,x
    sta o_y,x
@hit:
    jsr obj_touch
    bcc @jnext
    lda p_dash
    beq @hurt
    ; ダッシュで体当たり
    ldx obj_i
    lda o_type,x
    cmp #OT_BULLET
    beq :+
    lda #5
    ldx #3
    jsr add_score
:   ldx obj_i
    lda #OT_PUFF
    sta o_type,x
    lda #0
    sta o_p,x
    lda #SFX_HIT
    jsr snd_sfx
    jmp @next
@hurt:
    jsr player_hurt
    jmp @next
@pickup:
    ; ---- アイテム: ふわふわ ----
    inc o_p,x
    jsr obj_touch
    bcs :+
    jmp @next
:   ldx obj_i
    lda o_type,x
    cmp #OT_NOTE
    bne :+
    lda #1
    ldx #4
    jsr add_score
    jsr take_note
    jmp @got
:   cmp #OT_STAR
    bne @heart
    lda #3
    ldx #3
    jsr add_score
    lda #2
    ldx boss_on
    beq @stargauge
    lda #DASH_COST          ; ボス戦の星は 1 個で 1 発ぶん
@stargauge:
    jsr add_gauge
    lda #SFX_STAR
    jsr snd_sfx
    jmp @got
@heart:
    ; ハート
    lda hearts
    cmp #HEART_MAX
    bcs :+
    inc hearts
    lda hud_dirty
    ora #1
    sta hud_dirty
:   lda #SFX_HEART
    jsr snd_sfx
@got:
    ldx obj_i
    lda #OT_SPARK
    sta o_type,x
    lda #0
    sta o_p,x
    jmp @next
@gate:
    ; 自機が通過したら得点
    lda sx_hi
    bmi :+
    bne @jn2
    lda sx_lo
    cmp #PX
    bcs @jn2
:   jsr gate_passed
    jmp @kill
@jn2:
    jmp @next
@goal:
    lda sx_hi
    bne @jn2
    lda sx_lo
    cmp #PX+8
    bcs @jn2
    lda play_mode
    cmp #1
    bne @jn2
    lda #2
    sta play_mode
    lda #150
    sta play_timer
    lda #SPR_TXT_CLEAR
    sta popup
    lda #150
    sta popup_t
    lda #72
    sta popup_y
    lda #SONG_CLEAR
    jsr snd_play_song
    jmp @next
@kill:
    ldx obj_i
    lda #0
    sta o_type,x
@next:
    ldx obj_i
    dex
    bmi :+
    jmp @loop
:   rts

; 自機と重なっているか (C=1 で接触). sx_lo/sx_hi と o_y を使う
obj_touch:
    lda sx_hi
    bne @no
    lda play_mode
    cmp #1
    bne @no
    lda sx_lo
    sec
    sbc #PX
    bcs :+
    eor #$FF
    adc #1
:   cmp #12
    bcs @no
    ldx obj_i
    lda o_y,x
    sec
    sbc py
    bcs :+
    eor #$FF
    adc #1
:   cmp #12
    bcs @no
    sec
    rts
@no:
    clc
    rts

; 関門を通過
gate_passed:
    lda play_mode
    cmp #1
    bne @done
    lda combo
    cmp #99
    bcs :+
    inc combo
:   lda hud_dirty
    ora #8+16
    sta hud_dirty
    ; 得点 = 100 x min(combo, 9)
    lda combo
    cmp #10
    bcc :+
    lda #9
:   ldx #3
    jsr add_score
    inc prog_cnt
    ; すき間の中心を通ったか
    ldx obj_i
    lda o_y,x
    sec
    sbc #8
    sec
    sbc py
    bcs :+
    eor #$FF
    adc #1
:   cmp #9
    bcs @nice
    lda #5
    ldx #3
    jsr add_score
    lda #1
    jsr add_gauge
    lda #SPR_TXT_PERFECT
    sta popup
    lda #SFX_PERFECT
    jsr snd_sfx
    jmp @pop
@nice:
    lda #SFX_GATE
    jsr snd_sfx
    lda combo
    and #3
    bne @done
    lda #SPR_TXT_NICE
    sta popup
@pop:
    lda #40
    sta popup_t
    lda py
    sec
    sbc #20
    sta popup_y
@done:
    rts

; ゲージを A だけ増やす
add_gauge:
    clc
    adc gauge
    cmp #GAUGE_MAX
    bcc :+
    lda #GAUGE_MAX
:   sta gauge
    lda hud_dirty
    ora #4
    sta hud_dirty
    rts

; 得点: 桁 X (0=最上位 .. 5=1の位) に A (1-9) を足す
add_score:
    clc
    adc score,x
@c: cmp #10
    bcc @st
    sbc #10
    sta score,x
    dex
    bmi @done
    lda score,x
    clc
    adc #1
    bne @c
@st:
    sta score,x
@done:
    lda hud_dirty
    ora #2
    sta hud_dirty
    rts

; ダメージ
player_hurt:
    lda p_inv
    ora p_dash
    bne @done
    lda play_mode
    cmp #1
    bne @done
    lda #INV_TIME
    sta p_inv
    lda #0
    sta combo
    lda #$FD
    sta pvy
    lda #$80
    sta pvy_f
    lda #8
    sta shake
    lda hud_dirty
    ora #1+8
    sta hud_dirty
    dec hearts
    bne :+
    ; やられ
    lda #3
    sta play_mode
    lda #150
    sta play_timer
    inc io_dead
    lda #SONG_GAMEOVER
    jmp snd_play_song
:   lda #SFX_HURT
    jmp snd_sfx
@done:
    rts

; ---------------------------------------------------------------------
; 地形との当たり判定
play_collide:
    lda play_mode
    cmp #1
    bne @done
    ; 床 (手前の帯の上端): 跳ね返ってダメージ
    lda main_bot
    asl a
    asl a
    asl a
    sec
    sbc #14
    cmp py
    bcs :+
    sta py
    lda #$FC
    sta pvy
    lda #$80
    sta pvy_f
    lda p_dash
    bne :+
    jsr player_hurt
:   lda boss_on
    cmp #2
    bcs @done
    ; 自機の左右の列
    clc
    lda cam_lo
    adc #PX+3
    sta tmp0
    lda cam_hi
    adc #0
    sta tmp1
    jsr @chk
    clc
    lda cam_lo
    adc #PX+12
    sta tmp0
    lda cam_hi
    adc #0
    sta tmp1
@chk:
    lsr tmp1
    ror tmp0
    lsr tmp1
    ror tmp0
    lsr tmp1
    ror tmp0
    lda tmp0
    and #63
    tax
    lda ring_top,x
    asl a
    asl a
    asl a
    sec
    sbc #3
    cmp py
    beq :+
    bcs @hit
:   lda ring_bot,x
    asl a
    asl a
    asl a
    sec
    sbc #13
    cmp py
    bcs @done
@hit:
    jmp player_hurt
@done:
    rts

; ---------------------------------------------------------------------
; 進行管理 (READY / クリア / やられ)
play_mode_step:
    lda shake
    beq :+
    dec shake
:   lda play_mode
    bne @m1
    ; READY
    dec play_timer
    bne :+
    lda #1
    sta play_mode
    lda #SPR_TXT_GO
    sta popup
    lda #40
    sta popup_t
    lda flap_f
    sta pvy_f
    lda flap_i
    sta pvy
:   rts
@m1:
    cmp #1
    bne @m2
    ; ステージの終わり → ゴールかボス
    lda gen_done
    cmp #1
    bne :+
    inc gen_done            ; 2 = 処理ずみ
    lda boss_id
    bne @boss
    lda #OT_GOAL
    ldy #96
    jsr gen_spawn_far
:   rts
@boss:
    lda #1
    sta boss_on
    lda #0
    sta boss_t
    sta boss_row
    rts
@m2:
    cmp #2
    bne @m3
    dec play_timer
    bne :+
    ; 次のステージへ
    jsr snd_stop
    lda #ST_NEXT
    jmp set_state
:   rts
@m3:
    ; やられ: 落ちていく
    dec play_timer
    bne :+
    lda #ST_GAMEOVER
    jmp set_state
:   rts

; ---------------------------------------------------------------------
; 描画
oam_begin:
    lda #0
    sta oam_idx
    rts

; 16x16 (8x16 を 2 枚) を出す: tmp0=左タイル, tmp1=属性, sx_lo=X, draw_y=Y
put16:
    ldy oam_idx
    lda draw_y
    sta OAM,y
    sta OAM+4,y
    lda tmp1
    sta OAM+2,y
    sta OAM+6,y
    and #$40
    bne @flip
    lda tmp0
    sta OAM+1,y
    clc
    adc #2
    sta OAM+5,y
    bne @x
@flip:
    lda tmp0
    sta OAM+5,y
    clc
    adc #2
    sta OAM+1,y
@x: lda sx_lo
    sta OAM+3,y
    clc
    adc #8
    bcs @half
    sta OAM+7,y
    tya
    clc
    adc #8
    sta oam_idx
    rts
@half:
    tya
    clc
    adc #4
    sta oam_idx
    rts

; 8x16 を 1 枚: A=タイル, tmp1=属性, sx_lo, draw_y
put8:
    ldy oam_idx
    sta OAM+1,y
    lda draw_y
    sta OAM,y
    lda tmp1
    sta OAM+2,y
    lda sx_lo
    sta OAM+3,y
    iny
    iny
    iny
    iny
    sty oam_idx
    rts

draw_bird:
    lda play_mode
    cmp #3
    bne :+
    ; やられ: 落下
    lda py
    cmp #216
    bcs @hide
    clc
    adc #3
    sta py
    lda #SPR_BIRD_HURT
    bne @frame
:   lda p_inv
    beq :+
    and #2
    beq :+
@hide:
    rts
:   lda p_inv
    cmp #INV_TIME-20
    bcc :+
    lda #SPR_BIRD_HURT
    bne @frame
:   lda pvy
    bmi @up
    lda frame_cnt
    and #8
    beq :+
    lda #SPR_BIRD_A
    bne @frame
:   lda #SPR_BIRD_C
    bne @frame
@up:
    lda frame_cnt
    and #4
    beq :+
    lda #SPR_BIRD_B
    bne @frame
:   lda #SPR_BIRD_C
@frame:
    sta tmp0
    lda py
    sec
    sbc #1
    sta draw_y
    ; くちばし (重ねスプライト, パレット 1) を先に置く
    lda #1
    sta tmp1
    lda #PX+8
    sta sx_lo
    lda tmp0
    clc
    adc #4
    jsr put8
    lda #0
    ldx p_dash
    beq :+
    lda frame_cnt
    lsr a
    and #3
:   sta tmp1
    lda #PX
    sta sx_lo
    lda tmp0
    sta bird_tile
    jmp put16

; ダッシュ中の残像 (欠けてもよいので，敵・アイテムより後ろの優先度で描く)
draw_trail:
    lda p_dash
    beq @done
    lda play_mode
    cmp #1
    bne @done
    lda frame_cnt
    and #1
    beq @done
    lda bird_tile
    sta tmp0
    lda py
    sec
    sbc #1
    sta draw_y
    lda #PX-14
    sta sx_lo
    lda #3
    sta tmp1
    jmp put16
@done:
    rts

; 文字スプライト (popup)
draw_popup:
    lda popup
    beq @done
    dec popup_t
    bne :+
    lda #0
    sta popup
    rts
:   ; PERFECT! / NICE! は自機の上 (上端では下) に付いて動く．自機と同じ走査線に並べない
    lda popup
    cmp #SPR_TXT_PERFECT
    beq @follow
    cmp #SPR_TXT_NICE
    bne @fixed
@follow:
    lda py
    sec
    sbc #22
    cmp #26
    bcs @fy
    lda py
    clc
    adc #18
@fy:
    sta popup_y
@fixed:
    ldx #0
    lda popup
:   cmp popup_tab,x
    beq :+
    inx
    inx
    inx
    bne :-
:   lda popup_tab+1,x
    sta tmp2                ; 文字数
    lda popup_tab+2,x
    sta sx_lo
    lda popup_y
    sta draw_y
    lda #0
    sta tmp1
    lda popup
    sta tmp0
:   lda tmp0
    jsr put8
    inc tmp0
    inc tmp0
    lda sx_lo
    clc
    adc #8
    sta sx_lo
    dec tmp2
    bne :-
@done:
    rts
popup_tab:  ; 番号, 文字数, X
    .byte SPR_TXT_READY, 5, 108
    .byte SPR_TXT_GO, 3, 116
    .byte SPR_TXT_PERFECT, 8, 96
    .byte SPR_TXT_NICE, 5, 100
    .byte SPR_TXT_PAUSE, 5, 108
    .byte SPR_TXT_CLEAR, 6, 104
    .byte SPR_TXT_OVER, 8, 96
    .byte SPR_TXT_WARN, 8, 96

obj_tile:   ; 種別ごとのタイル (交互に出す 2 コマ) と属性
    .byte 0, 0, 0
    .byte SPR_NOTE_A, SPR_NOTE_A, 1
    .byte SPR_STAR_A, SPR_STAR_B, 1
    .byte SPR_HEART_A, SPR_HEART_A, 0
    .byte 0, 0, 0
    .byte SPR_MOYA_A, SPR_MOYA_B, 2
    .byte SPR_SPIKE_A, SPR_SPIKE_A, 2
    .byte SPR_COMET_A, SPR_COMET_A, 1
    .byte SPR_BULLET_A, SPR_BULLET_A, 2
    .byte SPR_PUFF_A, SPR_PUFF_B, 0
    .byte SPR_SPARK_A, SPR_SPARK_B, 1
    .byte SPR_RING_A, SPR_RING_A, 1
    .byte SPR_STAR_B, SPR_STAR_A, 1

obj_draw:
    ; フレームごとに走査の向きを変えて，ちらつきを分散させる
    ldx #NOBJ-1
@loop:
    stx obj_i
    lda frame_cnt
    and #1
    beq :+
    lda #NOBJ-1
    sec
    sbc obj_i
    tax
:   lda o_type,x
    bne @fx1842_3
    jmp @next
@fx1842_3:
    cmp #OT_GATE
    bne @fx1844_2
    jmp @next
@fx1844_2:
    cmp #OT_PUFF
    beq @isfx
    cmp #OT_SPARK
    beq @isfx
    ldy draw_pass
    beq @go
    jmp @next
@isfx:
    ldy draw_pass
    bne @go
    jmp @next
@go:
    sta tmp2
    sec
    lda o_xl,x
    sbc cam_lo
    sta sx_lo
    lda o_xh,x
    sbc cam_hi
    beq @fx1852_1
    jmp @next
@fx1852_1:
    lda o_y,x
    sta draw_y
    lda tmp2
    cmp #OT_MOYA
    bcs :+
    ; アイテムは上下にふわふわ
    lda o_p,x
    lsr a
    and #63
    tay
    lda sin64,y
    cmp #$80
    ror a
    cmp #$80
    ror a
    cmp #$80
    ror a
    clc
    adc draw_y
    sta draw_y
:   lda tmp2
    asl a
    clc
    adc tmp2
    tay
    lda obj_tile+2,y
    sta tmp1
    lda o_p,x
    and #8
    beq :+
    iny
:   lda obj_tile,y
    sta tmp0
    lda tmp2
    cmp #OT_NOTE
    beq @one
    cmp #OT_BULLET
    beq @one
    cmp #OT_PUFF
    beq @one
    cmp #OT_SPARK
    beq @one
    cmp #OT_GOAL
    beq @goal
    jsr put16
    jmp @next
@one:
    lda tmp2
    cmp #OT_NOTE
    bne :+
    lda sx_lo
    clc
    adc #4
    bcs @next
    sta sx_lo
:   lda tmp0
    jsr put8
    jmp @next
@goal:
    ; 輪: 左半分 + 反転した右半分を 3 段
    lda #72
    sta draw_y
:   lda tmp0
    jsr put8
    lda sx_lo
    clc
    adc #8
    sta sx_lo
    lda #$41
    sta tmp1
    lda tmp0
    jsr put8
    lda #1
    sta tmp1
    lda sx_lo
    sec
    sbc #8
    sta sx_lo
    lda draw_y
    clc
    adc #16
    sta draw_y
    cmp #72+48
    bne :-
@next:
    ldx obj_i
    dex
    bmi :+
    jmp @loop
:   rts

; ---------------------------------------------------------------------
; 遠景スプライト (BG の後ろ)
far_init:
    ldx #NFAR-1
:   jsr rand
    sta far_x,x
    jsr far_newy
    dex
    bpl :-
    rts
far_newy:
    ; 番号ごとに高さの段を分けて，遠景どうしが同じ走査線に並ばないようにする
    jsr rand
    and #7
    sta tmp0
    txa
    asl a
    asl a
    sta tmp1
    asl a
    asl a
    clc
    adc tmp1                ; x20
    clc
    adc tmp0
    adc #28
    sta far_y,x
    rts

far_update:
    ldx far_n
    dex
@loop:
    stx obj_i
    ; 速さは番号で変える (奥ほど遅い)
    txa
    and #3
    tay
    lda far_xf,x
    sec
    sbc far_speed,y
    sta far_xf,x
    bcs :+
    dec far_x,x
    lda far_x,x
    cmp #$FF
    bne :+
    jsr far_newy
:   lda far_x,x
    sta sx_lo
    lda far_y,x
    sta draw_y
    lda #$23                ; BG の後ろ, パレット 3
    sta tmp1
    lda far_kind
    bne @star
    lda #SPR_FAR_CLOUD
    sta tmp0
    jsr put16
    jmp @next
@star:
    txa
    and #3
    tay
    lda far_tiles,y
    cpy #2
    bne @put
    pha
    txa
    asl a
    asl a
    asl a
    adc frame_cnt
    and #$20
    beq @tw
    pla
    jmp @put
@tw:
    pla
    lda #SPR_FAR_DOT2
@put:
    jsr put8
@next:
    ldx obj_i
    dex
    bpl @loop
    rts
far_speed: .byte 40, 80, 120, 160
far_tiles: .byte SPR_FAR_DOT, SPR_FAR_DOT2, SPR_FAR_TW, SPR_FAR_DOT

; ---------------------------------------------------------------------
; 帯テーブル
build_bands:
    lda band_act
    eor #MAXBAND
    sta band_next
    tax
    ; 帯 0 = HUD
    lda #0
    sta band_line,x
    sta band_w1,x
    sta band_y,x
    sta band_x,x
    sta band_w4,x
    lda #MASK_ON
    sta band_m,x
    lda #$50
    sta band_n,x
    inx
    ldy #2
@band:
    lda stg_misc,y          ; 最初の行 (px)
    bne :+
    jmp @end
:   sta tmp0
    lda stg_misc+1,y
    sta tmp1                ; 種類
    sty tmp5
    ; ---- X スクロール ----
    and #$7F
    cmp #1
    bne :+
    lda cam_lo
    jmp @gotx
:   cmp #2
    bne :+
    lda cam_hi
    lsr a
    lda cam_lo
    ror a
    clc
    adc cam_lo
    jmp @gotx
:   cmp #3
    bne :+
    lda cam_lo
    asl a
    jmp @gotx
:   cmp #4
    bne :+
    lda cam_lo
    asl a
    clc
    adc cam_lo
    jmp @gotx
:   lda cam_hi
    lsr a
    lda cam_lo
    ror a
@gotx:
    sta tmp2
    lda tmp1
    bmi @wave
    lda tmp1
    cmp #1
    bne @plain
    ; 主帯: ゆれ・ボス
    lda shake
    beq :+
    and #2
    beq :+
    inc tmp2
    inc tmp2
:   lda boss_on
    cmp #2
    bcc @plain
    jsr boss_band
    jmp @nextband
@plain:
    lda tmp0
    sta tmp3                ; Y
    jsr @emit
    jmp @nextband
@wave:
    ; 4 ラインごとに X をずらす (水面)
    lda stg_misc+2,y
    bne :+
    lda #240
:   sta tmp6                ; 帯の終わり
    lda frame_cnt
    lsr a
    lsr a
    lsr a
    sta tmp7
@wl:
    lda tmp0
    sta tmp3
    lda tmp7
    and #7
    tay
    lda tmp2
    pha
    clc
    adc wave8,y
    sta tmp2
    jsr @emit
    lda #MASK_ON|$80        ; 水面は青を強調
    sta band_m-1,x
    pla
    sta tmp2
    inc tmp7
    lda tmp0
    clc
    adc #4
    sta tmp0
    cmp tmp6
    bcc @wl
@nextband:
    ldy tmp5
    iny
    iny
    cpy #16
    beq @end
    jmp @band
@end:
    lda #0
    sta band_line,x
    rts
; 1 帯ぶん書く: tmp0=最初のライン, tmp2=X, tmp3=Y
@emit:
    lda tmp0
    sec
    sbc #1
    sta band_line,x
    lda #0
    sta band_w1,x
    lda tmp3
    sta band_y,x
    and #$F8
    asl a
    asl a
    sta tmp4
    lda tmp2
    sta band_x,x
    lsr a
    lsr a
    lsr a
    ora tmp4
    sta band_w4,x
    lda #MASK_ON
    sta band_m,x
    lda #$50
    sta band_n,x
    inx
    rts

; ---------------------------------------------------------------------
; HUD
HUD_ROW1 = $2020
HUD_ROW2 = $2040

; 画面を消している間に HUD 全体を描く
hud_draw_all:
    lda #$80
    sta PPUCTRL
    lda #$20
    sta PPUADDR
    lda #$00
    sta PPUADDR
    ldx #0
:   lda hud_init,x
    sta PPUDATA
    inx
    cpx #96
    bne :-
    lda #2
    sta M5_EXMODE
    lda #HUD_EX
    ldx #95
:   sta M5_EXRAM,x
    dex
    bpl :-
    lda #1
    sta M5_EXMODE
    lda #$FF
    sta hud_dirty
    ; ステージ番号
    lda #$20
    sta PPUADDR
    lda #$48
    sta PPUADDR
    lda stage
    clc
    adc #'1'
    sta PPUDATA
    rts
hud_init:
    .res 32, 0              ; 行 0 は空白 (画面の上端はテレビに映らないことが多い)
    .byte "  ", IC_HEART0, IC_HEART0, IC_HEART0, IC_HEART0, IC_HEART0, "   000000    ", IC_STAR, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, IC_GEMPTY, "   "
    .byte "  STAGE 1            ", IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_PEMPTY, IC_FLAG, "  "

; 変わった所だけを VRAM キューへ (1 フレームに 1 項目)
hud_update:
    lda vq_len
    beq :+
    rts
:   lda hud_dirty
    lsr a
    bcc @n1
    ; ---- ハート ----
    lda hud_dirty
    and #$FE
    sta hud_dirty
    ldx #>(HUD_ROW1+2)
    ldy #<(HUD_ROW1+2)
    lda #HEART_MAX
    jsr vq_begin
    ldy #0
:   lda #IC_HEART
    cpy hearts
    bcc :+
    lda #IC_HEART0
:   sta vq,x
    inx
    iny
    cpy #HEART_MAX
    bne :--
    jmp vq_end
@n1:
    lsr a
    bcc @n2
    ; ---- 得点 ----
    lda hud_dirty
    and #$FD
    sta hud_dirty
    ldx #>(HUD_ROW1+10)
    ldy #<(HUD_ROW1+10)
    lda #6
    jsr vq_begin
    ldy #0
:   lda score,y
    ora #$30
    sta vq,x
    inx
    iny
    cpy #6
    bne :-
    jmp vq_end
@n2:
    lsr a
    bcc @n3
    ; ---- ゲージ ----
    lda hud_dirty
    and #$FB
    sta hud_dirty
    ldx #>(HUD_ROW1+21)
    ldy #<(HUD_ROW1+21)
    lda #GAUGE_MAX
    jsr vq_begin
    ldy #0
:   lda #IC_GFULL
    cpy gauge
    bcc :+
    lda #IC_GEMPTY
:   sta vq,x
    inx
    iny
    cpy #GAUGE_MAX
    bne :--
    jmp vq_end
@n3:
    lsr a
    bcc @n4
    ; ---- コンボ ----
    lda hud_dirty
    and #$F7
    sta hud_dirty
    ldx #>(HUD_ROW2+11)
    ldy #<(HUD_ROW2+11)
    lda #8
    jsr vq_begin
    lda combo
    cmp #2
    bcs :++
    lda #' '
    ldy #8
:   sta vq,x
    inx
    dey
    bne :-
    jmp vq_end
:   ldy #0
:   lda combo_txt,y
    sta vq,x
    inx
    iny
    cpy #6
    bne :-
    ; 2 桁の 10 進
    lda combo
    ldy #'0'
:   cmp #10
    bcc :+
    sbc #10
    iny
    bne :-
:   pha
    tya
    sta vq,x
    inx
    pla
    ora #$30
    sta vq,x
    inx
    jmp vq_end
@n4:
    lsr a
    bcc @done
    ; ---- 進行バー / ボスの体力 ----
    lda hud_dirty
    and #$EF
    sta hud_dirty
    lda boss_on
    cmp #2
    bcs @bosshp
    lda prog_cnt
    cmp prog_per
    bcc @done
    lda #0
    sta prog_cnt
    lda prog_cell
    cmp #8
    bcs @done
    inc prog_cell
    ldx #>(HUD_ROW2+21)
    ldy #<(HUD_ROW2+21)
    lda #8
    jsr vq_begin
    ldy #0
:   lda #IC_PFULL
    cpy prog_cell
    bcc :+
    lda #IC_PEMPTY
:   sta vq,x
    inx
    iny
    cpy #8
    bne :--
    jmp vq_end
@bosshp:
    ldx #>(HUD_ROW2+21)
    ldy #<(HUD_ROW2+21)
    lda #8
    jsr vq_begin
    ldy #0
:   lda #IC_BFULL
    cpy boss_hp
    bcc :+
    lda #IC_BEMPTY
:   sta vq,x
    inx
    iny
    cpy #8
    bne :--
    jmp vq_end
@done:
    rts
combo_txt: .byte "COMBO "

.include "boss.s"
