; ============================================================
; 進行 (状態遷移)・ステージのスクロールと列ストリーム・ラスター表・HUD
; ============================================================
.segment "CODE"
main:
        jsr state_init
        lda #1
        sta diff
        lda #ST_TITLE
        sta gstate
        lda #0
        sta gt
main_loop:
        jsr read_pad
        jsr cm_poll             ; 下画面からの注文
        jsr run_state
        jsr state_update
main_wait:
        jsr wait_frame
        jmp main_loop

run_state:
        lda gstate
        asl a
        tax
        lda state_tbl+1,x
        pha
        lda state_tbl,x
        pha
        rts
state_tbl:
        .word st_title-1, st_stage_init-1, st_play-1, st_warn-1, st_boss-1, st_clear-1, st_over-1, st_ending-1, st_idle-1
st_idle:
        rts                     ; 検証用: 何もしない

new_game:
        lda #0
        sta stage
        ldx dbg_stage
        beq @s
        dex
        stx stage
        lda #0
        sta dbg_stage           ; 次に題名から始めるときは 1 面
@s:     ldx #5
        lda #0
@sc:    sta score,x
        dex
        bpl @sc
        lda #1
        sta p_lv
        lda #0
        sta continues
        jsr state_newgame
set_lives:
        lda #3
        ldx diff
        bne @l
        lda #5
@l:     sta lives
        sta sb_lives
        lda #ST_STAGE_INIT
        sta gstate
        rts

; ------------------------------------------------------------ ステージ開始
st_stage_init:
        ldx stage
        lda stg_scene,x
        jsr load_scene
        ldx stage
        lda stg_top,x
        sta col_top_n
        lda stg_bot,x
        sta col_bot_n
        lda stg_colsize,x
        sta colsize
        lda stg_cols_lo,x
        sta ncols
        lda stg_cols_hi,x
        sta ncols+1
        lda stg_spd_lo,x
        sta near_sl
        lda stg_spd_hi,x
        sta near_sh
        lda #30
        sec
        sbc col_bot_n
        pha
        lsr a
        lsr a
        lsr a
        clc
        adc #$20
        sta col_bot_hi
        pla
        and #7
        asl a
        asl a
        asl a
        asl a
        asl a
        sta col_bot_lo
        jsr map_init
        jsr objs_clear
        jsr script_init
        lda #48
        sta px
        lda #120
        sta py
        lda #120
        sta p_inv
        lda #0
        sta boss_on
        sta map_end
        sta paused
        sta kills
        lda #1
        sta scroll_on
        lda #0
        ldx diff
        cpx #2
        bne @bs
        lda #1
@bs:    sta bspd
        lda #HD_ALL
        sta hud_dirty
        lda #4
        sta pal_fx
        jsr pal_apply
        lda #1
        sta fade_dir
        jsr objs_draw
        jsr build_raster
        lda #$18
        sta ppu_mask
        ldx stage
        lda stage_song,x
        jsr snd_song
        lda #0
        sta st_sec
        sta st_sec+1
        sta half_done
        lda #EV_START
        jsr event_add
        lda #ST_PLAY
        sta gstate
        rts
stage_song: .byte SONG_STAGE1, SONG_STAGE2, SONG_STAGE3, SONG_STAGE4, SONG_STAGE5

map_init:
        ldx stage
        lda stg_map_bank,x
        sta mb
        sta cur_bank
        sta $5114
        lda #$00
        sta mp
        sta nearp
        sta nearp+1
        sta prev_coarse
        sta mcol
        sta mcol+1
        lda #$80
        sta mp+1
@l:     ldy colsize
        dey
        lda mcol
        and #31
        tax
        lda (mp),y
        sta coll_floor,x
        dey
        lda (mp),y
        sta coll_ceil,x
        jsr map_advance
        inc mcol
        lda mcol
        cmp #33
        bne @l
        rts

map_advance:
        lda mp
        clc
        adc colsize
        sta mp
        bcc @a
        inc mp+1
@a:     lda mp
        clc
        adc colsize
        sta t0
        lda mp+1
        adc #0
        cmp #$A0
        bcc @ok
        lda t0
        beq @ok
        inc mb
        lda mb
        sta cur_bank
        sta $5114
        lda #$80
        sta mp+1
        lda #0
        sta mp
@ok:    rts

; 当たり表を「地形なし」にする (ボス戦)
coll_clear:
        ldx #31
@l:     lda #0
        sta coll_ceil,x
        lda #240
        sta coll_floor,x
        dex
        bpl @l
        rts

; ------------------------------------------------------------ スクロール
stage_scroll:
        lda #0
        sta near_dx
        ldx nbands
        beq @nob
        ldx #0
