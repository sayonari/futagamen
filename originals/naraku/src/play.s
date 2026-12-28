; 進行：題名 → 口上 → 幕あき → 芝居 → 見得 → 幕 → 番付
.segment "CODE"
game:
  jsr hide
  jsr optload
  jsr base_load
  lda #SONG_TITLE
  jsr play_song
  lda #$0f
  ldx #31
: sta palsrc,x
  sta palbuf,x
  dex
  bpl :-
  lda #4
  sta fadeall
  lda #1
  sta curt
  inc palch
  lda #0
  sta io_act
  jsr curtain_set
  lda #0
  sta vlen
  sta vbuf
  lda #1
  sta ppuon
  sta $E000
  cli
  lda #$a0
  sta $2000
  jsr fadein
title:
  lda #0
  sta io_mode
  sta io_boss
  sta io_ph
  sta b1nt
  sta bs_on
  sta sea
  sta hfly
  sta side
  sta rev_p
  sta rev_on
  sta stop
  sta stormy
  sta io_tools
  sta heat
  sta sn_e
  sta capt
  sta lx
  sta lxd
  ldx #5
: sta sc,x
  dex
  bpl :-
  sta o_act
  lda #SET_TITLE
  jsr set_load
  lda #$ff
  sta capq
  lda #SONG_TITLE
  jsr play_song
  jsr curtain_open
@l:
  lda frame            ; 下の板：選んだ演目，難しさ，始め方をかわるがわる
  asl
  lda #TX_ACT
  bcc @ca
  bit frame
  lda #TX_START
  bvs @cs
  lda #TX_DIFF
  clc
  adc io_diff
  bne @cs
@ca:
  clc
  adc io_act
@cs:
  cmp capid
  beq :+
  sta capq
: lda #255
  sta capt
  lda padn
  and #BT_RIGHT
  beq :+
  ldx io_act
  inx
  cpx #6
  bcc @s
  ldx #0
@s: stx io_act
  lda #0
  sta frame
  SFX SE_KI
: lda padn
  and #BT_LEFT
  beq :+
  ldx io_act
  dex
  bpl @s
  ldx #5
  bne @s
: lda padn
  and #BT_SEL
  beq :+
  lda lang
  eor #1
  jsr picklang
  SFX SE_KI
: lda o_lang           ; 下画面から：1,2 は本人の選択．3,4 は端末の設定で，本人がまだ選んでいないときだけ合わせる
  beq :++
  cmp #3
  bcc :+
  tax
  lda io_opt
  lsr
  txa
  bcs @ol
  and #1
  jsr setlang
  lda io_opt
  ora #2
  sta io_opt
  bne @ol
: and #1
  jsr picklang
@ol:
  lda #0
  sta o_lang
: lda padn             ; 上下：難しさ
  and #BT_UP|BT_DOWN
  beq :+
  lda io_diff
  eor #1
  jmp @df
: lda o_diff
  beq :+
  and #1
@df:
  jsr pickdiff
  lda #0
  sta o_diff
  lda #$80             ; いま選んだものをすぐ見せる
  sta frame
  SFX SE_KI
: lda o_act            ; 下画面の番付から選ばれた
  beq :+
  sec
  sbc #1
  cmp #6
  bcs :+
  sta io_act
  lda #0
  sta o_act
  beq @go
: lda padn
  and #BT_START|BT_A
  bne @go
  lda frame
  and #63
  bne :+
  lda #40
  sta sn_e
  lda #1
  sta sn_kind
: jsr calm
  jmp @l
@go:
  SFX SE_GOOD
  jsr curtain_close
act_loop:
  jsr play_act
  bcc :+
  jmp title
:
  inc io_act
  lda io_act
  cmp #6
  bcc act_loop
  jsr ending
  lda #0
  sta io_act
  jmp title

; ---- 言葉と難しさ：電池の控え REC = 'N','R',言葉（$ff=まだ選んでいない）,難しさ,検査（最後に書く） ----
REC = $6000
setlang:
  sta lang
  sta io_lang
  lda #0
  sta capid
  rts
picklang:
  jsr setlang
  lda io_opt
  ora #1
  sta io_opt
  bne optsave
pickdiff:
  sta io_diff
