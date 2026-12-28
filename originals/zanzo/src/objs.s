; ============================================================
; 自機・残像 (ミラージュ)・自弾・敵弾・効果・描画
; ============================================================
.segment "CODE2"
; ------------------------------------------------------------ 全消去
objs_clear:
        lda #0
        ldx #NPS-1
@a:     sta ps_t,x
        dex
        bpl @a
        ldx #NE-1
@b:     sta e_t,x
        dex
        bpl @b
        ldx #NB-1
@c:     sta b_t,x
        dex
        bpl @c
        ldx #NF-1
@d:     sta f_k,x
        dex
        bpl @d
        sta m_on
        sta m_cd
        sta m_charge
        sta bl_t
        sta p_dead
        rts

bullets_clear:
        lda #0
        ldx #NB-1
@c:     sta b_t,x
        dex
        bpl @c
        rts

; ------------------------------------------------------------ 地形: A = 画面 x -> Y = 当たり表の位置
terrain_idx:
        clc
        adc nearp+1
        lsr a
        lsr a
        lsr a
        tay
        rts

; ------------------------------------------------------------ 自機
player_update:
        lda p_dead
        beq @alive
        dec p_dead
        bne @r
        dec lives
        bpl @re
        lda #0
        sta lives
        lda #ST_OVER
        sta gstate
        lda #0
        sta gt
        rts
@re:    lda lives
        sta sb_lives            ; 2 画面目用: 変わった瞬間に写す
        lda #150
        sta p_inv
        lda hud_dirty
        ora #HD_LIVES|HD_PW
        sta hud_dirty
@r:     rts
@alive: lda p_inv
        beq @mv
        dec p_inv
@mv:    lda #0
        sta p_tilt
        lda pad
        and #PAD_U
        beq @nu
        lda #2
        sta p_tilt
        lda py
        sec
        sbc #2
        cmp #36
        bcs @su
        lda #36
@su:    sta py
@nu:    lda pad
        and #PAD_D
        beq @nd
        lda #4
        sta p_tilt
        lda py
        clc
        adc #2
        cmp #228
        bcc @sd
        lda #228
@sd:    sta py
@nd:    lda pad
        and #PAD_L
        beq @nl
        lda px
        sec
        sbc #2
        cmp #20
        bcs @sl
        lda #20
@sl:    sta px
@nl:    lda pad
        and #PAD_R
        beq @nr
        lda px
        clc
        adc #2
        cmp #240
        bcc @sr
        lda #240
@sr:    sta px
@nr:    ; 地形との接触
        lda px
        jsr terrain_idx
        lda py
        clc
        adc #3
        cmp coll_floor,y
        bcs @crash
        lda py
        sec
        sbc #3
        cmp coll_ceil,y
        bcs @fire
@crash: jsr player_hit
@fire:  lda fire_cd
        beq @can
        dec fire_cd
        jmp @b
@can:   lda pad
        and #PAD_A
        beq @b
        lda #6
        sta fire_cd
        jsr fire_shots
@b:     lda pad_new
        and #PAD_B
        beq @x
        jsr mirage_button
@x:     rts

player_hit:
        lda p_inv
        ora p_dead
        ora invuln
        bne @r
        lda #70
        sta p_dead
        inc sb_deaths
        ldx stage
        inc sb_st_deaths,x
        lda #0
        sta sb_combo
        sta sb_combo_t
        sta nd_t
        sta nd_t+1
        lda #1
        sta sb_mult
        lda #EV_DEATH
        jsr event_add
        lda px
        sta t0
        lda py
        sta t1
        jsr fx_explosion
        lda #SFX_DIE
        jsr snd_sfx
        lda #0
        sta m_on
        sta m_charge
        lda p_lv
        cmp #2
        bcc @hd
        dec p_lv
@hd:    lda p_lv
        sta sb_pw
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
@r:     rts

fire_shots:
        lda #SFX_SHOT
        jsr snd_sfx
        lda px
        clc
        adc #12
        sta t0
        lda p_lv
        cmp #2
        bcs @two
        lda py
        sta t1
        lda #1
        jsr spawn_shot
        jmp @mir
@two:   lda py
        sec
        sbc #4
        sta t1
        lda #1
        jsr spawn_shot
        lda py
        clc
        adc #4
        sta t1
        lda #1
        jsr spawn_shot
        lda p_lv
        cmp #3
        bcc @mir
        lda py
        sec
        sbc #6
        sta t1
        lda #2
        jsr spawn_shot
        lda py
        clc
        adc #6
        sta t1
        lda #3
        jsr spawn_shot
