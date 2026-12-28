; ============================================================
; ZANZO DRIVE  -- 基盤部 (リセット / NMI / 走査線 IRQ / 画面読み込み)
; マッパー: MMC5 (ExGrafix + 走査線 IRQ + 拡張音源)
; ============================================================
.segment "CODE"
; ------------------------------------------------------------ リセット
reset:
        sei
        cld
        ldx #$40
        stx $4017
        ldx #$FF
        txs
        inx
        stx $2000
        stx $2001
        stx $4010
        stx $4015
        ; MMC5 初期化
        lda #3
        sta $5100               ; PRG 8KB 単位
        sta $5101               ; CHR 1KB 単位
        lda #2
        sta $5102               ; PRG-RAM 書き込み許可
        lda #1
        sta $5103
        sta $5104               ; ExRAM = 拡張属性 (ExGrafix)
        lda #0
        sta $5105               ; ネームテーブルは 4 面とも本体 VRAM の 1 枚目
        sta $5113               ; $6000 = PRG-RAM
        sta $5130
        sta $5200               ; 縦分割なし
        sta $5204               ; IRQ 無効
        sta $5010
        lda #$9D
        sta $5115               ; $A000 = バンク 29 (サウンド)
        lda #$9E
        sta $5116               ; $C000 = バンク 30
        lda #$9F
        sta $5117               ; $E000 = バンク 31
        lda #$80
        sta cur_bank
        sta $5114
        ldx #0
@chr:   txa
        sta $5120,x             ; スプライト用 CHR: 1KB バンク 0..7
        inx
        cpx #8
        bne @chr
        ldx #0
@chr2:  lda #31                 ; BG 用の通常バンクは空の 1KB (全タイルが透明) にしておく:
        sta $5128,x             ; 走査線 0 の先頭 2〜3 タイルは拡張属性が効く前に読まれ，ここから引かれるため
        inx
        cpx #4
        bne @chr2
        bit $2002
@v1:    bit $2002
        bpl @v1
        lda #0
        tax
@clr:   sta $00,x
        sta $0100,x
        sta $0300,x
        sta $0400,x
        sta $0500,x
        sta $0600,x
        sta $0700,x
        inx
        bne @clr
        ; PRG-RAM を消す
        lda #$60
        sta p0+1
        lda #0
        sta p0
        tay
        ldx #$20
@clr2:  sta (p0),y
        iny
        bne @clr2
        inc p0+1
        dex
        bne @clr2
@v2:    bit $2002
        bpl @v2
        lda #$A5
        sta rng
        lda #$3C
        sta rng+1
        lda #$FF
        sta rt_line
        sta rt_line+RT_N
        jsr oam_clear_all
        jsr snd_init
        jsr mus_init
        lda #%10100000          ; NMI 有効, スプライト 8x16
        sta $2000
        cli
        jmp main

; ------------------------------------------------------------ NMI
nmi:
        pha
        txa
        pha
        tya
        pha
        lda nmi_skip
        bne @sound
        lda frame_ready
        bne @upd
        inc lag_count
        jmp @common
@upd:
        lda #0
        sta $2003
        lda #2
        sta $4014               ; OAM 転送
        lda col_pending
        beq @nocol
        jsr nmi_column
        jmp @novb               ; VBlank に収めるため，列を書いたフレームはパレットと文字を次へ回す
@nocol: lda pal_dirty
        beq @nopal
        jsr nmi_palette
@nopal: lda vbuf_len
        beq @novb
        jsr nmi_vbuf
@novb:  lda rt_next
        sta rt_active
        lda #0
        sta frame_ready
@common:
        bit $2002
        lda #0
        sta $2006
        sta $2006
        sta $2005
        sta $2005
        sta $5130               ; HUD はページ 0
        lda #%10100000
        sta $2000
        lda ppu_mask
        sta $2001
        ldx rt_active
        stx irq_idx
        lda rt_line,x
        sta $5203
        lda #$80
        sta $5204