optsave:
  lda #0
  sta REC
  lda #'R'
  sta REC+1
  lda io_opt
  lsr
  lda lang
  bcs :+
  lda #$ff
: sta REC+2
  lda io_diff
  sta REC+3
  jsr optsum
  sta REC+4
  lda #'N'
  sta REC
  rts
optsum:
  lda REC+2
  eor REC+3
  eor #$5a
  rts
optload:
  lda REC
  cmp #'N'
  bne @r
  lda REC+1
  cmp #'R'
  bne @r
  jsr optsum
  cmp REC+4
  bne @r
  lda REC+3
  and #1
  sta io_diff
  lda REC+2
  bmi @r
  and #1
  sta lang
  sta io_lang
  lda #1
  sta io_opt
@r: rts

; ---- 静かな 1 コマ（幕間） ----
calm:
  jsr desk_in
  jsr snow
  jsr parts
  jsr audience
  jsr hud_run
  jsr stream
  lda #0
  sta oi
  jsr mice_show
  jsr draw_parts
  ldx oi
  jsr hiderest
  jsr io_out
  jmp waitf
calmn:                 ; X コマ
  txa
  pha
  jsr calm
  pla
  tax
  dex
  bne calmn
  rts
wait_stream:
: jsr calm
  lda st_n
  bne :-
  rts
; 幕の前の黒衣ねずみ
mice_show:
  lda curt
  bne :+
  rts
: lda #20
  jsr @one
  lda #236
@one:
  sta sp_x
  lda #158
  sta sp_y
  lda #3
  sta sp_a
  lda frame
  lsr
  lsr
  lsr
  lsr
  and #1
  asl
  asl
  adc #PC_MOUSE
  sta sp_t
  jmp spr16

io_out:
  lda heat
  sta io_heat
  lda hp
  sta io_hp
  lda ki
  sta io_ki
  lda kimax
  sta io_kim
  lda hx
  sta io_hx
  lda hy
  sta io_hy
  lda hst
  sta io_hst
  lda hform
  sta io_form
  lda side
  sta io_side
  lda lf_h
  sta io_lh
  lda lf_h+1
  sta io_lh+1
  lda lf_h+2
  sta io_lh+2
  lda rev_p
  sta io_bon
  lda lx
  sta io_lx
  lda sn_e
  sta io_snow
  lda cq_t
  sta io_cq
  lda cq_p
  sta io_cp
  lda cq_r
  sta io_cr
  lda cq_n
  sta io_cn
  lda cq_s
  sta io_cs
  lda bs_on
  sta io_boss
  lda bs_x
  sta io_bx
  lda bs_open
  sta io_bopen
  lda dark
  sta io_dark
  ; 点を 2 進に（10 文単位：上 5 桁）
  lda frame
  and #7
  bne @e
  sta t0
  sta t1
  ldx #0
@d:
  lda t0               ; ×10
  asl
  rol t1
  sta t2
  ldy t1
  sty t3
  asl
  rol t1
  asl
  rol t1
  clc
  adc t2
  sta t0
  lda t1
  adc t3
  sta t1
  lda t0
  clc
  adc sc,x
  sta t0
  bcc :+
  inc t1
: inx
  cpx #5
  bne @d
  lda t0
  sta io_sc
  lda t1
  sta io_sc+1
@e:
  ldx #5
: lda e_x,x
  sta io_ex,x
  lda e_t,x
  beq :+
  ldy e_st,x
  cpy #ES_FLY
  bcc :+
  lda #0
: sta io_et,x
  dex
  bpl :--
  rts

fadein:
  ldx #4
@l:
  stx fadeall
  ldx #4
  jsr calmn
  ldx fadeall
  dex
  bpl @l
  rts

; ---- 画面の土台を読む（表示は消えている） ----
base_load:
  jsr screen_off
  BANKA #BK_BASE
  lda #<base_nt
  sta ptr
  lda #>base_nt
  sta ptr+1
  bit $2002
  lda #$20
  sta $2006
  lda #0
  sta $2006
  ldx #8
  tay
: lda (ptr),y
  sta $2007
  iny
  bne :-
  inc ptr+1
  dex
  bne :-
  rts

; ---- 組（書き割り）を読む：A=番号．色・絵の表・せりの表と，裏の面の流しこみ ----
set_load:
  sta set_no
  asl
  tax
  lda set_tab,x
  sta ptr
  lda set_tab+1,x
  sta ptr+1
  ldy #0
  ldx #0
