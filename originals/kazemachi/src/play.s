; 場面の進み：題名，物語，面，結果，やり直し，おわり
.segment "CODE"
go_mode:              ; A=次の場面．暗転して読みこむ
  sta nextmode
  lda ppumask
  beq :+
  jsr fadeout
: jsr screen_off
  lda nextmode
  sta io_mode
  asl
  tax
  lda inittab,x
  sta ptr
  lda inittab+1,x
  sta ptr+1
  jsr jptr
  lda #3
  sta fade
  lda #1
  sta palch
  lda #0
  sta flash
  sta shake
  sta stop
  sta sc_t
  sta padn
  jsr screen_on
  ldx #3
: txa
  pha
  jsr waitf
  jsr waitf
  jsr waitf
  jsr waitf
  pla
  tax
  dex
  stx fade
  bne :-
  rts
inittab: .word in_title, in_story, in_play, in_result, in_over, in_end, in_menu

; ---------- 題名 ----------
in_title:
  lda #0
  sta brt
  jsr sprbanks
  lda #255
  sta s_fort
  lda #0
  sta io_sel
  lda #0
  sta io_stage
  sta io_boss
  sta io_pause
  LSCR SCR_TITLE, SCR_TITLE_E
  jsr load_screen
  lda #3
  sta lvl
  lda #6
  sta io_wind
  lda #SONG_TITLE
  jmp play_song
md_title:
  inc sc_t
  jsr anim_title
  jsr parade
  lda #0
  sta io_page
  jsr polldiff
  jsr polllang
  bcc :+
  lda #M_TITLE        ; 言葉が変わった：題字を読みなおす
  jmp go_mode
: jsr pollsel
  bcs start_game
  lda padn
  and #BT_SEL
  beq :+
  jsr fliplang
  lda #M_TITLE
  jmp go_mode
: lda padn
  and #BT_START|BT_A
  beq titr
  lda #SFX_CURSOR
  jsr sfx
  lda #M_MENU
  jmp go_mode
titr:
  rts
pollsel:              ; 下画面で選んだ面から → C=1, io_page
  lda io_sel
  beq @n
  cmp #9
  bcs @n
  sec
  sbc #1
  sta io_page
  lda #0
  sta io_sel
  sec
  rts
@n:
  clc
  rts
start_game:           ; io_page の空へ出かける
  lda #SFX_START
  jsr sfx
  lda #2
  sta flash
  ldx #40
: txa
  pha
  jsr waitf
  pla
  tax
  dex
  bne :-
  lda io_page
  sta io_stage
  lda #0
  sta io_clear
  sta io_lag
  lda #M_STORY
  jmp go_mode
anim_title:
  jsr anim_common
  lda r_anim
  and #3
  asl
  clc
  adc #CHR_FORTA
  sta b_r1+2
  rts
; 甲板のイトと，空をわたる生き物の行列（題名・結果・おわり）
parade:
  lda #0
  sta oi
  lda #160
  sta hx
  lda #192
  sta hy
  lda #0
  sta hdir
  sta hvx
  sta hhurt
  sta hinv
  sta hkite
  sta hshot
  sta bolts
  sta hsq
  lda #1
  sta hgnd
  lda pjump
  beq @still
  dec pjump
  tay                 ; ぴょんと跳ぶ
  lda sin64,y
  lsr
  sta t0
  lda hy
  sec
  sbc t0
  sta hy
  lda #0
  sta hgnd
@still:
  lda io_mode
  cmp #M_MENU
  bne :+
  jsr menu_cursor
: jsr hero_draw
  ldx #0
@l:
  lda paradek,x
  bmi @done
  sta t3
  lda paradex,x
  sec
  sbc pscrh
  sta t0
  cmp #240
  bcs @nx             ; 端では消す
  txa
  asl
  asl
  asl
  adc sc_t
  and #63
  tay
  lda sin64,y
  cmp #$80
  ror
  cmp #$80
  ror
  cmp #$80
  ror
  clc
  adc paradey,x
  sta t1
  ldy t3
  lda epalf,y
  sta t2
  lda sc_t
  lsr
  lsr
  lsr
  and #1
  asl
  asl
  sta t4
  tya
  asl
  asl
  asl
  ora #129
  adc t4
  sta t4
  jsr put
  lda t0
  clc
  adc #8
  sta t0
  lda t4
  clc
  adc #2
  jsr put
