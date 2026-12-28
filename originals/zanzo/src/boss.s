; ============================================================
; ボス: BG で描いた本体 (帯の X/Y スクロールで動かす) + スプライトの部品
; ネームテーブルの行 5-9 = 空き (文字用), 10-21 = ボスの絵 (列 8-23), 22-26 = 空き
; ============================================================
.segment "CODE3"
;              1    2    3    4    5
bs_hp:   .byte 80,  90,  100, 130, 140
bs_bx:   .byte 112, 116, 120, 112, 112
bs_by:   .byte 72,  72,  72,  64,  72
bs_wx:   .byte 66,  30,  42,  56,  64      ; 弱点 (絵の中の位置)
bs_wy:   .byte 48,  44,  48,  66,  48
bs_rx0:  .byte 74,  44,  56,  20,  78      ; 弾を止める胴体の矩形
bs_ry0:  .byte 8,   10,  4,   6,   16
bs_rx1:  .byte 126, 126, 126, 116, 126
bs_ry1:  .byte 88,  86,  92,  52,  80
boss_upd: .word boss1-1, boss2-1, boss3-1, boss4-1, boss5-1

txt_warn:  TEXT 5, 8, "LARGE ECHO AHEAD"
txt_warn2: TEXT 7, 9, "BREAK THE CORE"
txt_clr1:  TEXT 5, 8, "                "
txt_clr2:  TEXT 7, 8, "                "
txt_clear: TEXT 5, 10, "STAGE CLEAR!"
txt_bonus: TEXT 7, 10, "BONUS  10000"

; ------------------------------------------------------------ ボス戦の開始
boss_start:
        ldx stage
        lda stg_arena,x
        jsr load_scene
        jsr coll_clear
        jsr bullets_clear
        lda #0
        ldx #NE-1
@e:     sta e_t,x
        dex
        bpl @e
        ldx #NPS-1
@s:     sta ps_t,x
        dex
        bpl @s
        sta scroll_on
        sta bo_t
        sta bo_t+1
        sta bo_f
        sta bo_fx
        sta bo_amp
        sta bo_vul
        sta bo_s
        sta bo_c
        sta bo_d
        sta npart
        sta bo_ph
        sta nearp
        sta nearp+1
        ldx stage
        stx bo_id
        lda bs_hp,x
        ldy diff
        bne @h
        lsr a
        sta t0
        lsr a
        clc
        adc t0                  ; EASY は 3/4
@h:     sta bo_hp
        sta bo_hpmax
        lda bs_bx,x
        sta bo_bx
        sta bo_x
        lda bs_by,x
        sta bo_by
        lda #216
        sta bo_y
        lda #EV_BOSS
        jsr event_add
        lda #1
        sta boss_on
        sta bo_hud
        lda #<txt_warn
        ldy #>txt_warn
        jsr put_text
        lda #<txt_warn2
        ldy #>txt_warn2
        jsr put_text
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
        lda #SONG_BOSS
        ldx stage
        cpx #4
        bne @sg
        lda #SONG_LAST
@sg:    jsr snd_song
        lda #ST_BOSS
        sta gstate
        rts

st_boss:
        jsr pause_check
        bcc @go
        rts
@go:    jsr fade_step
        jsr stage_scroll
        jsr objs_frame
        jsr hud_update
        jsr boss_hud
        jmp build_raster

; ------------------------------------------------------------ 更新
boss_update:
        lda boss_on
        cmp #1
        beq @on
        rts
@on:    inc bo_t
        bne @t
        inc bo_t+1
@t:     lda bo_f
        beq @f
        dec bo_f
@f:     lda #0
        sta npart
        lda bo_x
        sta pt_minx
        jsr boss_weak
        lda bo_ph
        bne :+
        jmp boss_intro
:
        cmp #PH_DEAD
        beq boss_dying
        lda bo_id
        asl a
        tax
        lda boss_upd+1,x
        pha
        lda boss_upd,x
        pha
        rts

boss_intro:
        lda bo_y
        cmp bo_by
        beq @arr
        dec bo_y
        cmp #84                 ; 絵が文字の行へ届く前に消す
        beq @clr
        rts
@arr:   lda #1
        sta bo_ph
        lda #0
        sta bo_t
        sta bo_t+1
        rts