@sound:
        cli                     ; サウンド処理中も走査線 IRQ を受ける (PPU 更新は済んでいる)
        jsr snd_update
        inc nmi_count
        pla
        tay
        pla
        tax
        pla
        rti

; 列の書き込み (ネームテーブルと拡張属性)
.segment "CODE"
nmi_column:
        lda #%10100100          ; +32
        sta $2000
        ldx #0
        ldy col_top_n
        beq @bot
        lda #$20
        sta $2006
        lda col_x
        ora #$60                ; 行 3
        sta $2006
@l1:    lda col_nt,x
        sta $2007
        inx
        dey
        bne @l1
@bot:   ldy col_bot_n
        beq @ex
        lda col_bot_hi
        sta $2006
        lda col_bot_lo
        ora col_x
        sta $2006
@l2:    lda col_nt,x
        sta $2007
        inx
        dey
        bne @l2
@ex:    ; 拡張属性: VBlank 中はモード 2 (通常 RAM) にして書く
        lda #2
        sta $5104
        ldx #0
        lda col_top_n
        beq @exbot
        sta ncnt
        lda col_x
        ora #$60
        sta np
        lda #$5C
        sta np+1
        jsr @excopy
@exbot: lda col_bot_n
        beq @exend
        sta ncnt
        lda col_bot_lo
        ora col_x
        sta np
        lda col_bot_hi
        clc
        adc #$3C                ; $20xx -> $5Cxx
        sta np+1
        jsr @excopy
@exend: lda #1
        sta $5104
        lda #0
        sta col_pending
        rts
@excopy:
        ldy #0
@l3:    lda col_ex,x
        sta (np),y
        lda np
        clc
        adc #32
        sta np
        bcc @nc
        inc np+1
@nc:    inx
        dec ncnt
        bne @l3
        rts

nmi_palette:
        lda #%10100000
        sta $2000
        lda #$3F
        sta $2006
        lda #$00
        sta $2006
        ldx #0
@l:     lda palbuf,x
        sta $2007
        inx
        cpx #32
        bne @l
        lda #0
        sta pal_dirty
        rts

; vbuf: [hi, lo, len, data...]... 終端は vbuf_len で管理
nmi_vbuf:
        lda #%10100000
        sta $2000
        ldx #0
@next:  cpx vbuf_len
        bcs @done
        lda vbuf,x
        sta $2006
        lda vbuf+1,x
        sta $2006
        ldy vbuf+2,x
        inx
        inx
        inx
@l:     lda vbuf,x
        sta $2007
        inx
        dey
        bne @l
        beq @next
@done:  lda #0
        sta vbuf_len
        rts

; ------------------------------------------------------------ 走査線 IRQ
; rt_line の走査線で発生し，その行の水平帰線期間に $2006/$2005/$2005/$2006 を書いて
; 次の行から X/Y スクロールと CHR ページ ($5130) を切り替える．
irq:
        pha
        txa
        pha
        tya
        pha
        bit $5204               ; 確認 (ACK)
        ldx irq_idx
        lda #0
        sta $2006
        lda rt_y,x
        sta $2005
        ldy rt_lo,x
        inx
        stx irq_idx
        lda rt_line,x
        sta $5203               ; 次の発生行
        ; 水平帰線まで待つ (Mesen で書き込み位置を実測して調整)
        ; ここから先の書き込み位置 (Mesen で実測して合わせた．DPCM の DMA で最大 4 クロック遅れても収まる配置):
        ;   $2005 (X): dot 263〜283 … 可視部分の出力 (dot 256 まで) が終わってから
        ;   $2006    : dot 275〜295 … 次行の先読み (2 枚目のタイルは dot 329 から) より前．1 枚目は左 8 ドットのマスクの中
        ;   $5130    : dot 287〜307 … 右端のタイルの読み出し (dot 248 まで) より後，次行 2 枚目より前
        nop
        bit irq_idx
        lda rt_x-1,x
        pha
        lda rt_page-1,x
        tax
        pla
        sta $2005               ; X (fine X は即時)
        sty $2006               ; v <- t
        stx $5130               ; CHR ページ
        pla
        tay
        pla
        tax
        pla
        rti