@mir:   lda m_on
        beq @r
        lda mx
        clc
        adc #12
        sta t0
        lda my
        sta t1
        lda #$81
        jsr spawn_shot
@r:     rts

; A = 種類 (1 直進, 2 斜め上, 3 斜め下, bit7 = 残像の弾), t0 = x, t1 = y
spawn_shot:
        ldx #NPS-1
@l:     ldy ps_t,x
        beq @f
        dex
        bpl @l
        rts
@f:     sta ps_t,x
        INC16 sb_shots
        lda t0
        sta ps_x,x
        lda t1
        sta ps_y,x
        rts

shots_update:
        ldx #NPS-1
@l:     lda ps_t,x
        beq @n
        and #$7F
        cmp #2
        beq @up
        cmp #3
        beq @dn
        lda ps_x,x
        clc
        adc #7
        jmp @sx
@up:    dec ps_y,x
        dec ps_y,x
        jmp @dg
@dn:    inc ps_y,x
        inc ps_y,x
@dg:    lda ps_x,x
        clc
        adc #6
@sx:    bcs @kill
        cmp #250
        bcs @kill
        sta ps_x,x
        jsr terrain_idx
        lda ps_y,x
        cmp #28
        bcc @kill
        cmp coll_floor,y
        bcs @spk
        cmp coll_ceil,y
        bcs @n
@spk:   lda ps_x,x
        sta t0
        lda ps_y,x
        sta t1
        jsr fx_spark
@kill:  lda #0
        sta ps_t,x
@n:     dex
        bpl @l
        rts

; ------------------------------------------------------------ 残像 (ミラージュ)
mirage_button:
        lda m_on
        bne detonate
        lda m_cd
        bne @r
        lda cm_mine             ; 自分の B で置いた残像は，前に指した所へ動かない
        bne @own
        sta cm_tx
@own:   lda #0
        sta cm_mine
        lda #1
        sta m_on
        lda px
        sta mx
        lda py
        sta my
        lda #150
        sta m_t
        lda #0
        sta m_charge
        lda #SFX_MIRAGE
        jsr snd_sfx
        lda #EV_MIRAGE
        jsr event_add
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
@r:     rts

; 起爆: 残像を中心に半径 24 + 6*吸収数 の衝撃波
detonate:
        lda #0
        sta m_on
        sta bl_cur
        lda #90
        sta m_cd
        lda mx
        sta bl_x
        lda my
        sta bl_y
        lda m_charge
        sta bl_pow
        asl a
        sta t0
        asl a
        adc t0
        adc #24
        sta bl_r
        lda #14
        sta bl_t
        lda #0
        sta m_charge
        lda fade_dir
        bne @nofl
        lda #$81
        sta pal_fx
        jsr pal_apply
@nofl:  inc sb_blasts
        lda #EV_BLAST
        jsr event_add
        lda #SFX_BLAST
        jsr snd_sfx
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
        rts

mirage_update:
        lda m_cd
        beq @a
        dec m_cd
        bne @a
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
@a:     lda m_on
        beq @pl
        lda frame
        and #1
        bne @tg
        dec m_t
        bne @tg
        lda #0
        sta m_on
        sta m_charge
        lda #60
        sta m_cd
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
        jmp @pl
@tg:    jsr mirage_glide
        lda mx
        sta tgt_x
        lda my
        sta tgt_y
        jmp @bl
@pl:    lda px
        sta tgt_x
        lda py
        sta tgt_y
@bl:    ; 衝撃波の進行
        lda bl_t
        beq @r
        dec bl_t
        lda bl_t
        cmp #12
        bne @g
        lda pal_fx
        bpl @g
        lda #0
        sta pal_fx
        jsr pal_apply
@g:     lda bl_cur
        cmp bl_r
        bcs @full
        lda bl_r
        lsr a
        lsr a
        lsr a
        clc
        adc #1
        adc bl_cur
        sta bl_cur
        cmp bl_r
        bcc @r
        lda bl_r
        sta bl_cur
        jsr blast_enemies
@full:
@r:     rts

; 衝撃波が届いた敵へダメージ (1 回だけ)
blast_enemies:
        ldx #NE-1
@l:     lda e_t,x
        beq @n
        lda e_xh,x
        bne @n
        lda e_x,x
        sec
        sbc bl_x
        bcs @p1
        eor #$FF
        adc #1