@clr:
        lda #<txt_clr1
        ldy #>txt_clr1
        jsr put_text
        lda #<txt_clr2
        ldy #>txt_clr2
        jmp put_text

boss_dying:
        lda #1
        sta bo_fx
        lda bo_t
        lsr a
        lsr a
        lsr a
        lsr a
        clc
        adc #2
        sta bo_amp
        lda bo_t
        and #7
        bne @n
        jsr random
        and #127
        clc
        adc bo_x
        bcs @n
        sta t0
        jsr random
        and #63
        clc
        adc #16
        adc bo_y
        sta t1
        jsr fx_explosion
        lda #SFX_BOOM
        jsr snd_sfx
@n:     lda bo_t
        and #15
        bne @p
        lda #$81
        sta pal_fx
        jsr pal_apply
        jmp @q
@p:     cmp #3
        bne @q
        lda #0
        sta pal_fx
        jsr pal_apply
@q:     lda bo_t
        cmp #170
        bcc @r
        ; 消滅
        lda #2
        sta boss_on
        lda #0
        sta bo_fx
        sta pal_fx
        jsr pal_apply
        jsr bullets_clear
        ldy #2
        lda #5
        jsr add_score
        lda #SFX_BOSSBOOM
        jsr snd_sfx
        lda #EV_BOSSDOWN
        jsr event_add
        lda #ST_CLEAR
        sta gstate
        lda #0
        sta gt
        sta gt2
@r:     rts

; ボスへダメージ: A = 量
boss_damage:
        sta t0
        lda bo_ph
        beq @r
        cmp #PH_DEAD
        beq @r
        lda #6
        sta bo_f
        lda #1
        sta bo_hud
        lda bo_hp
        sec
        sbc t0
        bcc @dead
        beq @dead
        sta bo_hp
        lda #SFX_HIT
        jmp snd_sfx
@dead:  lda #0
        sta bo_hp
        sta bo_t
        sta bo_t+1
        sta bo_vul
        lda #PH_DEAD
        sta bo_ph
        lda #SONG_NONE
        jsr snd_song
        jsr bullets_clear
@r:     rts

; 起爆の衝撃波が弱点に届いたら大ダメージ
boss_blast:
        lda boss_on
        cmp #1
        bne @r
        lda bo_vul
        beq @r
        lda bo_wx
        sec
        sbc bl_x
        bcs @a
        eor #$FF
        adc #1
@a:     cmp bl_r
        bcs @r
        lda bo_wy
        sec
        sbc bl_y
        bcs @b
        eor #$FF
        adc #1
@b:     cmp bl_r
        bcs @r
        lda bl_pow
        asl a
        asl a
        adc bl_pow
        adc #6
        jmp boss_damage
@r:     rts

; HUD の右下 8 マスに体力
boss_hud:
        lda bo_hud
        beq @r
        lda boss_on
        beq @r
        lda #0
        sta bo_hud
        ldx vbuf_len
        lda #$20
        sta vbuf,x
        lda #$57
        sta vbuf+1,x
        lda #8
        sta vbuf+2,x
        lda bo_hpmax
        lsr a
        lsr a
        lsr a
        sta t0                  ; 1 マスぶん
        lda bo_hp
        sta t1
        ldy #8
@l:     lda #1
        ldx t1
        beq @e
        lda t1
        sec
        sbc t0
        bcs @k
        lda #0
@k:     sta t1
        lda #2
@e:     ldx vbuf_len
        sta vbuf+3,x
        inc vbuf_len
        dey
        bne @l
        lda vbuf_len
        clc
        adc #3
        sta vbuf_len
@r:     rts

; ------------------------------------------------------------ 補助
; 部品を登録: t0 = x, t1 = y, A = メタスプライト, Y = フラグ (bit7 = 判定なし)
part_add:
        ldx npart
        cpx #NPART
        bcs @r
        sta pt_m,x
        tya
        sta pt_f,x
        lda t0
        sta pt_x,x
        lda t1
        sta pt_y,x
        inc npart
        lda t0
        sec
        sbc #12
        bcs @m
        lda #0
@m:     cmp pt_minx
        bcs @r
        sta pt_minx
@r:     rts