: lda (ptr),y          ; 表の番号, 表の絵 lo/hi, 裏 lo/hi, R0,R1,Z0,Z1,Z1b, 動く絵 R4,R5
  sta set_bk,x
  iny
  inx
  cpx #10
  bne :-
  lda (ptr),y
  sta rs4
  iny
  lda (ptr),y
  sta rs5
  iny
  ldx #0
: lda (ptr),y
  sta palsrc,x
  iny
  inx
  cpx #32
  bne :-
  ldx #0
: lda (ptr),y
  sta ltab,x
  iny
  inx
  cpx #48
  bne :-
  ldx #0
: lda (ptr),y          ; 相手の絵の表 4，弱い所 x,y,w,h
  sta bs_page,x
  iny
  inx
  cpx #8
  bne :-
  lda #CHR_FX
  sta rs3
  inc palch
  jmp formpal
; 裏の面へ
set_back:
  lda set_b+1
  beq @r
  sta ptr2+1
  lda set_b
  sta ptr2
  ldx set_bk
  lda #1
  jsr stream_to
@r: rts
set_front:
  lda set_a
  sta ptr2
  lda set_a+1
  sta ptr2+1
  ldx set_bk
  lda #0
  jmp stream_to

; 幕を一気に描く（消灯中だけ）
curtain_set:
  bit $2002
  lda #$a0
  sta $2000
  lda #$20
  sta $2006
  lda #$80
  sta $2006
  ldy #20
@r:
  ldx #0
: lda curtl,x
  sta $2007
  inx
  cpx #32
  bne :-
  dey
  bne @r
  rts
curtl:
.repeat 32,I
  .byte T_CUR+(I .mod 6)
.endrepeat

; ---- 引幕を開ける：左から 1 列ずつ ----
curtain_open:
  lda #0
  sta dark
  lda #28              ; 柝：だんだん速く
  sta mt
: SFX SE_KI
  ldx mt
  jsr calmn
  lda mt
  sec
  sbc #4
  sta mt
  cmp #4
  bcs :-
  lda #0
  sta curt
  sta mt
  SFX SE_CURT
@c:
  jsr curt_col
  jsr calm
  inc mt
  lda mt
  cmp #32
  bne @c
  rts
curt_col:              ; mt 列目を舞台の絵に
  lda #$80             ; 縦書きの印
  ora #$20
  sta t3
  lda mt
  ora #$80
  sta t2
  lda #20
  jsr vhead
  BANKA set_bk
  lda set_a
  clc
  adc mt
  sta ptr
  lda set_a+1
  adc #0
  sta ptr+1
  ldy #0
  sty t4
: lda (ptr),y
  sta vbuf,x
  inx
  lda ptr
  clc
  adc #32
  sta ptr
  bcc :+
  inc ptr+1
: inc t4
  lda t4
  cmp #20
  bne :--
  ; 色の組：奇数列で 16 画素ぶん
  lda mt
  lsr
  bcs :+
  rts
: lsr                  ; 列/4, C=右半分
  sta t5
  lda #$ff
  bcs :+
  lda #$33
: sta t6
  lda set_a
  clc
  adc #<(640)
  sta ptr
  lda set_a+1
  adc #>(640)
  sta ptr+1
  lda #0
  sta t4
@a:
  lda t4
  asl
  asl
  asl
  clc
  adc t5
  tay
  adc #$c8
  sta t2
  lda #$23
  sta t3
  lda #1
  jsr vhead
  lda (ptr),y
  and t6
  sta vbuf,x
  inc t4
  lda t4
  cmp #5
  bne @a
  rts
; ---- 引幕を閉める：右から．いま見えている面に ----
curtain_close:
  jsr hide_all
  lda #31
  sta mt
  SFX SE_CURT
@c:
  lda side
  asl
  asl
  ora #$a0
  sta t3
  lda mt
  ora #$80
  sta t2
  lda #20
  jsr vhead
  ldy mt
  lda curtl,y
  ldy #20
: sta vbuf,x
  inx
  dey
  bne :-
  lda mt
  lsr
  bcs @n
  lsr
  sta t5
  lda #0
  bcc :+
  lda #$33             ; 右半分だけ幕：左は元の色のまま（近い色で足りる）