@l:     clc
        lda band_pl,x
        adc band_sl,x
        sta band_pl,x
        lda band_ph,x
        adc band_sh,x
        sta band_ph,x
        inx
        cpx nbands
        bne @l
@nob:   inc wave_ph
        lda scroll_on
        beq @done
        lda nearp+1
        sta t0
        clc
        lda nearp
        adc near_sl
        sta nearp
        lda nearp+1
        adc near_sh
        sta nearp+1
        sec
        sbc t0
        sta near_dx
        lda nearp+1
        lsr a
        lsr a
        lsr a
        cmp prev_coarse
        beq @done
        sta prev_coarse
        jsr stream_column
@done:  rts

stream_column:
        lda mb
        sta cur_bank
        sta $5114
        ldy #0
        ldx #0
        lda col_top_n
        beq @bot
        sta t0
@t1:    lda (mp),y
        sta col_nt,x
        iny
        inx
        dec t0
        bne @t1
        ldx #0
        lda col_top_n
        sta t0
@t2:    lda (mp),y
        sta col_ex,x
        iny
        inx
        dec t0
        bne @t2
@bot:   stx t1
        lda col_bot_n
        beq @coll
        sta t0
@b1:    lda (mp),y
        sta col_nt,x
        iny
        inx
        dec t0
        bne @b1
        ldx t1
        lda col_bot_n
        sta t0
@b2:    lda (mp),y
        sta col_ex,x
        iny
        inx
        dec t0
        bne @b2
@coll:  lda mcol
        and #31
        tax
        stx col_x
        lda (mp),y
        sta coll_ceil,x
        iny
        lda (mp),y
        sta coll_floor,x
        lda #1
        sta col_pending
        jsr map_advance
        inc mcol
        bne @c
        inc mcol+1
@c:     lda mcol
        cmp ncols
        bne @r
        lda mcol+1
        cmp ncols+1
        bne @r
        lda #0
        sta scroll_on
        lda #1
        sta map_end
@r:     rts

; ------------------------------------------------------------ ラスター表
build_raster:
        jsr rt_begin
        lda nbands
        bne @has
        jmp rt_end
@has:
        lda frame
        lsr a
        lsr a
        lsr a
        and #3
        sta anim_page
        ldx #0
@l:     stx t5
        lda band_line,x
        sta rt_pl
        lda band_y,x
        sta rt_py
        lda band_fl,x
        sta t4
        and #F_NEAR
        beq @far
        lda nearp+1
        jmp @x
@far:   lda band_ph,x
@x:     sta rt_px
        lda sc_pagev
        sta rt_pp
        lda t4
        and #F_ANIM
        beq @na
        lda anim_page
        sta rt_pp
@na:    lda t4
        and #F_BOSS
        beq @nb
        jsr boss_raster
        jmp @next
@nb:    lda t4
        and #F_WAVE|F_WAVE2
        beq @plain
        jsr wave_band
        jmp @next
@plain: jsr rt_add
@next:  ldx t5
        inx
        cpx nbands
        bne @l
        jmp rt_end

; 波打つ帯: 4 行ごとに X をずらす (F_WAVE: ±4px ゆっくり, F_WAVE2: ±8px 速い)
wave_band:
        lda #240
        ldx t5
        inx
        cpx nbands
        bcs @e
        lda band_line,x
@e:     sta t3
        lda rt_px
        sta t2
@w:     lda rt_pl
        lsr a
        ldy t4
        cpy #F_WAVE2
        bcc @slow
        clc
        adc wave_ph
        adc wave_ph
        and #63
        tay
        lda sin64,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        jmp @ad
@slow:  lsr a
        clc
        adc wave_ph
        and #63
        tay
        lda sin64,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
@ad:    clc
        adc t2
        sta rt_px
        jsr rt_add
        lda rt_py
        clc
        adc #8
        sta rt_py
        lda rt_pl
        clc
        adc #8
        sta rt_pl
        cmp t3
        bcc @w
        rts

; ------------------------------------------------------------ 1 フレーム分の物体処理
objs_frame:
        jsr mirage_update
        jsr player_update
        jsr shots_update
        jsr enemies_update
        lda boss_on
        beq @nb
        jsr boss_update
@nb:    jsr bullets_update
        jsr effects_update
        jsr collide
objs_draw:
        jsr draw_begin
        jsr draw_player
        jsr draw_bullets        ; 当たると死ぬものを先に確保する
        jsr draw_enemies
        lda boss_on
        beq @nd
        jsr boss_draw
@nd:    jsr draw_mirage
        jsr draw_shots
        jsr draw_effects
        jmp draw_end

fade_step:
        lda fade_dir
        beq @r
        lda frame
        and #3
        bne @r
        lda fade_dir
        cmp #1
        bne @out
        lda pal_fx
        beq @fin0
        bmi @fin0
        dec pal_fx
        bne @ap
