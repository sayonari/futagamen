; =====================================================================
; scene.s : タイトル / 幕間 / ステージ間 / ゲームオーバー / スタッフ (バンク 1)
; =====================================================================
.segment "ZEROPAGE"
story_pic:   .res 1
story_last:  .res 1
story_then:  .res 1     ; 幕間のあとに移る状態
scene_t:     .res 1
scene_t2:    .res 1

.segment "B01"

; A = 絵の番号. 画面を消して読み込む
load_pic:
    ldx lang
    beq :+
    clc
    adc #NUM_PICS           ; 英語の絵
:   pha
    jsr ppu_off
    pla
    tax
    lda pic_bank,x
    pha
    lda pic_lo,x
    sta ptr0
    lda pic_hi,x
    sta ptr0+1
    pla
    jsr set_bankA
    lda #0
    jsr load_picture
    ; スプライト用パレット (共通)
    ldx #15
:   lda scene_sprpal,x
    sta pal_buf+16,x
    dex
    bpl :-
    rts
scene_sprpal:
    .byte $0F,$0F,$25,$30, $0F,$17,$27,$38, $0F,$0F,$13,$30, $0F,$21,$30,$3C

; ---------------------------------------------------------------------
state_title:
    lda state_new
    beq @frame
    lda #0
    sta state_new
    sta scene_t
    jsr fade_out
    lda #PIC_TITLE
    jsr load_pic
    jsr show_screen
    lda #SONG_TITLE
    jsr snd_play_song
    rts
@frame:
    inc scene_t
    lda scene_t
    and #31
    bne @nb
    ; PUSH START の点滅: 絵のタイル番号と空白を交互に書く
    ldx #>($2000 + 26*32 + 10)
    ldy #<($2000 + 26*32 + 10)
    lda #12
    jsr vq_begin
    ldy #0
@bl:
    lda scene_t
    and #32
    beq @show
    lda #0
    beq @put
@show:
    lda pic_title + 16 + 26*32 + 10,y
@put:
    sta vq,x
    inx
    iny
    cpy #12
    bne @bl
    jsr vq_end
@nb:
    ; きらめく星と，やさしいの印
    jsr title_sparkle
    ; SELECT: やさしい／ふつう
    lda pad_new
    and #PAD_SELECT
    beq :+
    lda easy
    eor #1
    sta easy
    lda #SFX_NOTE
    jsr snd_sfx
:   lda tk_easy
    beq :+
    sec
    sbc #1
    and #1
    sta easy
    lda #0
    sta tk_easy
:   ; 左右: 日本語／英語 (下画面があれば端末の言葉に合わせて頼まれる)
    lda pad_new
    and #PAD_LEFT|PAD_RIGHT
    beq :+
    lda lang
    eor #1
    jmp @setlang
:   lda tk_lang
    beq @nolang
    sec
    sbc #1
    and #1
    ldx #0
    stx tk_lang
    cmp lang
    beq @nolang
@setlang:
    sta lang
    jsr fade_out
    lda #PIC_TITLE
    jsr load_pic
    jmp show_screen
@nolang:
    lda tk_go               ; 下画面の地図から面を選んだ
    beq :+
    jmp start_at
:   lda pad_new
    and #PAD_START|PAD_A
    beq @done
    lda #SFX_START
    jsr snd_sfx
    lda #30
    jsr wait_frames
    jsr snd_stop
    ; 新しいゲーム
    lda #0
    sta stage
    ldx #5
:   sta score,x
    dex
    bpl :-
    lda #PIC_INTRO1
    sta story_pic
    lda #PIC_INTRO2
    sta story_last
    lda #ST_PLAY
    sta story_then
    lda #ST_STORY
    jmp set_state
@done:
    rts

; tk_go (1-5) の面から始める．1 はおはなしから
start_at:
    ldx #0
    stx tk_go
    ldx #5
:   pha
    lda #0
    sta score,x
    pla
    dex
    bpl :-
    sec
    sbc #1
    cmp #NUM_STAGES
    bcc :+
    lda #0
:   sta stage
    pha
    jsr snd_stop
    lda #SFX_START
    jsr snd_sfx
    lda #20
    jsr wait_frames
    pla
    beq @story
    lda #ST_PLAY
    jmp set_state