: sta t6
  lda #0
  sta t4
@a:
  lda t4
  asl
  asl
  asl
  clc
  adc t5
  tay
  adc #$c8
  sta t2
  lda side
  asl
  asl
  ora #$23
  sta t3
  lda #1
  jsr vhead
  lda t6
  beq :+
  BANKA set_bk
  jsr attr_src
  lda (ptr),y
  and #$33
: sta vbuf,x
  inc t4
  lda t4
  cmp #5
  bne @a
@n:
  jsr calm
  dec mt
  bpl @c
  lda #1
  sta curt
  lda #0
  sta b1nt
  sta dark
  sta bs_on
  sta bs_x
  sta bs_y
  sta bs_bob
  sta io_boss
  SFX SE_KI
  lda side
  beq :+
  ; もう片方の面にも幕を流しこんでから戻す
  lda #<cur_nt
  sta ptr2
  lda #>cur_nt
  sta ptr2+1
  ldx #BK_BASE
  lda #0
  jsr stream_to
  jsr wait_stream
  lda #0
  sta side
: rts
attr_src:
  lda side
  beq :+
  lda set_b
  clc
  adc #<640
  sta ptr
  lda set_b+1
  adc #>640
  sta ptr+1
  rts
: lda set_a
  clc
  adc #<640
  sta ptr
  lda set_a+1
  adc #>640
  sta ptr+1
  rts
hide_all:
  ldx #NE-1
  lda #0
: sta e_t,x
  dex
  bpl :-
  ldx #NS-1
: sta s_t,x
  dex
  bpl :-
  sta cq_t
  sta sign_t
  sta hfly
  sta lx
  sta lxd
  sta flash
  rts

; ---- 口上の板：A=文の番号 ----
panel:
  sta mj
  lda #0
  sta mt
@row:
  jsr panel_row
  jsr calm
  inc mt
  lda mt
  cmp #11
  bne @row
  rts
panel_adr:             ; 5 行目＋mt の 3 列目
  lda mt
  clc
  adc #5
  sta t0
  lsr
  lsr
  lsr
  ora #$20
  sta t3
  lda t0
  asl
  asl
  asl
  asl
  asl
  ora #3
  sta t2
  lda #26
  jmp vhead
panel_row:
  jsr panel_adr
  lda mt
  beq @top
  cmp #10
  beq @bot
  lda #T_PNL+3
  sta vbuf,x
  inx
  lda mt
  sec
  sbc #2
  bcc @blank
  cmp #7
  bcs @blank
  sta t4
  jsr story_adr
  ldy #0
: lda (ptr),y
  sta vbuf,x
  inx
  iny
  cpy #24
  bne :-
  beq @e
@blank:
  ldy #24
  lda #1
  jsr @fill
@e:
  lda #T_PNL+4
  sta vbuf,x
  rts
@top:
  lda #T_PNL
  bne :+
@bot:
  lda #T_PNL+5
: sta vbuf,x
  sta t4
  inx
  inc t4
  lda t4
  ldy #24
  jsr @fill
  clc
  adc #1
  sta vbuf,x
  rts
@fill:
: sta vbuf,x
  inx
  dey
  bne :-
  rts
story_adr:             ; ptr = 口上の表 + mj*168 + t4*24
  stx t7
  BANKA #BK_SCR
  lda #<story_ja
  sta ptr
  lda #>story_ja
  sta ptr+1
  lda lang
  beq :+
  BANKA #BK_BASE
  lda #<story_en
  sta ptr
  lda #>story_en
  sta ptr+1
: ldx mj
  beq @l
: lda ptr
  clc
  adc #168
  sta ptr
  bcc :+
  inc ptr+1
: dex
  bne :--
@l:
  ldx t4
  beq @r
: lda ptr
  clc
  adc #24
  sta ptr
  bcc :+
  inc ptr+1
: dex
  bne :--
@r: ldx t7
  rts
panel_off:
  lda #10
  sta mt
@row:
  jsr panel_adr
  ldy #3
: lda curtl,y
  sta vbuf,x
  inx
  iny
  cpy #29
  bne :-
  jsr calm
  dec mt
  bpl @row
  rts