@nx:
  inx
  bne @l
@done:
  lda sc_t
  and #1
  bne :+
  inc pscrh
: jmp hiderest
paradek: .byte 0,1,0,2,4,0,9,12,$ff
paradex: .byte 20,52,84,116,150,180,212,240
paradey: .byte 100,112,106,98,110,102,108,96
epalf: .byte 1,2,1,2,1,1,2,1,2,1,1,2,1,2
.segment "BSS"
pscrh: .res 1
pjump: .res 1
.segment "CODE"
sprbanks:
  lda #CHR_COMMON
  sta rs3
  lda #CHR_EN1
  sta rs4
  lda #CHR_EN2
  sta rs5
  rts
anim_common:          ; 風車など R1 の 4 コマ
  lda frame
  and #7
  bne :+
  inc r_anim
: rts

; ---------- 物語 ----------
in_story:
  lda #255
  sta s_fort
  jsr sprbanks
  ldx io_page         ; 面の番号は，場面が切りかわってから進める
  stx io_stage
  cpx #8
  bcc :+
  dec io_stage
: lda story_scr,x
  jsr load_screen
  lda io_page
  ldx io_lang         ; 英語の文は 9 つ後ろ
  beq :+
  clc
  adc #9
: tax
  lda story_lo,x
  sta sc_ptr
  lda story_hi,x
  sta sc_ptr+1
  lda #0
  sta sc_l
  sta sc_w
  sta io_boss
  lda #3
  sta lvl
  lda #2
  sta io_wind
  lda #SONG_STORY
  jmp play_song
md_story:
  lda padn
  and #BT_START
  bne @next
  lda sc_w
  beq @type
  cmp #$ff
  beq @wait
  dec sc_w
  lda pad
  and #BT_A|BT_B
  beq @r
  lda #0
  sta sc_w
  beq @type
@wait:                ; 読み終わり待ち
  inc sc_t
  lda sc_t
  and #16
  sta t0
  lda #0
  sta oi
  lda t0
  beq :+
  lda #232
  sta t0
  lda #214
  sta t1
  lda #0
  sta t2
  lda #SL_NEXT*2+1
  jsr put
: jsr hiderest
  lda padn
  and #BT_START|BT_A|BT_B
  beq @r
@next:
  lda #SFX_CURSOR
  jsr sfx
  lda io_page
  cmp #8
  bcs @end
  lda #M_PLAY
  jmp go_mode
@end:
  lda #M_END
  jmp go_mode
@r:
  rts
@type:
  lda sc_ptr
  sta ptr
  lda sc_ptr+1
  sta ptr+1
  ldy #0
  lda (ptr),y
  cmp #$ff
  bne :+
  sta sc_w
  rts
: cmp #$fe            ; 番地を変える
  bne @ch
  iny
  lda (ptr),y
  sta sc_ad+1
  iny
  lda (ptr),y
  sta sc_ad
  lda #12
  sta sc_w
  lda #3
  bne @adv
@ch:
  sta vbuf+3
  lda #1
  sta vbuf
  sta vbuf+4
  lda sc_ad+1
  sta vbuf+1
  sta vbuf+5
  lda sc_ad
  sta vbuf+2
  sec
  sbc #32
  sta vbuf+6
  bcs :+
  dec vbuf+5
: iny
  lda (ptr),y
  sta vbuf+7
  lda #0
  sta vbuf+8
  lda #1
  sta vlen
  inc sc_ad
  lda #3
  sta sc_w
  lda vbuf+3
  cmp #T_SPACE
  beq :+
  lda sc_ad
  and #1
  beq :+
  lda #SFX_TICK
  jsr sfx
: lda #2
@adv:
  clc
  adc sc_ptr
  sta sc_ptr
  bcc :+
  inc sc_ptr+1
: rts

; ---------- 面 ----------
in_play:
  BANKA #BK_STG
  ldx io_stage
  lda stg_scr,x
  jsr load_screen
  ldx io_stage
  lda stg_lo,x
  sta ptr
  lda stg_hi,x
  sta ptr+1
  ldy #0
  lda (ptr),y
  sta t0              ; 曲
  iny
  lda (ptr),y
  sta io_wind
  sta wbase
  iny
  lda (ptr),y
  sta wsw
  iny
  lda (ptr),y
  sta bossid
  iny
  ldx #0
