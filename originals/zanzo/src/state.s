; ============================================================
; 状態ブロック ($0700-) の更新: 2 画面目 (EmuLnk) が読む値をここへ集める
; ============================================================
.segment "CODE"
state_init:
        lda #'Z'
        sta sb_magic
        lda #'D'
        sta sb_magic+1
        lda #1
        sta sb_ver
        sta sb_mult
        rts

; 新しいゲームの開始時: 成績を消す (最高得点は残す)
state_newgame:
        lda #0
        ldx #sb_items-sb_combo
@l:     sta sb_combo,x
        dex
        bpl @l
        ldx #15
@m:     sta sb_st_kills,x
        dex
        bpl @m
        sta sb_time_f
        sta sb_time_s
        sta sb_time_m
        lda #1
        sta sb_mult
        rts

; 出来事を記録: A = 番号．X, Y は保存
event_add:
        stx ev_tmp
        pha
        lda sb_ev_n
        and #7
        tax
        pla
        sta sb_ev,x
        inc sb_ev_n
        ldx ev_tmp
        rts

; 撃墜時: 連続撃墜と倍率
combo_kill:
        INC16 sb_kills
        ldx stage
        inc sb_st_kills,x
        lda #150
        sta sb_combo_t
        lda sb_combo
        cmp #99
        bcs @c
        inc sb_combo
@c:     lda sb_combo
        cmp sb_maxcombo
        bcc @m
        sta sb_maxcombo
@m:     ldx #1
        cmp #5
        bcc @s
        inx
        cmp #10
        bcc @s
        inx
        cmp #20
        bcc @s
        inx
@s:     stx sb_mult
        rts

; 面クリア時の途中成績
stage_result:
        ldx stage
        lda st_sec+1
        lsr a
        bne @max
        lda st_sec
        ror a
        jmp @st
@max:   lda #255
@st:    sta sb_st_time,x
        lda #1
@sh:    dex
        bmi @o
        asl a
        bne @sh
@o:     ora sb_st_done
        sta sb_st_done
        lda #EV_CLEAR
        jmp event_add

hiscore_update:
        ldx #0
@c:     lda score,x
        cmp sb_hiscore,x
        bcc @r
        bne @copy
        inx
        cpx #6
        bne @c
@r:     rts
@copy:  ldx #5
@l:     lda score,x
        sta sb_hiscore,x
        dex
        bpl @l
        rts

; 毎フレーム呼ぶ．写す量が多いので 4 フレームに分ける (読む側は 0.1 秒ごとなので十分)
state_update:
        jsr state_tick
        lda frame
        and #3
        beq @a
        cmp #1
        bne :+
        jmp @b
:
        cmp #2
        bne @d
        jmp @en
@d:     jmp @bu
@a:     lda gstate
        sta sb_gstate
        lda stage
        sta sb_stage
        lda diff
        sta sb_diff
        ldx #5
@sc:    lda score,x
        sta sb_score,x
        dex
        bpl @sc
        lda lives
        sta sb_lives
        lda p_lv
        sta sb_pw
        lda p_inv
        sta sb_p_inv
        lda p_dead
        sta sb_p_dead
        lda lag_count
        sta sb_lag
        lda continues
        sta sb_continues
        lda n_enemy
        sta sb_n_enemy
        lda oam_used
        clc
        adc #3
        sta sb_n_spr
        ; 進み具合: (列/2) / (全列/2) を 8 回の筆算で 0..255 に
        lda boss_on
        beq @pr
        lda #255
        bne @ps
@pr:    lda mcol+1
        lsr a
        lda mcol
        ror a
        sta ev_tmp
        lda ncols+1
        lsr a
        lda ncols
        ror a
        sta nd_tmp
        beq @pz
        lda ev_tmp
        cmp nd_tmp
        bcc @dok
@pz:    lda #255
        bne @ps
@dok:   ldx #8
        lda #0
        sta sb_prog
        lda ev_tmp              ; 余り = 被除数の上位バイト，下位は 0
@dv:    asl a
        bcs @sub
        cmp nd_tmp
        bcc @nx
@sub:   sbc nd_tmp
        sec
@nx:    rol sb_prog
        dex
        bne @dv
        rts
@ps:    sta sb_prog
        rts
@b:     lda frame
        sta sb_frame
        lda frame+1
        sta sb_frame+1
        lda m_on
        sta sb_m_on
        sta sb_tgt
        lda m_t
        sta sb_m_t
        lda m_charge
        sta sb_m_charge
        lda m_cd
        sta sb_m_cd
        lda mx
        sta sb_mx
        lda my
        sta sb_my
        lda px
        sta sb_px
        lda py
        sta sb_py
        lda pad
        sta sb_pad
        lda mcol
        sta sb_mcol
        lda mcol+1
        sta sb_mcol+1
        lda ncols
        sta sb_ncols
        lda ncols+1
        sta sb_ncols+1
        lda boss_on
        sta sb_boss_on
        lda bo_hp
        sta sb_bo_hp
        lda bo_hpmax
        sta sb_bo_hpmax
        lda bo_ph
        sta sb_bo_ph
        lda bo_vul
        sta sb_bo_vul
        lda bo_x
        sta sb_bo_x
        lda bo_y
        sta sb_bo_y
        lda bo_fx
        sta sb_bo_fx
        lda npart
        sta sb_npart
        lda bo_t
        sta sb_bo_t
        lda paused
        sta sb_paused
        lda bo_wx
        sta sb_wx
        lda bo_wy
        sta sb_wy
        lda stage
        cmp #5
        bcs @rch
        cmp sb_reach
        bcc @rch
        sta sb_reach