irq_delay:
        rts

; ------------------------------------------------------------ ラスター表の組み立て (メイン側)
rt_begin:
        lda rt_active
        eor #RT_N
        sta rt_w
        rts

; 帯を 1 段追加: rt_pl 行から，NT の (rt_px, rt_py) を表示，ページ rt_pp
rt_add:
        ldx rt_w
        ldy rt_pl
        dey
        tya
        sta rt_line,x
        lda rt_py
        sta rt_y,x
        and #$38
        asl a
        asl a
        sta t7
        lda rt_px
        sta rt_x,x
        lsr a
        lsr a
        lsr a
        ora t7
        sta rt_lo,x
        lda rt_pp
        sta rt_page,x
        inc rt_w
        rts

rt_end:
        ldx rt_w
        lda #$FF
        sta rt_line,x
        lda rt_active
        eor #RT_N
        sta rt_next
        rts

; ------------------------------------------------------------ フレーム待ち
wait_frame:
        lda #0
        sta sb_idle
        sta sb_idle+1
        lda #1
        sta frame_ready         ; NMI が転送を終えると 0 に戻す
@w:     inc sb_idle             ; 余り時間を数える (1 回 15 クロック)
        bne @w2
        inc sb_idle+1
@w2:    lda frame_ready
        bne @w
        inc frame
        bne @r
        inc frame+1
@r:     rts

; 入力
read_pad:
        lda pad
        sta t0
        jsr @rd
@again: lda pad
        sta t1
        jsr @rd
        lda pad
        cmp t1
        bne @again              ; DPCM 再生中は DMA で読みが化けることがある: 2 回一致するまで読む
        lda t0
        eor #$FF
        and pad
        sta pad_new
        rts
@rd:    lda #1
        sta $4016
        lda #0
        sta $4016
        ldx #8
@l:     lda $4016
        and #3
        cmp #1
        rol pad
        dex
        bne @l
        rts

random:
        lda rng
        asl a
        rol rng+1
        bcc @n
        eor #$2D
@n:     sta rng
        eor rng+1
        rts

; ------------------------------------------------------------ OAM
oam_clear_all:
        ldx #0
        lda #$F8
@l:     sta $0200,x
        inx
        inx
        inx
        inx
        bne @l
        rts

; ------------------------------------------------------------ パレット
; palbase (32) に pal_fx をかけて palbuf へ
pal_apply:
        ldx #31
@l:     lda palbase,x
        ldy pal_fx
        beq @st
        bmi @bright
@dk:    sec
        sbc #$10
        bcs @dk2
        lda #$0F
        bne @st
@dk2:   dey
        bne @dk
        beq @st
@bright:
        sta t0
        tya
        and #$7F
        tay
        lda t0
        cmp #$0F
        bne @b1
        lda #$00
        dey
        beq @st
@b1:    clc
        adc #$10
        cmp #$40
        bcc @b2
        lda #$30
        bne @st
@b2:    dey
        bne @b1
@st:    sta palbuf,x
        dex
        bpl @l
        lda #1
        sta pal_dirty
        rts

; ------------------------------------------------------------ 画面の読み込み (A = シーン番号)
load_scene:
        sta t6
        lda #0
        sta ppu_mask
        jsr oam_clear_all
        jsr wait_frame
        lda #1
        sta nmi_skip
        ldx t6
        lda sc_bank,x
        sta cur_bank
        sta $5114
        lda sc_page,x
        sta sc_pagev
        ; ネームテーブル
        bit $2002
        lda #%10100000
        sta $2000
        lda #$20
        sta $2006
        lda #$00
        sta $2006
        lda sc_nt_lo,x
        sta p0
        lda sc_nt_hi,x
        sta p0+1
        lda #0
        sta unr_mode
        jsr unrle960
        ; 属性テーブル: 拡張属性が効く前に読まれる「走査線 0 の先頭タイル」だけがここを使う．
        ; HUD のある画面は左上をパレット 3 (番号 1 = 黒) にし，通常 BG バンクを黒べた (30) にする．ほかは透明 (31)
        ldx t6
        lda sc_l0,x
        ldy #3