@p1:    cmp bl_r
        bcs @n
        lda e_y,x
        sec
        sbc bl_y
        bcs @p2
        eor #$FF
        adc #1
@p2:    cmp bl_r
        bcs @n
        lda bl_pow
        asl a
        adc #3
        stx cur_e
        jsr enemy_damage_force
        ldx cur_e
@n:     dex
        bpl @l
        jmp boss_blast

; ------------------------------------------------------------ 敵弾
; 狙い角: (t0,t1) から (tgt_x,tgt_y) へ -> A = 角度 0..63 (0 右, 16 下, 32 左, 48 上)
aim:
        lda #0
        sta t4
        lda tgt_x
        sec
        sbc t0
        bcs @dx
        eor #$FF
        adc #1
        inc t4                  ; bit0 = 左向き
@dx:    sta t2
        lda tgt_y
        sec
        sbc t1
        bcs @dy
        eor #$FF
        adc #1
        pha
        lda t4
        ora #2                  ; bit1 = 上向き
        sta t4
        pla
@dy:    sta t3
@red:   lda t2
        ora t3
        cmp #16
        bcc @ok
        lsr t2
        lsr t3
        jmp @red
@ok:    lda t3
        asl a
        asl a
        asl a
        asl a
        ora t2
        tay
        lda aimtab,y
        ldy t4
        beq @r
        cpy #1
        bne @q
        eor #$FF                ; 32 - q
        sec
        adc #32
        rts
@q:     cpy #3
        bne @q4
        clc
        adc #32
        rts
@q4:    eor #$FF                ; 64 - q
        sec
        adc #64
        and #63
@r:     rts

; 敵弾を出す: A = 角度, t0 = x, t1 = y, t5 = 速度番号 (0..3), t6 = 種類 (1 丸, 2 針, 3 大)
spawn_bullet:
        and #63
        sta t7
        ldy #NB-1
@l:     lda b_t,y
        beq @f
        dey
        bpl @l
        rts
@f:     lda t6
        sta b_t,y
        lda t0
        sta b_x,y
        lda t1
        sta b_y,y
        lda #0
        sta b_xl,y
        sta b_yl,y
        lda t5
        clc
        adc bspd
        cmp #5
        bcc @s
        lda #4
@s:     asl a
        asl a
        asl a
        asl a
        asl a
        asl a
        ora t7
        bcs @hi                 ; 速度番号 4 は表の 256 以降
        tax
        lda velx,x
        sta b_vx,y
        lda vely,x
        sta b_vy,y
        rts
@hi:    tax
        lda velx+256,x
        sta b_vx,y
        lda vely+256,x
        sta b_vy,y
        rts

bullets_update:
        ldx #NB-1
@l:     lda b_t,x
        bne @go
@nx:    dex
        bpl @l
        rts
@k1:    jmp @kill
@go:    ldy b_vx,x
        lda b_xl,x
        clc
        adc lo4,y
        sta b_xl,x
        lda b_x,x
        adc hi4,y
        sta b_x,x
        cmp #6
        bcc @k1
        cmp #251
        bcs @k1
        ldy b_vy,x
        lda b_yl,x
        clc
        adc lo4,y
        sta b_yl,x
        lda b_y,x
        adc hi4,y
        sta b_y,x
        cmp #28
        bcc @k1
        cmp #236
        bcs @k1
        ; 地形は敵弾を止める (ボス戦は地形なし)
        lda boss_on
        bne @noterr
        lda b_x,x
        jsr terrain_idx
        lda b_y,x
        cmp coll_floor,y
        bcs @k1
        cmp coll_ceil,y
        bcc @k1
@noterr:
        ; 衝撃波
        lda bl_t
        beq @mir
        lda b_x,x
        sec
        sbc bl_x
        bcs @b1
        eor #$FF
        adc #1
@b1:    cmp bl_cur
        bcs @mir
        lda b_y,x
        sec
        sbc bl_y
        bcs @b2
        eor #$FF
        adc #1
@b2:    cmp bl_cur
        bcs @mir
        jsr @tospark
        INC16 sb_cancels
        ldy #4
        lda #1
        jsr add_score
        jmp @kill
