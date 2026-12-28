; ============================================================
; 敵 (雑魚) の動き・出現台本・当たり判定
; ============================================================
.segment "CODE"
;                 -   DRN DRT ORB TUR TUV WSP SHL HVY MIN
et_hp:    .byte 0,  1,  1,  4,  3,  3,  2,  5, 22,  3
et_hw:    .byte 0, 11, 11, 11, 11, 11, 11, 11, 18, 10
et_hh:    .byte 0,  8,  7,  9,  9,  9,  8,  9, 15,  9
et_scd:   .byte 0,  4,  4,  4,  4,  4,  4,  4,  3,  4     ; 得点の桁
et_sca:   .byte 0,  1,  2,  3,  2,  2,  2,  5,  2,  1     ; 得点の数
et_ms:    .byte 0, MS_DRONE0, MS_DART0, MS_ORB0, MS_TURRET0, MS_TURRETV0, MS_WASP0, MS_SHELL0, MS_HEAVY0, MS_MINE0

; ------------------------------------------------------------ 台本
; 形式: 待ちフレーム/2, 種類(+DROP), y, 引数．待ち $FF = 終わり
script_init:
        ldx stage
        lda script_lo,x
        sta scr_p
        lda script_hi,x
        sta scr_p+1
        lda #0
        sta scr_end
        ldy #0
        lda (scr_p),y
        sta scr_t
        rts

script_run:
        lda scr_end
        bne @r
        lda frame
        and #1
        bne @r
@again: lda scr_t
        beq @spawn
        dec scr_t
@r:     rts
@spawn: ldy #0
        lda (scr_p),y
        cmp #$FF
        bne @go
        lda #1
        sta scr_end
        rts
@go:    iny
        lda (scr_p),y
        sta t3                  ; 種類
        iny
        lda (scr_p),y
        sta t1                  ; y
        iny
        lda (scr_p),y
        sta t4                  ; 引数
        jsr spawn_enemy
        lda scr_p
        clc
        adc #4
        sta scr_p
        bcc @nc
        inc scr_p+1
@nc:    ldy #0
        lda (scr_p),y
        sta scr_t
        cmp #$FF
        beq @spawn
        jmp @again

; t3 = 種類(+DROP), t1 = y, t4 = 引数
spawn_enemy:
        ldx #NE-1
@l:     lda e_t,x
        beq @f
        dex
        bpl @l
        rts
@f:     lda t3
        and #$7F
        bne @ok
        rts
@ok:    sta e_t,x
        tay
        lda et_hp,y
        ldy diff
        cpy #2
        bne @hp
        cmp #4                  ; HARD: 硬い敵は少し増やす
        bcc @hp
        adc #1
@hp:    sta e_hp,x
        lda t3
        and #$80
        ora t4
        sta e_p,x
        lda #0
        sta e_s,x
        sta e_c,x
        sta e_f,x
        lda #$08
        sta e_x,x
        lda #1
        sta e_xh,x
        lda t1
        sta e_y,x
        sta e_y0,x
        lda e_t,x
        cmp #ET_TURRET
        beq @tur
        cmp #ET_TURRETV
        beq @turv
        rts
@tur:   lda #252                ; 右端の列の床の高さに置く
        jsr terrain_idx
        lda coll_floor,y
        cmp #224
        bcs @cancel
        sec
        sbc #9
        sta e_y,x
        rts
@turv:  lda #252
        jsr terrain_idx
        lda coll_ceil,y
        cmp #32
        bcc @cancel
        clc
        adc #7
        sta e_y,x
        rts
@cancel:
        lda #0
        sta e_t,x
        rts

; ------------------------------------------------------------ 更新
enemies_update:
        lda #0
        sta n_enemy
        ldx #NE-1
@l:     lda e_t,x
        beq @n
        inc n_enemy
        stx cur_e
        inc e_c,x
        lda e_f,x
        beq @nf
        dec e_f,x
@nf:    jsr @go
        ldx cur_e
@n:     dex
        bpl @l
        rts