; 板を出して START か A を待つ（X×8 コマで自動）
panel_wait:
  stx mj
  lda #0
  sta mt
@l:
  jsr calm
  lda o_act            ; 下画面にさわっても進む
  beq :+
  lda #0
  sta o_act
  beq @r
: lda padn
  and #BT_START|BT_A
  bne @r
  inc mt
  lda mt
  and #7
  bne @l
  dec mj
  bne @l
@r: rts

; ---- 1 演目．C=1 なら題名へ戻る ----
play_act:
  lda #M_STORY
  sta io_mode
  lda #0
  sta heat
  sta io_best
  sta io_cues
  sta io_hits
  sta io_laf
  sta io_ph
  sta over_n
  ldx #5
: sta sc,x
  dex
  bpl :-
  lda #$ff
  sta capq
  jsr act_ready
  lda #SONG_STORY
  jsr play_song
  lda io_act
  jsr panel
  jsr set_back
  ldx #120
  jsr panel_wait
  jsr panel_off
  ldx io_act
  lda act_lo,x
  sta cp_lo
  lda act_hi,x
  sta cp_hi
@again:
  lda #$ff
  sta songid
  jsr song_off
  jsr act_sea_set
  jsr stage_ready
  jsr curtain_open
  lda #M_PLAY
  sta io_mode
  lda #H_AUTO          ; 花道から
  sta hst
  ldx #14
  lda sea
  beq :+
  ldx #40              ; 海の幕：左の舟の上から
  lda #20
  sta lf_a
  sta lf_h
: ldy io_act
  lda act_fly,y
  sta hfly
  beq :+
  ldx #40
  lda #100
  sta hy
: stx hx
  lda #56
  sta ht
  lda #1
  sta warpact
  lda #SH_MATTE
  jsr shout
  jsr play_loop
  bcc @clear
  ; 幕！
  lda #M_OVER
  sta io_mode
  lda over_n
  cmp #3
  bcs :+
  inc over_n
:
  jsr song_off
  jsr curtain_close
  lda #SONG_OVER
  jsr play_song
  jsr act_ready
  lda #ST_OVER
  jsr panel
  jsr set_back
  ldx #250
  jsr panel_wait
  jsr panel_off
  lda #20
  sta heat
  jmp @again
@clear:
  jsr finale
  lda #M_RESULT
  sta io_mode
  jsr curtain_close
  jsr result
  clc
  rts
song_off:
  lda #$ff
  jmp play_song
act_ready:             ; 演目の組を読む
  ldx io_act
  inx
  txa
  jsr set_load
  lda io_act
  jmp act_vars
act_sea_set:
  ldx io_act
  lda act_sea,x
  sta sea
  rts
act_vars:
  tax
  lda act_snow,x
  sta sn_kind
  rts
hpmaxt: .byte 5, 7     ; 提灯の数：ふつう，やさしい
hpbosst: .byte 4, 6
stage_ready:
  jsr hero_reset
  jsr hide_all
  ldx io_diff
  lda hpmaxt,x
  sta hp
  sta io_hpm
  lda #12
  sta kimax
  lda #0
  sta ki
  sta io_boss
  sta bs_on
  sta bs_die
  sta sn_e
  sta sn_cov
  sta rev_on
  sta rev_p
  sta rev_a
  sta trans
  sta actend
  sta dark
  sta shake
  sta stormy
  sta io_ph
  sta bs_x
  sta bs_y
  sta bs_bob
  sta io_tools
  sta coins
  sta vm_w
  sta vm_q
  sta vm_on+1
  ldx #2
: sta lf_h,x
  sta lf_a,x
  sta lf_d,x
  sta lf_v,x
  dex
  bpl :-
  lda #$ff
  sta o_lift
  sta o_lift+1
  sta o_lift+2
  sta o_wire
  inc io_lrs
  lda cp_lo
  sta vm_lo
  lda cp_hi
  sta vm_hi
  lda #1
  sta vm_on
  jsr floor_reset
  lda #100
  sta ropeY
  ; 床を描き直す
  lda #$00
  sta t2
  lda #$23
  sta t3
  lda #32
  jsr vhead
  ldy #0
: lda flo,y
  sta vbuf,x
  inx
  iny
  cpy #32
  bne :-
  rts