; A = 角度 (0..255), t4 = 半径 -> A = (sin * 半径) >> 7 (符号つき)．MMC5 の乗算器を使う
mulsin:
        tay
        lda sin256,y
        bpl @p
        eor #$FF
        clc
        adc #1
        sta $5205
        lda t4
        sta $5206
        lda $5205
        asl a
        lda $5206
        rol a
        eor #$FF
        clc
        adc #1
        rts
@p:     sta $5205
        lda t4
        sta $5206
        lda $5205
        asl a
        lda $5206
        rol a
        rts

; A = 角度, t4 = 半径, t6/t7 = 中心 -> t0, t1
polar:
        pha
        clc
        adc #64
        jsr mulsin
        clc
        adc t6
        sta t0
        pla
        jsr mulsin
        clc
        adc t7
        sta t1
        rts

; ゆっくり揺れる: t4 = X の振れ, t5 = Y の振れ (半径), 速さは bo_t
boss_sway:
        lda bo_t
        lsr a
        clc
        adc bo_t+1
        jsr mulsin
        clc
        adc bo_bx
        sta bo_x
        lda t5
        sta t4
        lda bo_t
        jsr mulsin
        clc
        adc bo_by
        sta bo_y
boss_weak:
        ldx bo_id
        lda bo_x
        clc
        adc bs_wx,x
        sta bo_wx
        lda bo_y
        clc
        adc bs_wy,x
        sta bo_wy
        rts

; 難易度による発射の間引き (C=1 で撃つ)
boss_gate:
        lda p_dead
        bne @no
        lda diff
        bne @yes
        jsr random
        and #3
        beq @no
@yes:   sec
        rts
@no:    clc
        rts

; 弱点の目を部品として登録 (A = 0 開 / 1 半 / 2 閉)
boss_eye:
        clc
        adc #MS_EYE0
        pha
        lda bo_wx
        sta t0
        lda bo_wy
        sta t1
        pla
        ldy #$80
        jmp part_add

; 段階 2 か (体力が半分以下で C=1)
boss_half:
        lda bo_hpmax
        lsr a
        cmp bo_hp
        rts

; ------------------------------------------------------------ 1 面: 天輪機ガランドウ
; 4 つの衛星が輪の周りを回って弾を防ぐ．中心の目が開いている間だけ撃てる
boss1:
        lda #6
        sta t4
        lda #28
        sta t5
        jsr boss_sway
        ; 目の開閉 (256 フレーム周期)
        lda #0
        sta bo_vul
        lda bo_t
        cmp #96
        bcc @closed
        cmp #232
        bcs @closed
        inc bo_vul
        lda #0
        beq @eye
@closed:
        lda #2
@eye:   jsr boss_eye
        ; 衛星
        lda bo_wx
        sta t6
        lda bo_wy
        sta t7
        lda bo_t
        asl a
        sta bo_d
        jsr boss_half
        bcc @sp
        lda bo_d
        clc
        adc bo_t
        sta bo_d
@sp:    lda #3
        sta bo_c
@pod:   lda #46
        sta t4
        lda bo_c
        lsr a
        ror a
        ror a
        and #$C0
        clc
        adc bo_d
        jsr polar
        lda #MS_POD0
        ldy #0
        jsr part_add
        ; 衛星から順番に狙い撃ち
        lda bo_t
        and #63
        bne @np
        lda bo_t
        rol a
        rol a
        rol a
        and #3
        cmp bo_c
        bne @np
        jsr boss_gate
        bcc @np
        lda #1
        jsr fire_aim_xy
@np:    dec bo_c
        bpl @pod
        ; 目が開いた瞬間に扇撃ち
        lda bo_t
        cmp #128
        beq @fan
        cmp #192
        bne @r
        jsr boss_half
        bcc @r
@fan:   jsr boss_gate
        bcc @r
        lda bo_wx
        sta t0
        lda bo_wy
        sta t1
        lda #5
        sta t3
        lda #1
        jsr fire_fan_xy
@r:     rts

; ------------------------------------------------------------ 2 面: 晶蛇ミズチ
; 尾 (6 節) がうねって前を守る．尾の先から針，口から大玉
boss2:
        lda #8
        sta t4
        lda #24
        sta t5
        jsr boss_sway
        lda #1
        sta bo_vul
        lda #0
        jsr boss_eye
        lda #5
        sta bo_c
