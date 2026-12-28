; =====================================================================
; FamilyBird3 (MMC5) : メイン
; =====================================================================
.include "defs.inc"
.include "../build/gfx.inc"
.include "../build/sound.inc"
IRQ_DELAY_NOPS = 11

ST_TITLE    = 0
ST_STORY    = 1
ST_PLAY     = 2
ST_NEXT     = 3
ST_GAMEOVER = 4
ST_STAFF    = 5

.include "kernel.s"
.include "sound.s"
.include "game.s"
.include "scene.s"
.include "../build/gfxdata.s"
.include "../build/music.s"

.segment "FIXC"
boot:
    lda #$A5
    sta rng
    sta rng+1
    ldx #3
:   lda sig_tab,x
    sta io_sig,x
    dex
    bpl :-
    jsr snd_init
    lda #SPR_BANK
    jsr set_sprite_bank
    lda #SPR_BANK
    jsr set_sprite_bank2
    lda #63                 ; 空の CHR バンク: 1 ライン目の左端 3 タイルだけは拡張属性が効かないので，何も出ないようにする
    jsr set_bg_bank
    jsr bands_single
    ldx band_next
    lda #0
    sta band_m,x
    stx band_act
    lda #$A0
    sta PPUCTRL             ; NMI 開始
    cli
    lda #4
    sta fade_level
    lda #ST_TITLE
    jsr set_state
main_loop:
    ldx game_state
    lda state_bank,x
    jsr set_bank8
    ldx game_state
    lda state_lo,x
    sta ptr2
    lda state_hi,x
    sta ptr2+1
    jsr @call
    jsr wait_frame
    jmp main_loop
@call:
    jmp (ptr2)

sig_tab: .byte "FB3D"

set_state:
    sta game_state
    lda #1
    sta state_new
    rts

state_bank: .byte BANK_SCENE, BANK_SCENE, BANK_GAME, BANK_SCENE, BANK_SCENE, BANK_SCENE
state_lo:   .byte <state_title, <state_story, <state_play, <state_next, <state_gameover, <state_staff
state_hi:   .byte >state_title, >state_story, >state_play, >state_next, >state_gameover, >state_staff

; ---- 文字だけの画面 (HUD フォント) ----
; 画面を消して NT0 を黒い文字地で埋める
text_screen:
    jsr ppu_off
    lda #$80
    sta PPUCTRL
    lda #$20
    sta PPUADDR
    lda #0
    sta PPUADDR
    ldx #4
    ldy #0
    lda #' '
:   sta PPUDATA
    iny
    bne :-
    dex
    bne :-
    lda #2
    sta M5_EXMODE
    lda #HUD_EX
    ldy #0
:   sta M5_EXRAM,y
    sta M5_EXRAM+$100,y
    sta M5_EXRAM+$200,y
    sta M5_EXRAM+$300,y
    iny
    bne :-
    lda #1
    sta M5_EXMODE
    ; 文字用パレット (3 番)
    lda #$0F
    sta pal_buf
    sta pal_buf+15
    lda #$30
    sta pal_buf+13
    lda #$25
    sta pal_buf+14
    rts

; ptr0 の文字列 (0 終端) を 行 Y, 桁 X に書く (画面は消えていること)
text_put:
    stx tmp0
    lda #0
    sta tmp1
    tya
    ldx #5
:   asl a
    rol tmp1
    dex
    bne :-
    ora tmp0
    pha
    lda tmp1
    ora #$20
    sta PPUADDR
    pla
    sta PPUADDR
    ldy #0
:   lda (ptr0),y
    beq :+
    sta PPUDATA
    iny
    bne :-
:   rts

; 得点 6 桁を 行 Y, 桁 X に書く
text_score:
    lda #<score_buf
    sta ptr0
    lda #>score_buf
    sta ptr0+1
    stx tmp2
    ldx #5
:   lda score,x
    ora #$30
    sta score_buf,x
    dex
    bpl :-
    lda #0
    sta score_buf+6
    ldx tmp2
    jmp text_put

; 画面を点けてフェードイン (1 帯)
show_screen:
    jsr bands_single
    lda #4
    sta fade_level
    jsr pal_commit
    jsr oam_clear
    jsr ppu_on
    jmp fade_in

.segment "BSS"
score_buf: .res 8
