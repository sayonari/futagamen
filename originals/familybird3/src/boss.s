; =====================================================================
; boss.s : ボス戦 (game.s から取り込む. バンク 0)
;   ボスの絵は CIRAM の 2 面目 (NT2) に置き，主帯の X/Y スクロールと
;   $5105 の切り替えで動かす．拡張属性は位置が共通なので，柱が画面から
;   消えてからボスの位置の属性を 1 行ずつ書き換える．
; =====================================================================
ART_COL  = 10
ART_ROW  = 10
ART_W    = 12
ART_H    = 10
BOSS_YB  = 64           ; boss_y は +64 した値で持つ
OT_SHOT  = 12
BOSS_PREP = 230         ; 登場準備の長さ (この間に柱が画面から流れ去る. 最も遅い面でも 359px 進む)

; 画面を消している間に NT2 へボスの絵を置く
boss_load_nt:
    ldx boss_id
    lda boss_gfx_lo-1,x
    sta ptr0
    lda boss_gfx_hi-1,x
    sta ptr0+1
    lda #$80
    sta PPUCTRL
    lda #0
    sta tmp0
    lda #>($2800 + ART_ROW*32 + ART_COL)
    sta tmp2
    lda #<($2800 + ART_ROW*32 + ART_COL)
    sta tmp1
    ldy #0
@row:
    lda tmp2
    sta PPUADDR
    lda tmp1
    sta PPUADDR
    ldx #ART_W
:   lda (ptr0),y
    sta PPUDATA
    iny
    dex
    bne :-
    clc
    lda tmp1
    adc #32
    sta tmp1
    bcc :+
    inc tmp2
:   inc tmp0
    lda tmp0
    cmp #ART_H
    bne @row
    rts

boss_update:
    lda boss_on
    bne :+
    rts
:   cmp #1
    beq @prep
    cmp #2
    bne :+
    jmp boss_fight
:   cmp #3
    bne :+
    jmp boss_dying
:   rts
; ---- 登場準備: 柱が流れ去るのを待ち，拡張属性を書く ----
@prep:
    inc boss_t
    lda boss_t
    cmp #2
    bne :+
    lda #SPR_TXT_WARN
    sta popup
    lda #120
    sta popup_t
    lda #80
    sta popup_y
    lda #SONG_BOSS
    jsr snd_play_song
:   lda boss_t
    cmp #BOSS_PREP
    bcs @fx82_8
    jmp @pdone
@fx82_8:
    lda xq_len
    bne @pdone
    ; 1 フレームに 1 行
    ldx boss_id
    lda boss_gfx_lo-1,x
    sta ptr0
    lda boss_gfx_hi-1,x
    sta ptr0+1
    ; ex の位置 = 120 + row*12
    lda boss_row
    asl a
    asl a
    sta tmp0
    asl a
    clc
    adc tmp0                ; x12
    clc
    adc #ART_W*ART_H
    tay
    ; ExRAM アドレス = $5C00 + (ART_ROW+row)*32 + ART_COL
    lda boss_row
    clc
    adc #ART_ROW
    sta tmp0
    lda #0
    sta tmp1
    ldx #5
:   asl tmp0
    rol tmp1
    dex
    bne :-
    lda tmp0
    ora #ART_COL
    sta xq
    lda tmp1
    ora #>M5_EXRAM
    sta xq+1
    lda #ART_W
    sta xq+2
    ldx #3
:   lda (ptr0),y
    sta xq,x
    iny
    inx
    cpx #3+ART_W
    bne :-
    lda #0
    sta xq+1,x
    stx xq_len
    inc boss_row
    lda boss_row
    cmp #ART_H
    bne @pdone
    ; 準備完了
    lda #2
    sta boss_on
    lda #0
    sta boss_t
    sta boss_flash
    lda #120
    sta boss_t2             ; 登場時の下降量
    lda #148
    sta boss_x
    ldx boss_id
    lda boss_hp_tab-1,x
    sta boss_hp
    lda hud_dirty
    ora #16
    sta hud_dirty
@pdone:
    rts
boss_hp_tab: .byte 6, 8

; ---- 戦闘 ----
boss_fight:
    inc boss_t
    bne :+
    inc boss_row            ; 上位カウンタとして使い回す
:   lda boss_flash
    beq :+
    dec boss_flash
:   ; Y: 上下にゆれる (登場中は上から降りてくる)
    lda boss_t
    lsr a
    and #63
    tax
    lda sin64,x
    clc
    adc #72+BOSS_YB
    sec
    sbc boss_t2
    sta boss_y
    lda boss_t2
    beq :+
    dec boss_t2
    rts
:   ; X: 通常は右側でゆれる. ときどき突進
    lda boss_t
    asl a
    and #63
    tax
    lda sin64,x
    cmp #$80
    ror a
    clc
    adc #148
    sta boss_x
    lda boss_row
    and #1
    beq @nocharge
    lda boss_t
    cmp #96
    bcc @nocharge
    cmp #96+96
    bcs @nocharge
    ; 96 フレームかけて左へ出て戻る
    sec
    sbc #96
    cmp #48
    bcc :+
    eor #$FF
    clc
    adc #96