@seg:   ; 節 i: x = 口の前 - 14*i - 12, y = 弱点 y + sin(t*3 + i*28) * (i+1)*7
        lda bo_c
        asl a
        asl a
        asl a
        sec
        sbc bo_c                ; 7i
        asl a                   ; 14i
        sta t0
        lda bo_wx
        sec
        sbc #14
        sec
        sbc t0
        sta t0
        ldx bo_c
        inx
        txa
        asl a
        asl a
        asl a
        sec
        sbc bo_c
        sta t4
        lda bo_c
        asl a
        asl a
        asl a
        asl a
        asl a
        sec
        sbc bo_c
        sec
        sbc bo_c
        sec
        sbc bo_c
        sec
        sbc bo_c
        sta t3                  ; 28i
        lda bo_t
        asl a
        clc
        adc bo_t
        sec
        sbc t3
        jsr mulsin
        clc
        adc bo_wy
        clc
        adc #34
        ldx bo_c
        sec
        sbc tail_rise,x         ; 先へ行くほど持ち上がる
        sta t1
        lda bo_c
        cmp #5
        beq @tip
        lda #MS_SEG0
        bne @add
@tip:   ; 尾の先: 針を撃つ
        lda bo_t
        and #31
        bne @tp
        jsr boss_half
        bcs @sh
        lda bo_t
        and #32
        beq @tp
@sh:    jsr boss_gate
        bcc @tp
        lda #2
        sta t5
        sta t6
        lda #32
        jsr spawn_bullet
@tp:    lda #MS_CLAW0
@add:   ldy #0
        jsr part_add
        dec bo_c
        bmi :+
        jmp @seg
:
        ; 口から大玉
        lda bo_t
        and #127
        cmp #100
        bne @r
        jsr boss_gate
        bcc @r
        lda bo_wx
        sec
        sbc #8
        sta t0
        lda bo_wy
        sta t1
        jsr aim
        pha
        lda #1
        sta t5
        lda #3
        sta t6
        pla
        jsr spawn_bullet
@r:     rts

; ------------------------------------------------------------ 3 面: 炉心ヘパイトス
; 2 本の多関節の腕が「狙っている相手」へ伸びる (残像を置けばそちらへ伸びる)．炉が開いている間だけ撃てる
boss3:
        lda #4
        sta t4
        lda #14
        sta t5
        jsr boss_sway
        lda #0
        sta bo_vul
        sta bo_fx
        lda bo_t
        cmp #150
        bcs @closed
        inc bo_vul
        lda #0
        beq @eye
@closed:
        lda #2                  ; 閉じている間は傾いて火の雨
        sta bo_fx
        lda bo_t
        asl a
        asl a
        jsr @amp
        lda bo_t
        and #15
        bne @e2
        jsr boss_gate
        bcc @e2
        jsr random
        and #127
        clc
        adc #100
        sta t0
        lda #30
        sta t1
        lda #1
        sta t5
        sta t6
        jsr random
        and #7
        clc
        adc #18
        jsr spawn_bullet
@e2:    lda #2
@eye:   jsr boss_eye
        ; 腕 2 本
        lda #1
        sta bo_c
@arm:   lda bo_x
        clc
        adc #20
        sta t6
        sta t0
        lda bo_y
        clc
        adc #20
        ldx bo_c
        beq @up
        clc
        adc #56
@up:    sta t7
        sta t1
        jsr aim
        asl a
        asl a
        sta bo_d                ; 0..255 の角度
        ; 伸び縮み: 12 + |sin| * 52
        lda bo_t
        ldx bo_c
        beq @ph
        clc
        adc #128
@ph:    lsr a
        tay
        lda sin256,y
        lsr a
        sta bo_s                ; 0..63
        lda #3
        sta t3
@jt:    ldx t3
        inx
        lda #0
@m:     clc
        adc bo_s
        dex
        bne @m
        lsr a
        lsr a
        clc
        adc #10
        ldx t3
        clc
        adc arm_base,x
        sta t4
        lda bo_d
        jsr polar
        lda #MS_JOINT
        ldx t3
        cpx #3
        bne @j2
        lda #MS_CLAW0