: lda (ptr),y
  sta plats,x
  iny
  inx
  cpx #10
  bne :-
  lda (ptr),y
  sta wleft
  sta io_left
  sta io_total
  iny
  tya
  clc
  adc ptr
  sta wptr
  lda ptr+1
  adc #0
  sta wptr+1
  lda brt
  beq :+
  lda #0
  sta wleft
  sta io_left
: lda t0
  jsr play_song
  jsr plan_init
  lda #0
  ldx #NE-1
: sta e_t,x
  dex
  bpl :-
  ldx #NA-1
: sta a_t,x
  dex
  bpl :-
  ldx #NB-1
: sta b_t,x
  dex
  bpl :-
  ldx #NP-1
: sta p_t,x
  dex
  bpl :-
  sta chtm
  sta chshow
  sta strk
  sta big
  sta flcd
  sta io_chain
  sta io_best
  sta io_cpk
  sta io_score
  sta io_score+1
  sta io_boss
  sta io_bhp
  sta bs_on
  sta clrt
  sta autot
  sta io_pause
  sta io_kills
  sta windi
  ldx io_diff
  lda hpt,x
  sta io_hp
  sta io_hpmax
  lda ent,x
  sta io_en
  lda #8
  sta io_town
  lda #40
  sta io_enmax
  lda io_stage
  clc
  adc #1
  sta io_cards
  sta io_card         ; 新しい札から見せる
  lda #CHR_COMMON
  sta rs3
  lda #CHR_EN1
  sta rs4
  lda #CHR_EN2
  sta rs5
  lda #4
  sta s_fort
  jsr hero_init
  ldx #8              ; 予定を先に埋める
: txa
  pha
  BANK8 #BK_ENEMY
  jsr plan_fill
  pla
  tax
  dex
  bne :-
hpt: .byte 7,5,4       ; 難しさごとの体力と，はじめの電気
ent: .byte 32,20,20
hud_init:             ; 表示が消えているうちに全部書く
  ldx #7
  lda #$fe
: sta hud,x
  dex
  bpl :-
  ldx #4
: txa
  pha
  jsr hud_step
  jsr hud_flush
  pla
  tax
  dex
  bpl :-
  rts
.segment "BSS"
wbase: .res 1
wsw: .res 1
bossid: .res 1
.segment "CODE"

md_play:
  lda padn
  and #BT_START
  beq :+
  lda io_pause
  eor #1
  sta io_pause
  lda #SFX_CURSOR
  jsr sfx
: lda io_pause
  beq :+
  rts
: jsr anim_fort
  lda stop
  beq @go
  dec stop
  jmp @draw
@go:
  lda io_diff         ; やさしい：札の元手が少しずつたまる
  bne :+
  lda frame
  and #63
  bne :+
  lda #1
  jsr addenergy
: jsr plan_tick
  jsr boss_more
  jsr plan_fill
  jsr orders
  jsr spawn
  jsr windstep
  jsr hero_update
  jsr arrows
  jsr enemies
  jsr bullets
  lda bs_on
  beq @nob
  BANK8 #BK_BOSS
  jsr boss_update
  BANK8 #BK_ENEMY
@nob:
  lda chtm
  beq :+
  dec chtm
  bne :+
  lda #0
  sta io_chain
: jsr tension
  jsr judge
@draw:
  lda io_mode
  cmp #M_PLAY
  bne @r
  lda #0
  sta oi
  jsr lbclear         ; 先に置いた物ほど消えない：主人公，弾，凧，矢，生き物，飾り
  jsr hero_draw
  jsr bullet_draw
  jsr kite_draw
  jsr arrow_draw
  lda bs_on
  beq :+
  BANK8 #BK_BOSS
  jsr boss_draw
  BANK8 #BK_ENEMY
: jsr enemy_draw
  jsr strike_draw
  jsr chain_draw
  jsr parts
  jsr hiderest
  lda hx
  sta io_px
  lda frame
  and #3
  bne @r
  jsr hud_step
@r:
  rts
anim_fort:
  jsr anim_common
  ldx s_fort          ; 砦の帯の番号
  lda r_anim
  and #3
  asl
  clc
  adc #CHR_FORTA
  sta b_r1,x
  rts