@story:
    lda #PIC_INTRO1
    sta story_pic
    lda #PIC_INTRO2
    sta story_last
    lda #ST_PLAY
    sta story_then
    lda #ST_STORY
    jmp set_state

title_sparkle:
    lda #0
    sta oam_idx
    ldx #5
@l: stx tmp3
    lda scene_t
    clc
    adc spark_ph,x
    and #63
    cmp #24
    bcs @n
    and #8
    beq :+
    lda #SPR_SPARK_B
    bne :++
:   lda #SPR_SPARK_A
:   pha
    lda spark_x,x
    sta sx_lo
    lda spark_y,x
    sta draw_y
    lda #1
    sta tmp1
    pla
    jsr put8s
@n: ldx tmp3
    dex
    bpl @l
    lda easy
    beq @fin
    ldx #3
@e: stx tmp3
    lda ez_x,x
    sta sx_lo
    lda #222
    sta draw_y
    lda #0
    sta tmp1
    txa
    asl a
    clc
    adc #SPR_TXT_EASY
    jsr put8s
    ldx tmp3
    dex
    bpl @e
@fin:
    jmp oam_finish
ez_x: .byte 112, 120, 128, 136
spark_x:  .byte 30, 200, 120, 232, 60, 150
spark_y:  .byte 20, 30, 12, 96, 150, 170
spark_ph: .byte 0, 20, 40, 10, 50, 30

; 8x16 を 1 枚 (バンク 1 用の写し)
put8s:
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

; ---------------------------------------------------------------------
; 幕間: story_pic から story_last までを順に見せて story_then へ
state_story:
    lda state_new
    beq @frame
    lda #0
    sta state_new
    sta scene_t
    sta scene_t2
    jsr fade_out
    lda story_pic
    jsr load_pic
    jsr show_screen
    lda story_pic
    cmp #PIC_INTRO1
    bne :+
    lda #SONG_STORY
    jsr snd_play_song
:   lda story_pic
    cmp #PIC_MID
    bne :+
    lda #SONG_STORY
    jsr snd_play_song
:   lda story_pic
    cmp #PIC_END1
    bne :+
    lda #SONG_ENDING
    jsr snd_play_song
:   rts
@frame:
    inc scene_t
    bne :+
    inc scene_t2
:   ; 右下に「つぎへ」の音符
    lda #0
    sta oam_idx
    lda scene_t
    and #16
    lsr a
    lsr a
    lsr a
    clc
    adc #212
    sta draw_y
    lda #228
    sta sx_lo
    lda #1
    sta tmp1
    lda #SPR_NOTE_A
    jsr put8s
    jsr oam_finish
    lda scene_t2
    cmp #3                  ; 約 13 秒で自動送り
    bcs @go
    lda scene_t2
    bne @key
    lda scene_t
    cmp #40
    bcc @done
@key:
    lda pad_new
    and #PAD_START|PAD_A
    beq @done
@go:
    lda #SFX_NOTE
    jsr snd_sfx
    lda story_pic
    cmp story_last
    beq @end
    inc story_pic
    lda #1
    sta state_new
    rts
@end:
    lda story_then
    cmp #ST_PLAY
    bne :+
    jsr snd_stop
:   lda story_then
    jmp set_state
@done:
    rts

; ---------------------------------------------------------------------
; ステージクリア後の分岐
state_next:
    lda stage
    cmp #2
    bne :+
    inc stage
    lda #PIC_MID
    sta story_pic
    sta story_last
    lda #ST_PLAY
    sta story_then
    lda #ST_STORY
    jmp set_state
:   cmp #NUM_STAGES-1
    bne :+
    lda #PIC_END1
    sta story_pic
    lda #PIC_END2
    sta story_last
    lda #ST_STAFF
    sta story_then
    lda #ST_STORY
    jmp set_state
:   inc stage
    lda #ST_PLAY
    jmp set_state