@j2:    ldy #0
        jsr part_add
        dec t3
        bpl @jt
        dec bo_c
        bpl @arm
        ; 開いている間は扇撃ち
        lda bo_vul
        beq @r
        lda bo_t
        and #63
        cmp #40
        bne @r
        jsr boss_gate
        bcc @r
        lda bo_wx
        sta t0
        lda bo_wy
        sta t1
        jsr boss_half
        lda #3
        bcc @n3
        lda #5
@n3:    sta t3
        lda #2
        jsr fire_fan_xy
@r:     rts
@amp:   tay
        lda sin256,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        sta bo_amp
        rts
arm_base: .byte 0, 6, 12, 18
tail_rise: .byte 0, 4, 10, 18, 26, 34

; ------------------------------------------------------------ 4 面: 潮母ウミツキ
; 全体が波打つ．2 本の触手 (5 節) が弱点の前で揺れる．傘から全方位弾
boss4:
        lda #10
        sta t4
        lda #18
        sta t5
        jsr boss_sway
        lda #1
        sta bo_vul
        sta bo_fx
        lda #3
        sta bo_amp
        lda #0
        jsr boss_eye
        lda #1
        sta bo_c
@ten:   lda bo_t
        eor bo_c
        and #1
        beq @calc
        lda npart               ; 今回は前のフレームの位置を使う
        clc
        adc #5
        sta npart
        jmp @tnext
@calc:  lda bo_x
        clc
        adc #36
        ldx bo_c
        beq @x0
        clc
        adc #40
@x0:    sta t6
        lda bo_y
        clc
        adc #56
        sta t7
        lda #0
        sta t3
@sg:    ; 節の向き: 下 (64) を中心に揺れる．先ほど大きく
        lda t3
        asl a
        asl a
        asl a
        asl a
        asl a
        sta t0
        lda bo_t
        asl a
        ldx bo_c
        beq @p0
        clc
        adc #90
@p0:    sec
        sbc t0
        tay
        lda sin256,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        clc
        adc #88                 ; 下やや左
        pha
        lda #13
        sta t4
        pla
        jsr polar
        lda t0
        sta t6
        lda t1
        sta t7
        cmp #224
        bcc @vis
        lda #224
        sta t1
@vis:   lda #MS_JOINT
        ldx t3
        cpx #4
        bne @pa
        lda #MS_POD0
@pa:    ldy #$40                ; 自機には当たるが，自弾は素通し
        jsr part_add
        inc t3
        lda t3
        cmp #5
        bne @sg
@tnext: dec bo_c
        bmi :+
        jmp @ten
:
        ; 全方位弾: 8 発．後半は 2 フレーム後に角度をずらしてもう 8 発 (1 フレームに 16 発は重いので分ける)
        lda #0
        sta t4
        lda bo_t
        and #127
        cmp #64
        beq @ring
        cmp #66
        bne @r
        jsr boss_half
        bcc @r
        lda #4
        sta t4
@ring:  jsr boss_gate
        bcc @r
        lda bo_x
        clc
        adc #56
        sta t0
        lda bo_y
        clc
        adc #30
        sta t1
        lda #8
        sta t3
        lda bo_t+1
        and #3
        clc
        adc t4
        sta t4
        lda #1
        sta t6
        lda #1
        jsr fire_ring_xy
@r:     rts

; ------------------------------------------------------------ 5 面: 虚核ゼロ
; 内外 2 重の回転刃．段階が進むと傾き・波打ちが加わる
boss5:
        lda #10
        sta t4
        lda #26
        sta t5
        jsr boss_sway
        lda #0
        sta bo_vul
        sta bo_fx
        ; 段階
        lda bo_hpmax
        lsr a
        cmp bo_hp
        bcc @ph1
        lda #2
        sta bo_fx
        lda bo_t
        jsr @amp
        lda bo_hpmax
        lsr a
        lsr a
        cmp bo_hp
        bcc @ph1
        lda #1
        sta bo_fx
        lda #4
        sta bo_amp
@ph1:   lda bo_t
        and #127
        cmp #40
        bcc @closed
        inc bo_vul
        lda #0
        beq @eye
@closed:
        lda #2
@eye:   jsr boss_eye
        lda bo_wx
        sta t6
        lda bo_wy
        sta t7
        lda #5
        sta bo_c
@bl:    lda bo_c
        cmp #3
        bcs @outer
        lda #30
        sta t4
        lda bo_t
        asl a
        clc
        adc bo_t
        jmp @ang