windstep:             ; 風：面のもと風＋群れごとに変わる
  lda frame
  and #7
  bne @r
  lda windi
  and wsw
  tax
  lda windt,x
  clc
  adc wbase
  sec
  sbc io_wind
  beq @r
  bmi :+
  inc io_wind
  rts
: dec io_wind
@r:
  rts
windt: .byte 0, 4, 8, <-6, <-12, <-20, 14, 2

tension:              ; 近づく嵐で楽器が増える
  ldy #0
  ldx #NE-1
: lda e_t,x
  beq :+
  iny
: dex
  bpl :--
  sty t0
  ldx #0
  ldy #0
@l:
  lda io_plan,x
  beq @n
  cmp #14
  bcs @n
  iny
@n:
  txa
  clc
  adc #6
  tax
  cpx #NQ*6
  bcc @l
  lda t0
  ora bs_on
  beq :+
  lda #1
: sta t1
  cpy #0
  beq :+
  inc t1
: lda t0
  cmp #4
  bcc :+
  inc t1
: lda bs_on
  beq :+
  lda #3
  sta t1
: lda t1
  sta io_tens
  cmp lvl
  beq @r
  bcs @up             ; 増えるのはすぐ，減るのはゆっくり
  lda frame
  and #127
  bne @r
  dec lvl
  rts
@up:
  sta lvl
@r:
  rts

judge:
  lda io_hp
  beq @over
  lda io_town
  beq @over
  lda bs_on
  bne @r
  lda io_left
  bne @r
  lda clrt
  bne @c
  ldx #NE-1
: lda e_t,x
  bne @r
  dex
  bpl :-
  ldx #NSP-1
: lda q_t,x
  bne @r
  dex
  bpl :-
  lda bossid
  beq @c
  lda io_boss
  bne @c
  jmp boss_enter
@c:
  inc clrt
  lda clrt
  cmp #90
  bcc @r
  lda #M_RESULT
  jmp go_mode
@over:
  lda #30
  sta stop
  ldx #45
: txa
  pha
  jsr waitf
  pla
  tax
  dex
  bne :-
  lda #M_OVER
  jmp go_mode
@r:
  rts
boss_enter:           ; 空が暗くなり，大きな嵐が現れる．体力は満タンに
  lda io_hpmax
  sta io_hp
  lda bossid
  sta io_boss
  lda #$ff
  jsr play_song
  lda #SFX_ROAR
  jsr sfx
  jsr fadeout
  jsr screen_off
  ldx io_boss
  lda bos_scr,x
  jsr load_screen
  lda #2
  sta s_fort
  ldx io_boss
  lda bwv_lo,x
  sta ptr
  lda bwv_hi,x
  sta ptr+1
  jsr boss_wave
  BANK8 #BK_BOSS
  jsr boss_begin
  BANK8 #BK_ENEMY
  jsr hud_init
  lda #1
  sta palch
  jsr screen_on
  ldx #3
: stx fade
  txa
  pha
  ldx #6
: txa
  pha
  jsr waitf
  pla
  tax
  dex
  bne :-
  pla
  tax
  dex
  bpl :--
  lda #SONG_BOSS
  ldx io_boss
  cpx #4
  bne :+
  lda #SONG_FINAL
: jmp play_song
boss_wave:            ; 予定表をボスの手下の群れでくり返し埋める（ptr=表）
  ldy #0
  lda (ptr),y
  sta wleft
  lda ptr
  clc
  adc #1
  sta wptr
  lda ptr+1
  adc #0
  sta wptr+1
  rts
boss_more:            ; 手下の表を使い切ったら頭から
  lda bs_on
  beq :+
  lda wleft
  bne :+
  ldx io_boss
  lda bwv_lo,x
  sta ptr
  lda bwv_hi,x
  sta ptr+1
  jmp boss_wave
: rts

; ---------- 上の表示：1 回に 1 つ，変わったときだけ ----------
hud_flush:            ; 表示が消えているときに直接書く
  lda vlen
  beq @r
  ldx #0
@l:
  ldy vbuf,x
  beq @e
  lda vbuf+1,x
  sta $2006
  lda vbuf+2,x
  sta $2006
: lda vbuf+3,x
  sta $2007
  inx
  dey
  bne :-
  inx
  inx
  inx
  bne @l
@e:
  lda #0
  sta vlen
@r:
  rts
HUD0 = $2600
hud_step:
  lda vlen
  bne hud_r
  inc hudi
  lda hudi
  cmp #5
  bcc :+
  lda #0
  sta hudi