; ---- 芝居の間．C=0 済んだ C=1 倒れた ----
play_loop:
  lda padn
  and #BT_START
  beq :+
  jsr pause
: jsr pl_frame
  lda trans
  beq :+
  jsr do_trans
: lda actend
  beq :+
  clc
  rts
: lda hst
  cmp #H_DOWN
  bne play_loop
  lda ht
  cmp #90
  bcc play_loop
  sec
  rts
pause:
  lda #1
  sta io_pause
  SFX SE_KI
  lda mus_on
  pha
  lda #0
  sta mus_on
  jsr silence
@l:
  jsr hud_run
  jsr io_out
  jsr waitf
  lda padn
  and #BT_START
  beq @l
  pla
  sta mus_on
  lda #0
  sta io_pause
  sta padn
  rts

pl_frame:
  jsr desk_in
  jsr vm_run
  jsr lifts
  jsr revolve
  jsr snow
  jsr cue_run
  lda hst
  cmp #H_AUTO
  beq :+
  lda warpact
  beq :+
  dec warpact
: jsr hero
  lda stop
  beq :+
  dec stop
: jsr foes
  jsr shots
  jsr parts
  jsr boss_run
  jsr heat_run
  jsr zabuton
  jsr audience
  jsr light_run
  jsr hud_run
  jsr stream
  lda #0
  sta oi
  jsr draw_sign
  jsr draw_hero
  jsr draw_shots
  jsr draw_foes
  jsr draw_parts
  ldx oi
  jsr hiderest
  jsr io_out
  jmp waitf

; 客席から：わいたら おひねり，しらけたら 座布団
zabuton:
  lda frame
  bne @r
  lda bs_die
  bne @r
  lda io_lv
  cmp #3
  bcs @coin
  cmp #0
  bne @r
  lda bs_on
  bne @r
  lda heat
  cmp #8
  bcs @r
  lda #ST_ZABU
  bne @go
@coin:
  lda #ST_COIN
@go:
  pha
  jsr rand
  and #127
  clc
  adc #60
  sta t4
  lda #210
  sta t5
  pla
  sta t6
  jsr shot
  bcc @r
  lda #<-8
  sta s_vy,y
  lda #8
  ldx rnd
  bpl :+
  lda #<-8
: sta s_vx,y
  SFX SE_FAN
@r: rts

; ねずみの看板
draw_sign:
  lda sign_t
  bne :+
  rts
: lda #232
  sta t4
  lda sign_k
  cmp #Q_LIFT
  bne @p
  ldx o_touchp
  lda cq_t
  beq :+
  lda cq_p
  and #3
  tax
: cpx #3
  bcc :+
  ldx #1
: lda LIFTX,x
  clc
  adc #24
  sta t4
  lda #GND-9
  sec
  sbc lf_h,x
  jmp :+
@p:
  lda #GND-9
: sta t5
  sta sp_y
  lda t4
  sta sp_x
  lda frame
  lsr
  lsr
  lsr
  and #1
  asl
  asl
  adc #PC_MOUSE
  sta sp_t
  lda #3
  sta sp_a
  jsr spr16
  lda t4
  sta sp_x
  lda t5
  sec
  sbc #17
  sta sp_y
  lda frame
  and #16
  beq :+
  dec sp_y
: lda sign_k
  sec
  sbc #1
  asl
  asl
  clc
  adc #PC_SIGN
  sta sp_t
  lda #3
  sta sp_a
  jmp spr16

; ---- 暗転：黒衣ねずみがろうそくを持って道具を運ぶ間に，次の組を流しこむ ----
do_trans:
  jsr hide_all
  lda #$ff
  sta o_lift
  sta o_lift+1
  sta o_lift+2
  inc io_lrs
  lda #0
  sta lf_a
  sta lf_a+1
  sta lf_a+2
  sta mt
  SFX SE_KI
@d:
  jsr tr_frame
  lda mt
  and #7
  bne @d
  inc dark
  lda dark
  cmp #4
  bcc @d
  ; まっくら：せりが下りるまで待つ
: jsr tr_frame
  lda lf_d
  ora lf_d+1
  ora lf_d+2
  bne :-
  lda trset
  jsr set_load
  jsr set_front
  jsr tr_stream
  ldy #0               ; 相手が下がったとき上にのぞく 3 行（両方の面）