@outer: lda #52
        sta t4
        lda #0
        sec
        sbc bo_t
        sec
        sbc bo_t
@ang:   ldx bo_c
        clc
        adc blade_ofs,x
        jsr polar
        lda bo_t
        lsr a
        lsr a
        and #1
        clc
        adc #MS_BLADE0
        ldy #0
        jsr part_add
        dec bo_c
        bpl @bl
        ; 攻撃 (全方位 16 発は 2 フレームに分けて 8 発ずつ出す: 1 フレームに 16 発は処理が重い)
        lda bo_wx
        sta t0
        lda bo_wy
        sta t1
        lda bo_t
        and #63
        beq @main
        cmp #2
        beq @second
        cmp #32
        beq @orb
        rts
@second:
        lda bo_t
        and #64
        beq @r
        lda bo_fx
        bne @r                  ; 演出が重なる段階では 8 発だけ
        jsr boss_gate
        bcc @r
        lda bo_t+1
        clc
        adc #4
        sta t4
        jmp @ring8
@main:  jsr boss_gate
        bcc @r
        lda bo_t
        and #64
        beq @fan
        lda bo_t+1
        sta t4
@ring8: lda #8
        sta t3
        lda #1
        sta t6
        lda #1
        jmp fire_ring_xy
@fan:   lda #7
        sta t3
        lda #2
        jmp fire_fan_xy
@orb:   lda bo_fx
        beq @r
        jsr boss_gate
        bcc @r
        jsr aim
        pha
        lda #1
        sta t5
        lda #3
        sta t6
        pla
        jmp spawn_bullet
@r:     rts
@amp:   tay
        lda sin256,y
        cmp #$80
        ror a
        cmp #$80
        ror a
        cmp #$80
        ror a
        sta bo_amp
        rts
blade_ofs: .byte 0, 85, 170, 0, 85, 170
wave_ofs: .byte 0, 0, 64, 128, 192

; ------------------------------------------------------------ 当たり判定 (自弾・自機とボス)
boss_collide:
        lda boss_on
        cmp #1
        beq @go
        rts
@go:    ldx bo_id
        lda bo_x
        clc
        adc bs_rx0,x
        sta t4                  ; 胴体の左
        lda bs_rx1,x
        sec
        sbc bs_rx0,x
        sta t5                  ; 幅
        lda bo_y
        clc
        adc bs_ry0,x
        sta t6
        lda bs_ry1,x
        sec
        sbc bs_ry0,x
        sta t7
        ldy #NPS-1
@s:     lda ps_t,y
        beq @ns
        lda ps_x,y
        cmp pt_minx
        bcc @ns                 ; ボスと部品のどれよりも左: 当たらない
        ; 部品
        ldx npart
        beq @weak
@p:     dex
        bmi @weak
        lda pt_f,x
        and #$C0
        bne @p
        lda ps_x,y
        sec
        sbc pt_x,x
        clc
        adc #10
        cmp #20
        bcs @p
        lda ps_y,y
        sec
        sbc pt_y,x
        clc
        adc #9
        cmp #18
        bcs @p
        bcc @block
@weak:  lda ps_x,y
        sec
        sbc bo_wx
        clc
        adc #10
        cmp #20
        bcs @body
        lda ps_y,y
        sec
        sbc bo_wy
        clc
        adc #10
        cmp #20
        bcs @body
        lda bo_vul
        beq @block
        jsr @spark
        INC16 sb_hits
        sty t3
        lda #1
        jsr boss_damage
        ldy t3
        jmp @ns
@body:  lda ps_x,y
        sec
        sbc t4
        cmp t5
        bcs @ns
        lda ps_y,y
        sec
        sbc t6
        cmp t7
        bcs @ns
@block: jsr @spark
@ns:    dey
        bmi :+
        jmp @s
:
        ; 自機
        lda p_inv
        ora p_dead
        bne @r
        lda bo_ph
        cmp #PH_DEAD
        beq @r
        lda px
        sec
        sbc t4
        cmp t5
        bcs @parts
        lda py
        sec
        sbc t6
        cmp t7
        bcs @parts
        jmp player_hit