: asl
  tax
  lda hudt,x
  sta ptr
  lda hudt+1,x
  sta ptr+1
  jmp (ptr)
hudt: .word h_hp, h_en, h_town, h_prog, h_card
hud_r:
  rts
.macro VHEAD n, ad
  lda #n
  sta vbuf
  lda #>(ad)
  sta vbuf+1
  lda #<(ad)
  sta vbuf+2
.endmacro
h_hp:
  lda io_hp
  cmp hud
  beq hud_r
  sta hud
  VHEAD 7, HUD0+1
  ldx #0
: lda #T_HEART
  cpx hud
  bcc :+
  lda #T_HEART+1
  cpx io_hpmax
  bcc :+
  lda #0
: sta vbuf+3,x
  inx
  cpx #7
  bne :--
  lda #0
  sta vbuf+10
  inc vlen
  rts
gaugeput:             ; A=量 → X から 5 マス
  sta t0
  ldy #5
@l:
  lda t0
  cmp #8
  bcc :+
  lda #8
: sta t1
  clc
  adc #T_GAUGE
  sta vbuf+3,x
  lda t0
  sec
  sbc t1
  sta t0
  inx
  dey
  bne @l
  lda #0
  sta vbuf+3,x
  inc vlen
  rts
h_en:
  lda io_en
  cmp hud+1
  beq hud_r
  sta hud+1
  VHEAD 5, HUD0+34
  ldx #0
  lda hud+1
  jmp gaugeput
h_town:
  lda io_town
  cmp hud+2
  beq hr2
  sta hud+2
  VHEAD 8, HUD0+10
  ldx #0
: lda #T_HOUSE
  cpx hud+2
  bcc :+
  lda #T_HOUSE+2
: sta vbuf+3,x
  clc
  adc #1
  sta vbuf+14,x
  inx
  cpx #8
  bne :--
  lda #8
  sta vbuf+11
  lda #>(HUD0+42)
  sta vbuf+12
  lda #<(HUD0+42)
  sta vbuf+13
  lda #0
  sta vbuf+22
  inc vlen
hr2:
  rts
h_prog:
  lda bs_on
  beq :+
  lda io_bhp
  lsr
  lsr
  jmp @h
: lda io_total
  sec
  sbc io_left
  sta t0
  lda #40             ; 40*進み/全部
  sta t1
  lda #0
  ldx #8
  sta t2
: asl
  rol t2
  asl t0
  bcc :+
  clc
  adc t1
  bcc :+
  inc t2
: dex
  bne :--
  ldy #0
: sec
  sbc io_total
  bcs :+
  dec t2
  bmi :++
: iny
  jmp :--
: tya
@h:
  cmp hud+3
  beq hr2
  sta hud+3
  VHEAD 5, HUD0+53
  ldx #0
  lda hud+3
  jmp gaugeput
h_card:
  lda io_card
  cmp hud+4
  beq hr2
  sta hud+4
  sec
  sbc #1
  asl
  asl
  clc
  adc #T_CARD
  sta vbuf+3
  adc #1
  sta vbuf+4
  adc #1
  sta vbuf+8
  adc #1
  sta vbuf+9
  lda #2
  sta vbuf
  sta vbuf+5
  lda #>(HUD0+28)
  sta vbuf+1
  sta vbuf+6
  lda #<(HUD0+28)
  sta vbuf+2
  lda #<(HUD0+60)
  sta vbuf+7
  lda #0
  sta vbuf+10
  inc vlen
  rts

; ---------- 結果 ----------
in_result:
  lda #0
  sta brt
  lda #255
  sta s_fort
  LSCR SCR_RESULT, SCR_RESULT_E
  jsr load_screen
  lda #7
  sta io_wind
  ; 評価：もれの少なさと最大連鎖
  ldx #0
  lda io_town
  cmp #4
  bcc :+
  inx
: cmp #7
  bcc :+
  inx
: lda io_best
  cmp #5
  bcc :+
  inx
: cmp #9
  bcc :+
  inx