@mir:   lda m_on
        beq @pl
        lda m_charge
        cmp #8
        bcs @pl                 ; 満杯の残像はもう吸えない (起爆を促す)
        lda b_x,x
        sec
        sbc mx
        clc
        adc #11
        cmp #23
        bcs @pl
        lda b_y,x
        sec
        sbc my
        clc
        adc #9
        cmp #19
        bcs @pl
        ; 残像が弾を吸う
        jsr @tospark
        INC16 sb_absorb
        lda m_charge
        cmp #8
        bcs @full
        inc m_charge
        lda m_charge
        cmp #8
        bne @nmx
        lda #EV_MAX
        jsr event_add
@nmx:
        lda hud_dirty
        ora #HD_GAUGE
        sta hud_dirty
@full:  lda #SFX_ABSORB
        jsr snd_sfx
        jmp @kill
@pl:    lda b_x,x
        sec
        sbc px
        clc
        adc #3
        cmp #7
        bcs @nx2
        lda b_y,x
        sec
        sbc py
        clc
        adc #3
        cmp #7
        bcs @nx2
        lda p_inv
        ora p_dead
        bne @nx2
        stx t7
        jsr player_hit
        ldx t7
@kill:  lda #0
        sta b_t,x
@nx2:   jmp @nx
@tospark:
        lda b_x,x
        sta t0
        lda b_y,x
        sta t1
        stx t7
        jsr fx_spark
        ldx t7
        rts

; ------------------------------------------------------------ 効果
; t0,t1 = 座標
fx_spark:
        lda #2
        bne fx_new
fx_explosion:
        lda #1
fx_new: ldy #NF-1
@l:     ldx f_k,y
        beq @f
        dey
        bpl @l
        ; 空きが無ければ火花を潰して使う
        ldy #NF-1
@l2:    ldx f_k,y
        cpx #2
        beq @f
        dey
        bpl @l2
        rts
@f:     sta f_k,y
        lda t0
        sta f_x,y
        lda t1
        sta f_y,y
        lda #0
        sta f_t,y
        rts
fx_item:
        lda #3
        bne fx_new

effects_update:
        ldx #NF-1
@l:     lda f_k,x
        beq @n
        inc f_t,x
        cmp #3
        beq @item
        cmp #1
        beq @ex
        lda f_t,x
        cmp #8
        bcc @n
        bcs @del
@ex:    lda f_t,x
        cmp #16
        bcc @n
@del:   lda #0
        sta f_k,x
        beq @n
@item:  lda f_x,x
        sec
        sbc #1
        cmp #10
        bcc @del
        sta f_x,x
        ; 取得判定
        sec
        sbc px
        clc
        adc #14
        cmp #28
        bcs @n
        lda f_y,x
        sec
        sbc py
        clc
        adc #14
        cmp #28
        bcs @n
        lda p_dead
        bne @n
        lda #0
        sta f_k,x
        lda #SFX_ITEM
        jsr snd_sfx
        inc sb_items
        lda #EV_ITEM
        jsr event_add
        lda p_lv
        cmp #3
        bcs @bonus
        inc p_lv
        lda p_lv
        sta sb_pw
        lda hud_dirty
        ora #HD_PW
        sta hud_dirty
        bne @n
@bonus: ldy #2
        lda #1
        stx t7
        jsr add_score
        ldx t7
@n:     dex
        bmi :+
        jmp @l
:
        rts

; 得点: 桁 Y (0 = 最上位 .. 5), 加える数 A (1..9)
add_score:
        clc
@l:     adc score,y
        cmp #10
        bcc @st
        sbc #10
        sta score,y
        lda #1
        dey
        bpl @l2
        ; 上限
        lda #9
        ldy #5
@mx:    sta score,y
        dey
        bpl @mx
        bmi @e
@l2:    clc
        bcc @l
@st:    sta score,y
@e:     lda hud_dirty
        ora #HD_SCORE
        sta hud_dirty
        rts

; ------------------------------------------------------------ 描画
oam_alloc:                      ; -> Y = OAM 位置, C=1 なら満杯．X は保存
        lda oam_n
        cmp #61
        bcs @r
        inc oam_n
        ldy oam_cur
        tya
        adc #17
        cmp #61
        bcc @k
        sbc #61
@k:     sta oam_cur
        lda slot4,y
        tay
        clc
@r:     rts

; メタスプライト: A = 番号, t0 = x, t2 = x 上位, t1 = y (中心)
draw_ms:
        stx ms_x
        tax
        lda ms_lo,x
        sta p0
        lda ms_hi,x
        sta p0+1
        ldy #0
        lda (p0),y
        sta ms_n
        iny
        ; 画面の内側にいて色替えも無ければ，はみ出し判定を省いた速い経路
        lda t2
        bne @slow
        lda ms_pal
        bpl @slow
        lda t0
        cmp #16
        bcc @slow
        cmp #240
        bcs @slow