:   asl a
    sta tmp0
    lda #148
    sec
    sbc tmp0
    sta boss_x
    jmp @nofire
@nocharge:
    ; 弾
    lda boss_t
    and #63
    cmp #20
    bne @nofire
    jsr obj_alloc
    bcs @nofire
    lda #OT_BULLET
    sta o_type,x
    lda #2
    sta o_p,x
    lda boss_t
    rol a
    rol a
    rol a
    and #3
    tay
    lda bullet_vy,y
    sta o_q,x
    lda boss_y
    sec
    sbc #BOSS_YB-36
    sta o_y,x
    clc
    lda cam_lo
    adc boss_x
    sta o_xl,x
    lda cam_hi
    adc #0
    sta o_xh,x
    lda #SFX_SHOT
    jsr snd_sfx
@nofire:
    ; 星を流す
    lda boss_t
    and #127
    cmp #64
    bne :+
    jsr rand
    and #127
    clc
    adc #40
    tay
    lda #OT_STAR
    sta tmp4
    lda #248
    jsr fx_spawn
    bcs :+
    lda o_y,x
    sta o_q,x
:   ; 自機との接触
    lda boss_x
    cmp #PX+4
    bcs @nohit
    jsr boss_ycheck_bird
    bcc @nohit
    jsr player_hurt
@nohit:
    ; ダッシュで星の弾を撃つ
    lda p_dash
    cmp #DASH_TIME-1
    bne :+
    lda #OT_SHOT
    sta tmp4
    lda #PX+8
    ldy py
    jsr fx_spawn
:   rts
bullet_vy: .byte 0, 1, <-1, 0

; ---- 撃破 ----
boss_dying:
    inc boss_t
    lda boss_t
    and #7
    bne :+
    jsr rand
    and #63
    clc
    adc boss_x
    sta tmp5
    jsr rand
    and #63
    clc
    adc boss_y
    sec
    sbc #BOSS_YB-8
    tay
    lda #OT_PUFF
    sta tmp4
    lda tmp5
    jsr fx_spawn
    lda #SFX_HIT
    jsr snd_sfx
    lda #4
    sta shake
:   lda boss_t
    and #1
    beq :+
    inc boss_y
:   lda boss_t
    cmp #140
    bne :+
    lda #0
    sta boss_on
    lda #10
    ldx #2
    jsr add_score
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
:   rts

; 自機がボスの高さの範囲にいるか (C=1)
boss_ycheck_bird:
    lda py
boss_ycheck:
    clc
    adc #BOSS_YB+5
    cmp boss_y
    bcc @no                 ; ボスより上
    sbc #5
    sta tmp0
    lda boss_y
    clc
    adc #69
    bcs @yes
    cmp tmp0
    bcc @no
@yes:
    sec
    rts
@no:
    clc
    rts

; 星の弾 (obj_update から呼ぶ. X=番号, sx_lo/sx_hi 設定ずみ)
shot_update:
    clc
    lda o_xl,x
    adc #6
    sta o_xl,x
    bcc :+
    inc o_xh,x
:   lda sx_hi
    bne @kill
    lda sx_lo
    cmp #244
    bcs @kill
    lda boss_on
    cmp #2
    bne @done
    lda boss_x
    clc
    adc #12
    cmp sx_lo
    bcs @done
    lda o_y,x
    jsr boss_ycheck
    bcc @done
    ; 命中
    ldx obj_i
    lda #OT_PUFF
    sta o_type,x
    lda #0
    sta o_p,x
    lda boss_flash
    bne @done
    lda #40
    sta boss_flash
    lda #5
    ldx #3
    jsr add_score
    lda #SFX_BOSSHIT
    jsr snd_sfx
    lda hud_dirty
    ora #16
    sta hud_dirty
    dec boss_hp
    bne @done
    lda #3
    sta boss_on
    lda #0
    sta boss_t
    jsr snd_stop
@done:
    rts
@kill:
    ldx obj_i
    lda #0
    sta o_type,x
    rts

; 主帯をボス用にする (build_bands から. X=帯番号, tmp0=最初のライン, 戻りで X を進める)
boss_band:
    lda tmp0
    sec
    sbc #1
    sta band_line,x
    lda #8
    sta band_w1,x           ; NT2
    lda #$55
    sta band_n,x            ; 4 面とも CIRAM 1 (ボスの面だけで上下左右に循環)
    ; Y = (ART_ROW*8 + 最初のライン + 64 - boss_y) mod 240
    lda tmp0
    clc
    adc #ART_ROW*8+BOSS_YB
    sec
    sbc boss_y
    bcs :+
    adc #240
:   cmp #240
    bcc :+
    sbc #240
:   sta band_y,x
    and #$F8
    asl a
    asl a
    sta tmp4
    lda #ART_COL*8
    sec
    sbc boss_x
    sta band_x,x
    lsr a
    lsr a
    lsr a
    ora tmp4
    sta band_w4,x
    lda #MASK_ON
    ldy boss_flash
    beq :+
    pha
    tya
    and #4
    tay
    pla
    cpy #0
    beq :+
    ora #$20                ; 被弾中は赤みを強調
:   sta band_m,x
    inx
    rts