: lda rankt,x
  sta io_rank
  inc io_clear
  ; 記録
  lda io_stage
  asl
  asl
  tax
  lda io_score
  sec
  sbc io_rec,x
  lda io_score+1
  sbc io_rec+1,x
  bcc :+
  lda io_score
  sta io_rec,x
  lda io_score+1
  sta io_rec+1,x
  lda io_best
  sta io_rec+2,x
  lda io_diff
  asl
  asl
  asl
  asl
  ora io_rank
  ora #$80
  sta io_rec+3,x
: ldx io_stage        ; 次の空を覚えて，電池へ書く
  cpx #7
  bcs :+
  inx
: stx sv_sky
  jsr save_game
  ; 数字を書く：のこった灯，連鎖，評価
  lda io_town
  ldx #>RS_TOWN
  ldy #<RS_TOWN
  jsr num2
  lda io_best
  ldx #>RS_CHAIN
  ldy #<RS_CHAIN
  jsr num2
  jsr score_out
  lda #>RS_RANK
  sta $2006
  lda #<RS_RANK
  sta $2006
  lda io_rank
  asl
  asl
  clc
  adc #T_RANK
  sta t0
  sta $2007
  adc #1
  sta $2007
  lda #>(RS_RANK+32)
  sta $2006
  lda #<(RS_RANK+32)
  sta $2006
  lda t0
  adc #2
  sta $2007
  adc #1
  sta $2007
  lda #3
  sta lvl
  lda #SONG_CLEAR
  jmp play_song
rankt: .byte 0,0,1,2,3
num2:                 ; A を 2 けたで X:Y へ
  stx $2006
  sty $2006
  ldx #0
: cmp #10
  bcc :+
  sbc #10
  inx
  bne :-
: pha
  txa
  bne :+
  lda #<(T_SPACE-T_DIG)
: clc
  adc #T_DIG
  sta $2007
  pla
  clc
  adc #T_DIG
  sta $2007
  rts
score_out:            ; 16 ビット → 4 けた＋0
  lda #>RS_SCORE
  sta $2006
  lda #<RS_SCORE
  sta $2006
  lda io_score
  sta t0
  lda io_score+1
  sta t1
  ldx #0
  stx t3
@d:
  ldy #0
: lda t0
  sec
  sbc p10l,x
  sta t2
  lda t1
  sbc p10h,x
  bcc :+
  sta t1
  lda t2
  sta t0
  iny
  bne :-
: tya
  ora t3
  beq :+
  sta t3
  tya
  clc
  adc #T_DIG
  bne :++
: lda #T_SPACE
: sta $2007
  inx
  cpx #4
  bne @d
  lda #T_DIG
  sta $2007
  rts
p10l: .byte <1000,<100,<10,<1
p10h: .byte >1000,>100,>10,>1
md_result:
  jsr anim_title
  lda pjump
  bne :+
  lda io_rank
  cmp #2
  bcc :+
  lda #31
  sta pjump
: jsr parade
  inc sc_t
  lda sc_t
  cmp #250
  bcc :+
  lda #250
  sta sc_t
: lda padn
  and #BT_START|BT_A
  beq @r
  lda sc_t
  cmp #30
  bcc @r
  inc io_page
  lda #M_STORY
  jmp go_mode
@r:
  rts

; ---------- 町の灯が消えた ----------
in_over:
  lda io_boss         ; 大きな嵐で負けたら，そこからやり直せる
  sta brt
  lda #255
  sta s_fort
  LSCR SCR_OVER, SCR_OVER_E
  jsr load_screen
  lda #3
  sta lvl
  lda #0
  sta io_boss
  lda #SONG_OVER
  jmp play_song
md_over:
  jsr anim_title
  lda padn
  and #BT_START|BT_A
  beq :+
  lda #M_PLAY
  jmp go_mode
: lda padn
  and #BT_SEL
  beq :+
  lda #M_TITLE
  jmp go_mode
: rts
; ---------- おわり ----------
in_end:
  lda #255
  sta s_fort
  jsr sprbanks
  LSCR SCR_END, SCR_END_E
  jsr load_screen
  lda #7
  sta io_stage
  lda #3
  sta lvl
  lda #8
  sta io_wind
  lda #SONG_END
  jmp play_song
md_end:
  jsr anim_title
  lda pjump
  bne :+
  lda #31
  sta pjump
: jsr parade
  inc sc_t
  lda sc_t
  bne :+
  inc sc_l
: lda sc_l
  beq @r
  lda padn
  and #BT_START
  beq @r
  lda #M_TITLE
  jmp go_mode
@r:
  rts