@fc:    ldx ms_fix
        bmi @frot
        txa
        clc
        adc #4
        sta ms_fix
        bne @fw
@frot:  lda oam_n
        cmp #61
        bcc :+
        jmp @done
:
        inc oam_n
        ldx oam_cur
        txa
        adc #17
        cmp #61
        bcc @fk
        sbc #61
@fk:    sta oam_cur
        lda slot4,x
        tax
@fw:    lda (p0),y
        clc
        adc t1
        sta $0200,x
        iny
        lda (p0),y
        sta $0201,x
        iny
        lda (p0),y
        sta $0202,x
        iny
        lda (p0),y
        clc
        adc t0
        sta $0203,x
        iny
        dec ms_n
        bne @fc
        ldx ms_x
        rts
@slow:  sty ms_i
@cell:  ldy ms_i
        lda (p0),y
        clc
        adc t1
        sta ms_y
        iny
        lda (p0),y
        sta ms_t
        iny
        lda (p0),y
        ldx ms_pal
        bmi @np
        and #$FC
        ora ms_pal
@np:    sta ms_a
        iny
        lda (p0),y
        iny
        sty ms_i
        cmp #$80
        bcs @neg
        clc
        adc t0
        sta ms_xx
        lda t2
        adc #0
        bne @skip
        beq @put
@neg:   clc
        adc t0
        sta ms_xx
        lda t2
        adc #$FF
        bne @skip
@put:   ldy ms_fix
        bmi @rot
        tya
        clc
        adc #4
        sta ms_fix
        bne @wr
@rot:   jsr oam_alloc
        bcs @done
@wr:    lda ms_y
        sta $0200,y
        lda ms_t
        sta $0201,y
        lda ms_a
        sta $0202,y
        lda ms_xx
        sta $0203,y
@skip:  dec ms_n
        bne @cell
@done:  ldx ms_x
        rts

; 1 セルのスプライト: A = タイル, t2 = 属性, t0 = x 中心, t1 = y 中心．X は保存
spr1:
        sta ms_t
        jsr oam_alloc
        bcs @r
        lda t1
        sec
        sbc #9
        sta $0200,y
        lda ms_t
        sta $0201,y
        lda t2
        sta $0202,y
        lda t0
        sec
        sbc #4
        sta $0203,y
@r:     rts

draw_begin:
        lda oam_start
        clc
        adc #23
        cmp #61
        bcc @k
        sbc #61
@k:     sta oam_start
        sta oam_cur
        lda #0
        sta oam_n
        lda #$FF
        sta ms_pal
        sta ms_fix
        lda #$F8
        ldx #20
@h:     sta $0200,x             ; 固定スロット 0..5 を隠す
        dex
        dex
        dex
        dex
        bpl @h
        rts

draw_end:
        lda oam_n
        sta oam_used
@l:     jsr oam_alloc
        bcs @r
        lda #$F8
        sta $0200,y
        bne @l
@r:     rts

draw_player:
        lda p_dead
        bne @r
        lda p_inv
        and #2
        bne @r
        lda #0
        sta ms_fix
        sta t2
        lda px
        sta t0
        lda py
        sta t1
        lda frame
        lsr a
        lsr a
        and #1
        clc
        adc p_tilt
        adc #MS_SHIP0
        jsr draw_ms
        lda #$FF
        sta ms_fix
@r:     rts

draw_mirage:
        lda m_on
        beq @blast
        lda m_t
        cmp #30
        bcs @v
        lda frame
        and #2
        beq @blast
@v:     lda #0
        sta t2
        lda mx
        sta t0
        lda my
        sta t1
        lda m_charge
        cmp #8
        bcc @np
        lda frame
        and #4
        beq @np
        lda #1
        sta ms_pal
@np:    lda frame
        and #1
        bne @fl                 ; 1 フレームおきに描いて半透明に見せる
        lda #MS_MIRAGE
        jsr draw_ms
@fl:    lda #$FF
        sta ms_pal
@blast: lda bl_t
        beq @r
        ; 衝撃波の輪: 8 方向
        lda bl_cur
        lsr a
        lsr a
        sta t4
        lda bl_cur
        sec
        sbc t4
        lsr t4
        lsr t4
        lsr t4
        sec
        sbc t4
        sta t4                  ; 約 0.72 r
        lda #A_RING0
        sta t2
        ldx #7