@go:    lda e_t,x
        asl a
        tay
        lda et_upd-1,y
        pha
        lda et_upd-2,y
        pha
        rts
et_upd: .word e_drone-1, e_dart-1, e_orb-1, e_turret-1, e_turret-1, e_wasp-1, e_shell-1, e_heavy-1, e_mine-1

; 左へ A px．画面左へ出たら消す (C=1 で消えた)
e_left:
        sta t0
        lda e_x,x
        sec
        sbc t0
        sta e_x,x
        bcs @ok
        dec e_xh,x
@ok:    lda e_xh,x
        cmp #$FF
        bne @in
        lda e_x,x
        cmp #$F0
        bcs @in
        lda #0
        sta e_t,x
        sec
        rts
@in:    clc
        rts

; 画面内にいて撃ってよいか (C=1 で可)．難易度で間引く
e_can_fire:
        lda e_xh,x
        bne @no
        lda e_x,x
        cmp #40
        bcc @no
        cmp #244
        bcs @no
        lda p_dead
        bne @no
        ldy diff
        cpy #2
        beq @yes
        jsr random
        and #3
        ldy diff
        bne @nm
        cmp #2
        bcc @no
        bcs @yes
@nm:    cmp #1
        bcc @no
@yes:   sec
        rts
@no:    clc
        rts

; ---- 射撃 (t0,t1 = 発射位置)．X は壊れる
; 狙い撃ち 1 発: A = 速度番号
fire_aim_xy:
        sta t5
        lda #1
        sta t6
        jsr aim
        jsr spawn_bullet
        lda #SFX_ESHOT
        jmp snd_sfx

; 扇撃ち: A = 速度番号, t3 = 本数 (奇数), 間隔は 3 (約 17 度)
fire_fan_xy:
        sta t5
        lda #1
        sta t6
        lda t3
        pha                     ; aim が t2-t4 を使う
        jsr aim
        sta ms_xx               ; 中心角
        pla
        sta t3
        lsr a
        sta ms_y                ; 片側の本数
        asl a
        adc ms_y
        eor #$FF
        sec
        adc ms_xx               ; 中心 - 3*片側
        sta ms_xx
@l:     lda ms_xx
        jsr spawn_bullet
        lda ms_xx
        clc
        adc #3
        sta ms_xx
        dec t3
        bne @l
        lda #SFX_ESHOT
        jmp snd_sfx

; 全方位: A = 速度番号, t3 = 本数 (8 / 16), t4 = 開始角, t6 = 種類
fire_ring_xy:
        sta t5
        lda #8
        ldy t3
        cpy #16
        bne @s
        lda #4
@s:     sta ms_y
@l:     lda t4
        jsr spawn_bullet
        lda t4
        clc
        adc ms_y
        sta t4
        dec t3
        bne @l
        rts

e_pos:  lda e_x,x
        sta t0
        lda e_y,x
        sta t1
        rts
e_fire_aim:
        pha
        jsr e_pos
        pla
        jsr fire_aim_xy
        ldx cur_e
        rts
e_fire_fan:
        pha
        jsr e_pos
        pla
        jsr fire_fan_xy
        ldx cur_e
        rts
e_fire_ring:
        pha
        jsr e_pos
        lda #1
        sta t6
        pla
        jsr fire_ring_xy
        ldx cur_e
        rts

e_drone:
        lda #1
        ldy e_c,x
        cpy #0
        beq @m
        tya
        and #1
        clc
        adc #1
@m:     jsr e_left
        bcs @r
        lda e_c,x
        asl a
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
        adc e_y0,x
        sta e_y,x
        lda e_p,x
        and #$7F
        clc
        adc #50
        cmp e_c,x
        bne @r
        jsr e_can_fire
        bcc @r
        lda #1
        jsr e_fire_aim
@r:     rts

e_dart:
        lda #3
        jsr e_left
        bcs @r
        lda e_c,x
        cmp #24
        bne @r
        lda diff
        beq @r
        jsr e_can_fire
        bcc @r
        lda #2
        jsr e_fire_aim
@r:     rts

