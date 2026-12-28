; ============================================================
; タイトル / ステージクリア / ゲームオーバー / エンディング
; ============================================================
.segment "CODE2"
; 静止画面の共通処理: A = シーン, Y = 曲
ui_open:
        sty t5
        jsr load_scene
        jsr objs_clear
        lda #0
        sta boss_on
        sta scroll_on
        lda #4
        sta pal_fx
        jsr pal_apply
        lda #1
        sta fade_dir
        jsr draw_begin
        jsr draw_end
        jsr build_raster
        lda #$1E
        sta ppu_mask
        lda t5
        jmp snd_song

ui_frame:
        jsr fade_step
        jsr stage_scroll
        jmp build_raster

; カーソル: t0 = x, t1 = y
ui_cursor:
        jsr draw_begin
        lda #A_CURSOR
        sta t2
        lda #T_CURSOR
        jsr spr1
        jmp draw_end

st_title:
        lda gt
        bne @run
        lda #SC_TITLE
        ldy #SONG_TITLE
        jsr ui_open
        lda #1
        sta gt
        rts
@run:   jsr ui_frame
        lda gt
        cmp #2
        beq @leave
        lda pad_new
        and #PAD_U
        beq @nu
        lda diff
        beq @nu
        dec diff
        lda #SFX_SELECT
        jsr snd_sfx
@nu:    lda pad_new
        and #PAD_D|PAD_SEL
        beq @nd
        inc diff
        lda diff
        cmp #3
        bcc @sd
        lda #0
        sta diff
@sd:    lda #SFX_SELECT
        jsr snd_sfx
@nd:    lda #88
        sta t0
        lda diff
        asl a
        asl a
        asl a
        asl a
        clc
        adc #156
        sta t1
        jsr ui_cursor
        lda pad_new
        and #PAD_START
        beq @r
        lda #SFX_START
        jsr snd_sfx
        lda #SONG_NONE
        jsr snd_song
        lda #2
        sta fade_dir
        sta gt
@r:     rts
@leave: lda fade_dir
        bne @r
        lda #0
        sta gt
        jmp new_game

; ---- ステージクリア (ボスの舞台のまま)
st_clear:
        jsr fade_step
        jsr stage_scroll
        jsr objs_frame
        jsr hud_update
        jsr build_raster
        lda gt
        bne @go
        lda #<txt_clear
        ldy #>txt_clear
        jsr put_text
        lda #<txt_bonus
        ldy #>txt_bonus
        jsr put_text
        ldy #1
        lda #1
        jsr add_score
        lda #SONG_CLEAR
        jsr snd_song
        jsr stage_result
@go:    inc gt
        lda gt
        cmp #210
        bne @a
        lda #2
        sta fade_dir
@a:     cmp #236
        bcc @r
        lda #0
        sta gt
        inc stage
        lda stage
        cmp #NUM_STAGES
        bcc @next
        lda #ST_ENDING
        sta gstate
        rts
@next:  lda #ST_STAGE_INIT
        sta gstate
@r:     rts

; ---- ゲームオーバー
st_over:
        lda gt
        bne @run
        lda #SC_OVER
        ldy #SONG_GAMEOVER
        jsr ui_open
        lda #1
        sta gt
        lda #0
        sta title_sel
        jmp hiscore_update
@run:   jsr ui_frame
        lda pad_new
        and #PAD_U|PAD_D|PAD_SEL
        beq @n
        lda title_sel
        eor #1
        sta title_sel
        lda #SFX_SELECT
        jsr snd_sfx
@n:     lda #88
        sta t0
        lda title_sel
        asl a
        asl a
        asl a
        asl a
        clc
        adc #132
        sta t1
        jsr ui_cursor
        lda pad_new
        and #PAD_START
        beq @r
        lda #0
        sta gt
        lda title_sel
        bne @end
        ; コンティニュー: その面の最初から．得点は 0 に戻す
        inc continues
        ldx #5
        lda #0
@sc:    sta score,x
        dex
        bpl @sc
        lda #1
        sta p_lv
        lda #EV_CONTINUE
        jsr event_add
        jmp set_lives
@end:   lda #ST_TITLE
        sta gstate
@r:     rts

; ---- エンディング
st_ending:
        lda gt
        bne @run
        lda #SC_ENDING
        ldy #SONG_ENDING
        jsr ui_open
        lda #1
        sta gt
        lda #0
        sta gt2
        jmp hiscore_update
@run:   jsr ui_frame
        jsr draw_begin
        jsr draw_end
        inc gt2
        bne @k
        lda #255
        sta gt2
@k:     lda gt2
        cmp #200
        bcc @r
        lda pad_new
        and #PAD_START
        beq @r
        lda #0
        sta gt
        lda #ST_TITLE
        sta gstate
@r:     rts