@ring:  lda ring_kx,x
        jsr @off
        clc
        adc bl_x
        sta t0
        ror a
        eor t5                  ; 画面外へはみ出したら描かない
        bmi @sk
        lda ring_ky,x
        jsr @off
        clc
        adc bl_y
        sta t1
        ror a
        eor t5
        bmi @sk
        lda t1
        cmp #24
        bcc @sk
        cmp #232
        bcs @sk
        lda frame
        and #2
        beq @t1
        lda #T_RING1
        bne @t2
@t1:    lda #T_RING0
@t2:    jsr spr1
@sk:    dex
        bpl @ring
@r:     rts
; A = 方向係数 (0, 1=+r, 2=-r, 3=+d, 4=-d) -> A = ずれ, t5 = 符号 (bit7)
@off:   tay
        lda #0
        sta t5
        cpy #0
        beq @o0
        cpy #1
        beq @o1
        cpy #2
        beq @o2
        cpy #3
        beq @o3
        lda #$80
        sta t5
        lda t4
        eor #$FF
        clc
        adc #1
        rts
@o0:    lda #0
        rts
@o1:    lda bl_cur
        rts
@o2:    lda #$80
        sta t5
        lda bl_cur
        eor #$FF
        clc
        adc #1
        rts
@o3:    lda t4
        rts
ring_kx: .byte 1,3,0,4,2,4,0,3
ring_ky: .byte 0,3,1,3,0,4,2,4

draw_shots:
        ldx #NPS-1
@l:     lda ps_t,x
        beq @n
        sta t3
        lda ps_x,x
        sta t0
        lda ps_y,x
        sta t1
        lda #A_PSHOT
        ldy t3
        bpl @a
        lda #A_MSHOT
@a:     sta t2
        lda t3
        and #$7F
        cmp #2
        beq @u
        cmp #3
        beq @d
        lda #T_PSHOT
        bne @p
@u:     lda #T_PSHOT_U
        bne @p
@d:     lda #T_PSHOT_D
@p:     jsr spr1
@n:     dex
        bpl @l
        rts

draw_bullets:
        ldx #NB-1
@l:     stx ms_x
        lda b_t,x
        beq @n
        cmp #3
        beq @big
        ; 数が多いので OAM の割り当てをここへ展開して速くする
        lda oam_n
        cmp #61
        bcs @r
        inc oam_n
        ldy oam_cur
        tya
        adc #17
        cmp #61
        bcc @k
        sbc #61
@k:     sta oam_cur
        lda slot4,y
        tay
        lda b_y,x
        sec
        sbc #9
        sta $0200,y
        lda b_x,x
        sec
        sbc #4
        sta $0203,y
        txa
        eor frame
        lsr a
        lsr a
        and #1
        sta t4
        lda b_t,x
        cmp #2
        beq @ndl
        lda #A_EB0
        sta $0202,y
        lda #T_EB0
        ldx t4
        beq @p
        lda #T_EB1
        bne @p
@ndl:   lda #A_EN0
        sta $0202,y
        lda #T_EN0
        ldx t4
        beq @p
        lda #T_EN1
@p:     sta $0201,y
        ldx ms_x
@n:     dex
        bpl @l
@r:     rts
@big:   lda b_x,x
        sta t0
        lda b_y,x
        sta t1
        lda #0
        sta t2
        txa
        eor frame
        lsr a
        lsr a
        and #1
        clc
        adc #MS_BIG0
        stx t5
        jsr draw_ms
        ldx t5
        jmp @n

draw_effects:
        ldx #NF-1
@l:     lda f_k,x
        beq @n
        sta t3
        lda f_x,x
        sta t0
        lda f_y,x
        sta t1
        lda #0
        sta t2
        lda t3
        cmp #1
        beq @ex
        cmp #3
        beq @it
        lda #A_SPARK0
        sta t2
        lda f_t,x
        cmp #4
        bcs @s1
        lda #T_SPARK0
        bne @sp
@s1:    lda #T_SPARK1
@sp:    jsr spr1
        jmp @n
@ex:    lda f_t,x
        lsr a
        lsr a
        clc
        adc #MS_EXPL0
        jsr draw_ms
        jmp @n
@it:    lda frame
        lsr a
        lsr a
        lsr a
        and #1
        clc
        adc #MS_ITEM0
        jsr draw_ms
@n:     dex
        bpl @l
        rts