@fin0:  lda #0
        sta pal_fx
        lda #0
        sta fade_dir
        beq @ap
@out:   lda pal_fx
        cmp #4
        bcs @stop
        inc pal_fx
        bne @ap
@stop:  lda #0
        sta fade_dir
        rts
@ap:    jsr pal_apply
@r:     rts

pause_check:                    ; C=1 なら一時停止中
        lda pad_new
        and #PAD_START
        beq @n
        lda paused
        eor #1
        sta paused
        lda #SFX_ITEM
        jsr snd_sfx
@n:     lda paused
        cmp #1
        rts

; ------------------------------------------------------------ 道中
st_play:
        jsr pause_check
        bcc @go
        rts
@go:    jsr fade_step
        jsr stage_scroll
        jsr script_run
        jsr objs_frame
        jsr hud_update
        jsr build_raster
        lda gstate
        cmp #ST_PLAY
        bne @r
        lda map_end
        beq @r
        lda scr_end
        beq @r
        lda n_enemy
        bne @r
        lda #ST_WARN
        sta gstate
        lda #140
        sta gt
        lda #SONG_NONE
        jsr snd_song
        lda #SFX_WARN
        jsr snd_sfx
        lda #EV_WARN
        jsr event_add
@r:     rts

; 道中の終わり: 警告 -> 暗転 -> ボスの舞台へ
st_warn:
        jsr fade_step
        jsr stage_scroll
        jsr objs_frame
        jsr hud_update
        jsr build_raster
        lda gstate
        cmp #ST_WARN
        bne @r
        dec gt
        lda gt
        cmp #20
        bne @a
        lda #2
        sta fade_dir
@a:     lda gt
        bne @r
        jmp boss_start
@r:     rts

; ------------------------------------------------------------ HUD
hud_update:
        lda hud_dirty
        bne @go
        rts
@go:    ldx vbuf_len
        lsr a
        bcc @n1
        ; 得点
        lda #$20
        sta vbuf,x
        lda #$25
        sta vbuf+1,x
        lda #6
        sta vbuf+2,x
        ldy #0
@s:     lda score,y
        ora #$30
        sta vbuf+3,x
        inx
        iny
        cpy #6
        bne @s
        inx
        inx
        inx
        lda hud_dirty
        and #<~HD_SCORE
        jmp @fin
@n1:    lsr a
        bcc @n2
        lda #$20
        sta vbuf,x
        lda #$3C
        sta vbuf+1,x
        lda #1
        sta vbuf+2,x
        lda lives
        ora #$30
        sta vbuf+3,x
        inx
        inx
        inx
        inx
        lda hud_dirty
        and #<~HD_LIVES
        jmp @fin
@n2:    lsr a
        bcc @n3
        lda #$20
        sta vbuf,x
        lda #$32
        sta vbuf+1,x
        lda #1
        sta vbuf+2,x
        lda p_lv
        ora #$30
        sta vbuf+3,x
        inx
        inx
        inx
        inx
        lda hud_dirty
        and #<~HD_PW
        jmp @fin
@n3:    ; ゲージと状態
        lda #$20
        sta vbuf,x
        lda #$48
        sta vbuf+1,x
        lda #14
        sta vbuf+2,x
        ldy #0
@g:     lda #1
        cpy m_charge
        bcs @ge
        lda #2
@ge:    sta vbuf+3,x
        inx
        iny
        cpy #8
        bne @g
        lda #$20
        sta vbuf+3,x
        inx
        ; 状態 5 文字
        ldy #0                  ; READY
        lda m_on
        beq @off
        ldy #10                 ; LIVE
        lda m_charge
        cmp #8
        bcc @st
        ldy #15                 ; MAX!
        bne @st
@off:   lda m_cd
        beq @st
        ldy #5                  ; WAIT
@st:    lda #5
        sta t0
@c:     lda hud_words,y
        sta vbuf+3,x
        inx
        iny
        dec t0
        bne @c
        inx
        inx
        inx
        lda hud_dirty
        and #<~HD_GAUGE
@fin:   sta hud_dirty
        stx vbuf_len
        rts
hud_words: .byte "READYWAIT LIVE MAX! "

; vbuf へ文字列: A/Y = 文字列アドレス (先頭 2 バイトが PPU アドレス hi, lo，次が長さ)
put_text:
        sta p0
        sty p0+1
        ldx vbuf_len
        ldy #2
        lda (p0),y
        clc
        adc #3
        sta t0
        ldy #0
@l:     lda (p0),y
        sta vbuf,x
        inx
        iny
        cpy t0
        bne @l
        stx vbuf_len
        rts

.macro TEXT row, col, str
        .byte >($2000 + row*32 + col), <($2000 + row*32 + col), .strlen(str), str
.endmacro