@l0:    sta $5128,y
        dey
        bpl @l0
        ldy #0
        cmp #30
        bne @a0
        ldy #$0F                ; 左上 32x16 ドットをパレット 3 に
@a0:    sty $2007
        ldx #63
        lda #0
@at:    sta $2007
        dex
        bne @at
        ; 拡張属性
        ldx t6
        lda sc_ex_lo,x
        sta p0
        lda sc_ex_hi,x
        sta p0+1
        lda #$00
        sta p1
        lda #$5C
        sta p1+1
        lda #2
        sta $5104
        lda #1
        sta unr_mode
        jsr unrle960
        lda #1
        sta $5104
        ; パレット: bg, BG 4x3, スプライト 2 番 3 色
        ldx t6
        lda sc_pal_lo,x
        sta p0
        lda sc_pal_hi,x
        sta p0+1
        ldy #0
        lda (p0),y
        ldx #28
@bgc:   sta palbase,x
        dex
        dex
        dex
        dex
        bpl @bgc
        ldx #0
        ldy #1
@pl:    lda (p0),y
        sta palbase+1,x
        iny
        lda (p0),y
        sta palbase+2,x
        iny
        lda (p0),y
        sta palbase+3,x
        iny
        inx
        inx
        inx
        inx
        cpx #16
        bne @pl
        ldx #0
        ldy #0
@sp:    lda spr_pal,y
        sta palbase+17,x
        lda spr_pal+1,y
        sta palbase+18,x
        lda spr_pal+2,y
        sta palbase+19,x
        iny
        iny
        iny
        inx
        inx
        inx
        inx
        cpx #16
        bne @sp
        ldy #13
        lda (p0),y
        sta palbase+25
        iny
        lda (p0),y
        sta palbase+26
        iny
        lda (p0),y
        sta palbase+27
        ; 帯
        ldx t6
        lda sc_band_lo,x
        sta p0
        lda sc_band_hi,x
        sta p0+1
        ldy #0
        lda (p0),y
        cmp #9
        bcc @nbok
        lda #8
@nbok:  sta nbands
        iny
        ldx #0
        cmp #0
        beq @bdend
@bd:    lda (p0),y
        sta band_line,x
        iny
        lda (p0),y
        sta band_y,x
        iny
        lda (p0),y
        sta band_sl,x
        iny
        lda (p0),y
        sta band_sh,x
        iny
        lda (p0),y
        sta band_fl,x
        iny
        lda #0
        sta band_pl,x
        sta band_ph,x
        inx
        cpx nbands
        bne @bd
@bdend: lda #0
        sta col_pending
        sta vbuf_len
        sta nmi_skip
        rts

; RLE 展開 960 バイト: (p0) -> PPU ($2007) または (p1)
unrle960:
        lda #<960
        sta unr_cnt
        lda #>960
        sta unr_cnt+1
@next:  lda unr_cnt
        ora unr_cnt+1
        beq @done
        ldy #0
        lda (p0),y
        inc p0
        bne @a
        inc p0+1
@a:     cmp #128
        bcs @run
        ; リテラル n+1 バイト
        tax
        inx
@lit:   lda (p0),y
        inc p0
        bne @b
        inc p0+1
@b:     jsr @out
        dex
        bne @lit
        beq @next
@run:   sec
        sbc #126
        tax
        lda (p0),y
        inc p0
        bne @c
        inc p0+1
@c:     sta t7
@rl:    lda t7
        jsr @out
        dex
        bne @rl
        beq @next
@done:  rts
@out:   ldy unr_mode
        bne @ex
        sta $2007
        beq @dec
@ex:    ldy #0
        sta (p1),y
        inc p1
        bne @dec
        inc p1+1
@dec:   lda unr_cnt
        bne @d2
        dec unr_cnt+1
@d2:    dec unr_cnt
        ldy #0
        rts