@rch:   rts
@en:    ldx #NE-1
@e1:    lda e_t,x
        sta sb_etype,x
        lda e_y,x
        sta sb_e_y,x
        lda e_xh,x
        beq @e2
        lda #255
        bne @e3
@e2:    lda e_x,x
@e3:    sta sb_e_x,x
        dex
        bpl @e1
        ldx #NPS-1
        ldy #0
@s1:    lda ps_t,x
        beq @s2
        iny
@s2:    dex
        bpl @s1
        sty sb_n_shot
        rts
@bu:    ldx #NB-1
        ldy #0
@b1:    lda b_t,x
        beq @b2
        iny
        lda b_y,x
        sta sb_b_y,x
        lda b_x,x
@b2:    sta sb_b_x,x
        dex
        bpl @b1
        sty sb_n_bullet
        rts

; 毎フレーム進めるもの (時間・連続撃墜・ランク・ボス半減の検出)
state_tick:
        lda gstate
        cmp #ST_PLAY
        bcc @r
        cmp #ST_CLEAR
        bcs @r
        lda paused
        bne @r
        inc sb_time_f
        lda sb_time_f
        cmp #60
        bcc @tm
        lda #0
        sta sb_time_f
        INC16 st_sec
        inc sb_time_s
        lda sb_time_s
        cmp #60
        bcc @tm
        lda #0
        sta sb_time_s
        inc sb_time_m
@tm:    lda sb_combo_t
        beq @nc
        dec sb_combo_t
        bne @nc
        lda #0
        sta sb_combo
        lda #1
        sta sb_mult
@nc:    INC16 nd_t
        lda nd_t+1
        lsr a
        cmp #4
        bcc @rk
        lda #3
@rk:    sta ev_tmp
        lda stage
        asl a
        adc ev_tmp
        adc p_lv
        sta ev_tmp
        lda diff
        asl a
        asl a
        adc ev_tmp
        sta sb_rank
        lda boss_on
        cmp #1
        bne @r
        lda half_done
        bne @r
        lda bo_hpmax
        lsr a
        cmp bo_hp
        bcc @r
        inc half_done
        lda #EV_BOSSHALF
        jsr event_add
@r:     rts

; ------------------------------------------------------------ 下画面からの注文を，ボタンを押したのと同じ形に直す
.segment "CODE4"
cm_poll:
        lda cm_beat
        bne @on
        rts                     ; 下画面が無い: 何も変えない
@on:    dec cm_beat
        lda gstate
        bne @ng
        ; 題名
        lda cm_diff
        beq @t1
        cmp #4
        bcs @t0
        sec
        sbc #1
        sta diff
@t0:    lda #0
        sta cm_diff
@t1:    lda cm_start
        beq @sync
        cmp #6
        bcs @clr
        sta dbg_stage
        bcc @start
@ng:    cmp #ST_OVER
        bne @ne
        lda cm_start
        beq @sync
        sec
        sbc #1
        and #1
        sta title_sel
@start: lda pad_new
        ora #PAD_START
        sta pad_new
@clr:   lda #0
        sta cm_start
@sync:  lda cm_put              ; 遊んでいない間の注文は捨てる
        sta cm_put0
        lda cm_blast
        sta cm_blast0
        lda cm_pause
        sta cm_pause0
        rts
@ne:    cmp #ST_ENDING
        bne @pl
        lda cm_start
        bne @start
        beq @sync
@pl:    lda cm_auto
        beq @na
        lda pad
        ora #PAD_A
        sta pad
@na:    lda cm_pause
        cmp cm_pause0
        beq @np
        sta cm_pause0
        lda gstate
        cmp #ST_PLAY
        beq @pz
        cmp #ST_BOSS
        bne @np
@pz:    lda pad_new
        ora #PAD_START
        sta pad_new
@np:    lda paused
        bne @sync2
        lda cm_put
        cmp cm_put0
        beq @nb
        sta cm_put0
        lda m_on
        ora m_cd
        ora p_dead
        bne @nb
        lda pad_new
        ora #PAD_B
        sta pad_new
        lda #1
        sta cm_mine
        rts                     ; 同じコマの起爆は次へ送る
@nb:    lda cm_blast
        cmp cm_blast0
        beq @x
        sta cm_blast0
        lda m_on
        beq @x
        lda pad_new
        ora #PAD_B
        sta pad_new
@x:     rts
@sync2: lda cm_put
        sta cm_put0
        lda cm_blast
        sta cm_blast0
        rts

; 残像を，下画面で指した所へ 1 コマ 3 ドットずつ動かす
mirage_glide:
        lda cm_beat
        beq @r
        lda cm_tx
        beq @r
        cmp #20
        bcs @x1
        lda #20
@x1:    cmp #240
        bcc @x2
        lda #240
@x2:    ldx mx
        jsr @near
        stx mx
        lda cm_ty
        cmp #36
        bcs @y1
        lda #36
@y1:    cmp #228
        bcc @y2
        lda #228
@y2:    ldx my
        jsr @near
        stx my
@r:     rts
@near:  sta t0                  ; X を A へ近づける
        stx t1
        sec
        sbc t1
        bcs @up
        cmp #<-3
        bcs @hit
        dex
        dex
        dex
        rts
@up:    cmp #4
        bcc @hit
        inx
        inx
        inx
        rts
@hit:   ldx t0
        rts