e_orb:
        lda e_s,x
        bne @s1
        lda #2
        jsr e_left
        lda e_xh,x
        bne @r
        lda e_p,x
        and #$7F
        clc
        adc #176
        cmp e_x,x
        bcc @r
        inc e_s,x
        lda #0
        sta e_c,x
@r:     rts
@s1:    cmp #2
        beq @leave
        lda e_c,x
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
        cmp #$80
        ror a
        clc
        adc e_y0,x
        sta e_y,x
        lda e_c,x
        and #63
        cmp #40
        bne @chk
        jsr e_can_fire
        bcc @chk
        lda #3
        sta t3
        lda #1
        jsr e_fire_fan
@chk:   lda e_c,x
        cmp #250
        bcc @r2
        inc e_s,x
@r2:    rts
@leave: lda #1
        jmp e_left

e_turret:
        lda near_dx
        beq @nf
        jsr e_left
        bcs @r
@nf:    lda e_c,x
        and #127
        cmp #60
        bne @r
        jsr e_can_fire
        bcc @r
        lda #1
        jsr e_fire_aim
@r:     rts

e_wasp:
        lda #2
        jsr e_left
        bcs @r
        lda e_c,x
        asl a
        clc
        adc e_c,x
        lsr a
        and #63
        tay
        lda sin64,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        clc
        adc e_y0,x
        sta e_y,x
        lda e_c,x
        and #63
        cmp #30
        bne @r
        jsr e_can_fire
        bcc @r
        lda #2
        sta t5
        sta t6                  ; 針
        lda e_x,x
        sta t0
        lda e_y,x
        sta t1
        lda #32                 ; 真左
        jsr spawn_bullet
        ldx cur_e
@r:     rts

e_shell:
        lda e_c,x
        and #1
        beq @face
        lda #1
        jsr e_left
        bcs @r
@face:  lda #0
        sta e_s,x
        lda e_xh,x
        bne @fire
        lda tgt_x
        cmp e_x,x
        bcc @fire
        inc e_s,x               ; 相手が右にいる -> 右を向く (背中が左)
@fire:  lda e_c,x
        and #127
        cmp #70
        beq @sh
        cmp #82
        bne @r
@sh:    jsr e_can_fire
        bcc @r
        lda #2
        jsr e_fire_aim
@r:     rts

e_heavy:
        lda e_s,x
        bne @s1
        lda #1
        jsr e_left
        lda e_xh,x
        bne @r
        lda e_x,x
        cmp #204
        bcs @r
        inc e_s,x
        lda #0
        sta e_c,x
@r:     rts
@s1:    cmp #2
        beq @leave
        lda e_c,x
        and #1
        bne @f
        lda tgt_y
        cmp e_y,x
        beq @f
        bcc @up
        lda e_y,x
        cmp #196
        bcs @f
        inc e_y,x
        bne @f
@up:    lda e_y,x
        cmp #52
        bcc @f
        dec e_y,x
@f:     lda e_c,x
        and #127
        cmp #50
        bne @f2
        jsr e_can_fire
        bcc @f2
        lda #5
        sta t3
        lda #1
        jsr e_fire_fan
@f2:    lda e_c,x
        and #127
        cmp #110
        bne @f3
        jsr e_can_fire
        bcc @f3
        lda #2
        jsr e_fire_aim
@f3:    lda e_c,x
        bne @r2
        inc e_p,x               ; 256 フレームごと
        lda e_p,x
        and #3
        cmp #3
        bne @r2
        inc e_s,x
@r2:    rts
@leave: lda #1
        jmp e_left

e_mine:
        lda e_c,x
        and #1
        beq @hm
        lda #1
        jsr e_left
        bcs @r
@hm:    lda e_c,x
        and #3
        bne @r
        lda tgt_y
        cmp e_y,x
        beq @r
        bcc @up
        inc e_y,x
        rts
@up:    dec e_y,x
@r:     rts