: tya
  pha
  and #3
  asl
  asl
  asl
  asl
  asl
  clc
  adc #$20
  sta t2
  pla
  pha
  and #4
  ora #$20
  sta t3
  lda #32
  jsr vhead
  ldy io_act
  lda boss_top,y
  ldy #32
: sta vbuf,x
  inx
  dey
  bne :-
  jsr tr_frame
  pla
  tay
  iny
  cpy #3
  bne :+
  ldy #4
: cpy #7
  bne :---
  jsr set_back
  jsr tr_stream
  lda #0
  sta side
  sta rev_p
  sta rev_on
  sta rev_a
  sta sn_cov
  sta sn_e
  sta stormy
: jsr tr_frame
  lda mt
  cmp #150
  bne :-
  lda trans
  cmp #2
  bne @nb
  lda #1
  sta bs_on
  sta io_ph
  lda #0
  sta bs_x
  sta bs_tx
  sta bs_y
  sta bs_ty
  sta bs_xs
  sta bs_open
  sta bs_hurt
  sta bs_fr
  sta bs_die
  sta bs_bobon
  ldx io_diff
  lda hp               ; 大一番の前に，ねずみが提灯をともす
  cmp hpbosst,x
  bcs :+
  lda hpbosst,x
  sta hp
: lda over_n           ; 倒れるたび，客の声援で相手がひるむ（体力 -8 ずつ，3 回まで）
  asl
  asl
  asl
  eor #$ff
  sec
  adc #48
  sta io_bhp
  sta io_bmax
@nb:
  lda #0
  sta trans
  lda #60
  sta hx
  SFX SE_KI
@u:
  jsr tr_frame
  lda mt
  and #3
  bne @u
  dec dark
  bne @u
  rts
tr_stream:
: jsr tr_frame
  lda st_n
  bne :-
  rts
tr_frame:
  jsr desk_in
  jsr lifts
  jsr audience
  jsr hud_run
  jsr stream
  jsr boss_page
  lda #0
  sta oi
  lda dark
  cmp #3
  bcc @m
  ; ねずみ 3 びき
  lda mt
  jsr @one
  lda mt
  eor #$ff
  jsr @one
  lda mt
  clc
  adc #60
  jsr @one
  jmp @e
@one:
  sta sp_x
  pha
  lda #GND-7
  sta sp_y
  lda frame
  lsr
  lsr
  and #1
  asl
  asl
  adc #PC_MOUSE
  sta sp_t
  lda #3
  sta sp_a
  jsr spr16
  pla
  sta sp_x
  lda #GND-22
  sta sp_y
  lda #PC_CANDLE
  sta sp_t
  lda #3
  sta sp_a
  jmp spr
@m:
  jsr draw_hero
@e:
  ldx oi
  jsr hiderest
  jsr io_out
  jsr waitf
  inc mt
  rts
boss_page:
  lda trans
  bne :+
  rts
: rts

; ---- 大見得：一枚絵を遠見いっぱいに ----
finale:
  jsr hide_all
  lda #$ff
  sta o_lift
  sta o_lift+1
  sta o_lift+2
  lda #GND
  sta hy
  inc io_lrs
  lda #0
  sta lf_a
  sta lf_a+1
  sta lf_a+2
  sta stormy
  sta stop
  sta mt
  lda #FR_MIE0
  sta hfr
: jsr fin_frame        ; 明かりを落として，首を振る
  inc mt
  lda mt
  and #7
  bne :-
  inc dark
  SFX SE_ROLL
  lda dark
  cmp #4
  bne :-
  lda #<face_nt
  sta ptr2
  lda #>face_nt
  sta ptr2+1
  ldx #BK_BASE
  lda side
  eor #1
  jsr stream_to
  lda #0
  sta mt
: jsr fin_frame
  inc mt
  lda mt
  and #15
  bne :+
  SFX SE_ROLL
: lda mt
  cmp #60
  bne :--
  ; バッタリ！
  SFX SE_BATTARI
  lda #1
  sta b1nt
  lda #0
  sta bs_y
  sta bs_bob
  sta dark
  ldx #15