; ---------------------------------------------------------------------
state_gameover:
    lda state_new
    beq @frame
    lda #0
    sta state_new
    sta scene_t
    jsr fade_out
    jsr text_screen
    lda #<t_over
    sta ptr0
    lda #>t_over
    sta ptr0+1
    ldx #11
    ldy #9
    jsr text_put
    lda #<t_score
    sta ptr0
    lda #>t_score
    sta ptr0+1
    ldx #8
    ldy #13
    jsr text_put
    ldx #18
    ldy #13
    jsr text_score
    lda #<t_retry
    sta ptr0
    lda #>t_retry
    sta ptr0+1
    ldx #7
    ldy #19
    jsr text_put
    lda #<t_totitle
    sta ptr0
    lda #>t_totitle
    sta ptr0+1
    ldx #7
    ldy #21
    jsr text_put
    jmp show_screen
@frame:
    lda scene_t
    cmp #255
    beq @sat
    inc scene_t
@sat:
    lda scene_t
    cmp #30
    bcc @done
    lda tk_go
    beq :+
    jmp start_at
:   lda pad_new
    and #PAD_A
    beq :++
    ; 同じステージをやり直す (得点は 0 から)
    lda #0
    ldx #5
:   sta score,x
    dex
    bpl :-
    jsr snd_stop
    lda #ST_PLAY
    jmp set_state
:   lda pad_new
    and #PAD_START
    beq @done
    jsr snd_stop
    lda #ST_TITLE
    jmp set_state
@done:
    rts
t_over:    .byte "GAME  OVER", 0
t_score:   .byte "SCORE", 0
t_retry:   .byte "A     : RETRY STAGE", 0
t_totitle: .byte "START : TITLE", 0

; ---------------------------------------------------------------------
; スタッフ表示 (文字だけのページを順に)
state_staff:
    lda state_new
    beq @frame
    lda #0
    sta state_new
    sta scene_t
    sta scene_t2
    sta story_pic           ; ページ番号として使う
@page:
    jsr fade_out
    jsr text_screen
    ldx story_pic
    lda staff_lo,x
    sta ptr1
    lda staff_hi,x
    sta ptr1+1
    ; ページ = [桁, 行, 文字列, 0] のくり返し. 桁 $FF で終わり
@line:
    ldy #0
    lda (ptr1),y
    cmp #$FF
    beq @shown
    tax
    iny
    lda (ptr1),y
    pha
    clc
    lda ptr1
    adc #2
    sta ptr0
    lda ptr1+1
    adc #0
    sta ptr0+1
    pla
    tay
    jsr text_put            ; 戻りで Y = 文字数
    tya
    sec                     ; 終端の 0 も飛ばす
    adc ptr0
    sta ptr1
    lda ptr0+1
    adc #0
    sta ptr1+1
    jmp @line
@shown:
    lda story_pic
    cmp #STAFF_PAGES-1
    bne :+
    ldx #18
    ldy #15
    jsr text_score
:   jmp show_screen
@frame:
    inc scene_t
    bne :+
    inc scene_t2
:   lda story_pic
    cmp #STAFF_PAGES-1
    beq @last
    lda scene_t2
    cmp #1
    bcc @done
    lda scene_t
    cmp #100
    bcc @done
@nextpage:
    inc story_pic
    lda #0
    sta scene_t
    sta scene_t2
    jmp @page
@last:
    lda scene_t2
    bne @lastkey
    lda scene_t
    cmp #60
    bcc @done
@lastkey:
    lda pad_new
    and #PAD_START|PAD_A
    beq @done
    jsr snd_stop
    lda #ST_TITLE
    jmp set_state
@done:
    rts

STAFF_PAGES = 3
staff_lo: .byte <staff0, <staff1, <staff2
staff_hi: .byte >staff0, >staff1, >staff2
staff0:
    .byte 9, 8, "FAMILY BIRD 3", 0
    .byte 5, 12, "THE SEARCH FOR NOTE STARS", 0
    .byte 13, 18, "STAFF", 0
    .byte $FF
staff1:
    .byte 4, 7, "PROGRAM  GRAPHICS  MUSIC", 0
    .byte 4, 9, "MADE WITH AN AI ASSISTANT", 0
    .byte 4, 15, "MMC5  EXGRAFIX  7CH SOUND", 0
    .byte 4, 21, "FREE SOFTWARE     GPL-3.0", 0
    .byte $FF
staff2:
    .byte 6, 8, "THANK YOU FOR PLAYING!", 0
    .byte 8, 15, "SCORE", 0
    .byte 10, 22, "PUSH START", 0
    .byte $FF