; ------------------------------------------------------------ ダメージ
; A = ダメージ, X = 敵
enemy_damage_force:
enemy_damage:
        sta t0
        lda #4
        sta e_f,x
        lda e_hp,x
        sec
        sbc t0
        sta e_hp,x
        beq enemy_kill
        bcc enemy_kill
        lda #SFX_HIT
        jmp snd_sfx

enemy_kill:
        lda e_x,x
        sta t0
        lda e_y,x
        sta t1
        jsr fx_explosion
        ldx cur_e
        lda e_p,x
        bpl @nd
        jsr fx_item
        ldx cur_e
@nd:    lda e_t,x
        cmp #ET_MINE
        bne @sc
        lda diff
        beq @sc
        lda #8
        sta t3
        lda frame
        and #7
        sta t4
        lda #1
        jsr e_fire_ring
@sc:    ldy e_t,x
        lda #0
        sta e_t,x
        cpy #ET_HEAVY
        bne @nb
        lda #EV_BIGKILL
        jsr event_add
@nb:    sty ms_xx
        jsr combo_kill
        lda sb_mult
        sta ms_y
@mul:   ldy ms_xx
        lda et_sca,y
        pha
        lda et_scd,y
        tay
        pla
        jsr add_score
        dec ms_y
        bne @mul
        ldx cur_e
        inc kills
        lda #SFX_BOOM
        jmp snd_sfx

; ------------------------------------------------------------ 自弾と敵, 自機と敵
collide:
        ldx #NE-1
@e:     lda e_t,x
        beq @ne0
        lda e_xh,x
        beq @e1
@ne0:   jmp @ne
@e1:    stx cur_e
        ldy e_t,x
        lda et_hw,y
        sta t4
        asl a
        sta t5
        lda et_hh,y
        sta t6
        asl a
        sta t7
        ; 自機との接触
        lda e_x,x
        sec
        sbc px
        clc
        adc t4
        cmp t5
        bcs @shots
        lda e_y,x
        sec
        sbc py
        clc
        adc t6
        cmp t7
        bcs @shots
        jsr player_hit
        ldx cur_e
@shots: ldy #NPS-1
@s:     lda ps_t,y
        beq @ns
        lda ps_x,y
        sec
        sbc e_x,x
        clc
        adc t4
        cmp t5
        bcs @ns
        lda ps_y,y
        sec
        sbc e_y,x
        clc
        adc t6
        cmp t7
        bcs @ns
        ; 命中
        lda #0
        sta ps_t,y
        lda ps_x,y
        sta t0
        lda ps_y,y
        sta t1
        sty t3
        lda e_t,x
        cmp #ET_SHELL
        bne @dmg
        lda e_s,x
        bne @dmg
        jsr fx_spark            ; 盾で弾かれる
        lda #SFX_TINK
        jsr snd_sfx
        jmp @cont
@dmg:   lda t4
        pha
        lda t5
        pha
        lda t6
        pha
        lda t7
        pha
        lda t3
        pha
        jsr fx_spark
        INC16 sb_hits
        ldx cur_e
        lda #1
        jsr enemy_damage
        pla
        sta t3
        pla
        sta t7
        pla
        sta t6
        pla
        sta t5
        pla
        sta t4
@cont:  ldx cur_e
        ldy t3
        lda e_t,x
        beq @ne
@ns:    dey
        bmi :+
        jmp @s
:
@ne:    dex
        bmi @end
        jmp @e
@end:   jmp boss_collide

draw_enemies:
        ldx #NE-1
@l:     lda e_t,x
        beq @n
        tay
        lda e_x,x
        sta t0
        lda e_xh,x
        sta t2
        lda e_y,x
        sta t1
        lda e_f,x
        beq @nf
        lda #1
        sta ms_pal
@nf:    lda et_ms,y
        cpy #ET_SHELL
        bne @an
        ldy e_s,x
        beq @an
        lda #MS_SHELLR0
@an:    sta t3
        lda frame
        lsr a
        lsr a
        lsr a
        and #1
        clc
        adc t3
        jsr draw_ms
        lda #$FF
        sta ms_pal
@n:     dex
        bpl @l
        lda #0
        sta t2
        rts