: lda face_pal,x
  sta palsrc,x
  dex
  bpl :-
  inc palch
  lda #4
  sta flash
  lda #20
  sta shake
  lda #40
  jsr heat_add
  lda #SH_NARAKU
  jsr shout
  lda #1
  sta sn_kind
  lda #160
  sta sn_e
  lda #FR_MIE1
  sta hfr
  lda #SONG_CLEAR
  jsr play_song
  lda #0
  sta mt
: jsr fin_frame
  inc mt
  lda mt
  cmp #230
  bne :-
  rts
fin_frame:
  jsr desk_in
  jsr lifts
  jsr snow
  jsr parts
  jsr shots
  jsr heat_run
  jsr audience
  jsr hud_run
  jsr stream
  lda #0
  sta oi
  sta hinv
  jsr draw_hero
  jsr draw_shots
  jsr draw_parts
  ldx oi
  jsr hiderest
  jsr io_out
  jmp waitf

; ---- 番付（結果） ----
result:
  ldx io_lv            ; 評判：盛り上がり＋残った提灯
  lda hp
  cmp #4
  bcs :+
  dex
: cpx #0
  bpl :+
  ldx #0
: stx io_rank
  inc io_clr
  ; 最高記録
  lda io_act
  asl
  asl
  tax
  lda io_sc
  cmp io_rec,x
  lda io_sc+1
  sbc io_rec+1,x
  bcc :+
  lda io_sc
  sta io_rec,x
  lda io_sc+1
  sta io_rec+1,x
: lda io_rank
  clc
  adc #1
  cmp io_rec+2,x
  bcc :+
  sta io_rec+2,x
: lda io_best
  cmp io_rec+3,x
  bcc :+
  sta io_rec+3,x
: lda #SONG_RESULT
  jsr play_song
  lda #ST_RESULT
  jsr panel
  ; 数を書き入れる：点（9 行目 18 列），ぴったり（11 行目），評判（13 行目）
  lda #$33
  sta t2
  lda #$21
  sta t3
  lda #6
  jsr vhead
  ldy #0
: lda sc,y
  clc
  adc #T_DIG
  sta vbuf,x
  inx
  iny
  cpy #6
  bne :-
  jsr calm
  SFX SE_COIN
  ldx #20
  jsr calmn
  lda #$77
  sta t2
  lda #$21
  sta t3
  lda #2
  jsr vhead
  lda io_best
  ldy #0
: cmp #10
  bcc :+
  sbc #10
  iny
  bne :-
: pha
  tya
  clc
  adc #T_DIG
  sta vbuf,x
  pla
  clc
  adc #T_DIG
  sta vbuf+1,x
  jsr calm
  SFX SE_COIN
  ldx #20
  jsr calmn
  lda #$b2
  sta t2
  lda #$21
  sta t3
  lda #8
  jsr vhead
  lda io_rank
  ldy lang
  beq :+
  clc
  adc #4
: asl
  asl
  asl
  tay
  lda #8
  sta t4
: lda rank_tx,y
  sta vbuf,x
  inx
  iny
  dec t4
  bne :-
  jsr calm
  SFX SE_BATTARI
  lda #90
  sta audt
  ldx #200
  jsr panel_wait
  jmp panel_off

; ---- 大団円 ----
ending:
  lda #M_END
  sta io_mode
  lda #SONG_END
  jsr play_song
  lda #ST_END
  jsr panel
  ldx #200
  jsr panel_wait
  jsr panel_off
  lda #ST_END+1
  jsr panel
  ldx #200
  jsr panel_wait
  jsr panel_off
  lda #SET_TITLE
  jsr set_load
  jsr curtain_open
  jsr hero_reset
  lda #128
  sta hx
  lda #100
  sta heat
  lda #1
  sta sn_kind
  lda #0
  sta mt
  sta mj
@l:
  lda #120
  sta sn_e
  lda #100
  sta heat
  lda mt
  bne :+
  lda mj
  cmp #TX_CREDN
  bcs :+
  clc
  adc #TX_CRED
  sta capq
  inc mj
  lda #SH_NARAKU
  jsr shout
: lda mt
  and #64
  beq :+
  lda #FR_MIE1
  bne :++
: lda #FR_IDLE0
: sta hfr
  jsr fin_frame
  inc mt
  lda mj
  cmp #TX_CREDN
  bcc @l
  lda padn
  and #BT_START
  beq @l
  jmp curtain_close
; 明かり（狐の幕だけ）
light_run:
  rts