@parts: ldx npart
@pp:    dex
        bmi @r
        lda pt_f,x
        bmi @pp
        lda px
        sec
        sbc pt_x,x
        clc
        adc #9
        cmp #18
        bcs @pp
        lda py
        sec
        sbc pt_y,x
        clc
        adc #8
        cmp #16
        bcs @pp
        jmp player_hit
@r:     rts
@spark: lda ps_x,y
        sta t0
        lda ps_y,y
        sta t1
        lda #0
        sta ps_t,y
        sty t3
        jsr fx_spark
        ldy t3
        rts

boss_draw:
        lda boss_on
        cmp #1
        bne @r
        lda #0
        sta t2
        ldx npart
@l:     dex
        bmi @r
        lda pt_x,x
        sta t0
        lda pt_y,x
        sta t1
        lda bo_f
        beq @n
        lda pt_f,x
        bpl @n
        lda #0
        sta ms_pal
@n:     lda pt_m,x
        jsr draw_ms
        lda #$FF
        sta ms_pal
        jmp @l
@r:     rts

; ------------------------------------------------------------ ボスの帯のラスター表
; 画面 40..215 行．絵の上端が bo_y に来るよう，空き行とつないで表示する
boss_raster:
        lda #40
        sta rt_pl
        lda boss_on
        cmp #1
        beq @on
        ; ボスなし: 文字の行 (5-9) を 1 回だけ見せ，あとは空き行 22-26 を繰り返す
        lda #0
        sta rt_px
        lda #40
        sta rt_py
        jsr rt_add
        lda #80
        beq :+
        jmp @fill
:
@on:    lda #64
        sec
        sbc bo_x
        sta rt_px
        sta t2
        lda #40
        sta rt_py
@pre:   lda bo_y
        sec
        sbc rt_pl
        cmp #41
        bcc @last
        jsr rt_add
        lda #176
        sta rt_py
        lda rt_pl
        clc
        adc #40
        sta rt_pl
        cmp #216
        bcc @pre
        rts
@last:  sta t3                  ; 残り (0..40)
        cmp #17
        bcc @l1
        lda rt_pl
        cmp #40
        beq @l1
        jsr @blank              ; 絵のすぐ上に文字の行がもう一度出ないよう，空き行でうめる
@l1:    lda t3
        lda #80
        sec
        sbc t3
        sta rt_py
        jsr rt_add
        ; 波打ち / 傾き (8 行刻み)
        lda bo_fx
        bne @fx
        jmp @post
@fx:    lda bo_amp              ; 傾きの累算の初期値: 絵の上端で -3*amp px (半 px 単位で -6*amp)
        asl a
        clc
        adc bo_amp
        asl a
        eor #$FF
        clc
        adc #1
        sta t0
        lda bo_y
        ldx t3
        cpx #3
        bcs @w0
        clc
        adc #4
@w0:    sta rt_pl
        sec
        sbc bo_y
        clc
        adc #80
        sta rt_py
@w:     lda rt_pl
        cmp #214
        bcc @w1
        jmp @done
@w1:    lda rt_py
        cmp #176
        bcs @post
        lda bo_fx
        cmp #2
        beq @shear
        ; 波打ち: 振れ幅は bo_amp (1..4) -> 2,4,8,14 px の表
        lda rt_pl
        asl a
        asl a
        clc
        adc bo_t
        adc bo_t
        adc bo_t
        and #63
        ldx bo_amp
        cpx #5
        bcc @wa
        ldx #4
@wa:    ora wave_ofs,x
        tay
        lda wavetab,y
        jmp @wx
@shear: lda t0                  ; 傾き: 8 行ごとに bo_amp/2 px ずつ
        clc
        adc bo_amp
        sta t0
        cmp #$80
        ror a
@wx:    clc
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
        jmp @w
@post:  lda t2
        sta rt_px
        lda bo_y
        cmp #80
        bcs @done
        clc
        adc #136
@fill:  sta rt_pl
        lda #176
        sta rt_py
@f2:    lda rt_pl
        cmp #214
        bcs @done
        jsr rt_add
        lda rt_pl
        clc
        adc #40
        sta rt_pl
        bne @f2
@done:  rts
@blank: lda #176
        sta rt_py
        jsr rt_add
        lda rt_pl
        clc
        adc t3
        sta rt_pl
        lda #0
        sta t3
        rts
