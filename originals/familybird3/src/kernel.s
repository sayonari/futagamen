; =====================================================================
; kernel.s : リセット / NMI / 走査線 IRQ / PPU・MMC5 の共通処理 (常駐バンク)
; =====================================================================

.segment "ZEROPAGE"
tmp0:        .res 1
tmp1:        .res 1
tmp2:        .res 1
tmp3:        .res 1
tmp4:        .res 1
tmp5:        .res 1
tmp6:        .res 1
tmp7:        .res 1
ptr0:        .res 2
ptr1:        .res 2
ptr2:        .res 2
nmi_count:   .res 1
frame_ready: .res 1     ; 1 = メイン側の描画データが揃った (NMI が転送して 0 に戻す)
nmi_lock:    .res 1     ; 1 = NMI は PPU に触らない (画面を消して一括転送している間)
pad:         .res 1
pad_new:     .res 1
pad_prev:    .res 1
irq_idx:     .res 1
lag_cnt:     .res 1
irq_n:       .res 1
nmi_ptr:     .res 2
xq_len:      .res 1
band_act:    .res 1     ; 0 または MAXBAND : 表示中の帯テーブル
band_next:   .res 1     ; メインが次に見せたい帯テーブル
bank8:       .res 1     ; $8000 に出ている PRG バンク
bankA:       .res 1     ; $A000 に出ている PRG バンク
pal_dirty:   .res 1
fade_level:  .res 1     ; 0=通常 .. 4=真っ黒 ($80 を立てると白へ)
col_pending: .res 1
col_x:       .res 1     ; 書き換える列 (0-31)
vq_len:      .res 1
oam_idx:     .res 1
rng:         .res 2
frame_cnt:   .res 1     ; メインループのフレーム数
game_state:  .res 1
state_new:   .res 1     ; 1 = 状態に入った直後

.segment "BSS"
colnt:      .res 32     ; 列バッファ (行番号で引く. 行 3-29 を使う)
colex:      .res 32
vq:         .res 96     ; NMI で書く VRAM キュー [hi, lo, len, data...] hi=0 で終わり
pal_buf:    .res 32     ; 本来のパレット
pal_out:    .res 32     ; フェード後 (NMI が転送する)
band_line:  .res MAXBAND*2   ; この帯に切り替える IRQ の行 ($5203 の値). 0 = ここで終わり
band_w1:    .res MAXBAND*2   ; $2006 1回目 (ネームテーブル番号 << 2)
band_y:     .res MAXBAND*2
band_x:     .res MAXBAND*2
band_w4:    .res MAXBAND*2   ; $2006 2回目 ((Y & $F8) << 2) | (X >> 3)
band_m:     .res MAXBAND*2   ; $2001 の値
band_n:     .res MAXBAND*2   ; $5105 (ネームテーブル配置) の値
xq:         .res 64          ; NMI で書く ExRAM キュー [lo, hi, len, data...] hi=0 で終わり

; ---------------------------------------------------------------------
.segment "FIXE"

reset:
    sei
    cld
    ldx #$40
    stx APUFRAME            ; APU フレーム IRQ 禁止
    ldx #$FF
    txs
    inx
    stx PPUCTRL
    stx PPUMASK
    stx $4010               ; DMC IRQ 禁止
    stx M5_IRQSTAT          ; 走査線 IRQ 禁止
    ; --- MMC5 初期化 ($E000 だけは電源投入直後から最終バンク) ---
    lda #3
    sta M5_PRGMODE          ; PRG 8KB x4
    sta M5_CHRMODE          ; CHR 1KB x8
    lda #$80 | BANK_FIXE
    sta M5_PRGE
    lda #$80 | BANK_FIXC
    sta M5_PRGC
    lda #$80 | BANK_STAGE
    sta M5_PRGA
    lda #$80 | BANK_GAME
    sta M5_PRG8
    lda #0
    sta M5_PRGRAM
    sta M5_CHRHI
    sta M5_VSPLIT
    sta M5_RAMPROT1         ; PRG-RAM は使わないので書き込み禁止のまま
    sta M5_RAMPROT2
    lda #$50                ; NT0,NT1 = CIRAM 0 (横は同じ面を循環) / NT2,NT3 = CIRAM 1 (ボス用)
    sta M5_NTMAP
    lda #1
    sta M5_EXMODE           ; ExGrafix (拡張属性)
    bit PPUSTATUS
:   bit PPUSTATUS
    bpl :-
    ; RAM クリア
    lda #0
    tax
:   sta $00,x
    sta $0100,x
    sta $0300,x
    sta $0400,x
    sta $0500,x
    sta $0600,x
    sta $0700,x
    inx
    bne :-
    lda #$F8
:   sta OAM,x
    inx
    bne :-
:   bit PPUSTATUS
    bpl :-
    jmp boot

; ---------------------------------------------------------------------
; NMI : VBlank 中の転送 → 帯 0 のスクロール設定 → IRQ 予約 → サウンド
nmi:
    pha
    txa
    pha
    tya
    pha
    lda nmi_lock
    beq :+
    jmp @sound
:   lda frame_ready
    bne :+
    inc lag_cnt             ; メイン側が間に合わなかったフレーム (検証用に数える)
    jmp @noupd
:   lda #0
    sta OAMADDR
    lda #>OAM
    sta OAMDMA
    ; ---- パレット ----
    lda pal_dirty
    beq @nopal
    lda #$80
    sta PPUCTRL
    lda #$3F
    sta PPUADDR
    lda #$00
    sta PPUADDR
    ldx #0
@pl:
    lda pal_out,x
    sta PPUDATA
    lda pal_out+1,x
    sta PPUDATA
    lda pal_out+2,x
    sta PPUDATA
    lda pal_out+3,x
    sta PPUDATA
    inx
    inx
    inx
    inx
    cpx #32
    bne @pl
    lda #0
    sta pal_dirty
    lda #$3F
    sta PPUADDR
    lda #$00
    sta PPUADDR
    sta PPUADDR
    sta PPUADDR
@nopal:
    lda col_pending
    beq @nocol
    jsr col_flush
@nocol:
    ; ---- VRAM キュー ----
    lda xq+1
    beq :+
    jsr xq_flush
:   lda vq
    beq @vqend
    lda #$80
    sta PPUCTRL
    ldx #0
@vq:
    lda vq,x
    beq @vqdone
    sta PPUADDR
    lda vq+1,x
    sta PPUADDR
    ldy vq+2,x
    inx
    inx
    inx
@vqd:
    lda vq,x
    sta PPUDATA
    inx
    dey
    bne @vqd
    beq @vq
@vqdone:
    lda #0
    sta vq
    sta vq_len
@vqend:
    lda band_next
    sta band_act
    lda #0
    sta frame_ready
@noupd:
    ; ---- 帯 0 のスクロールと IRQ の予約 ----
    bit PPUSTATUS
    ldx band_act
    lda band_m,x
    sta PPUMASK
    lda band_n,x
    sta M5_NTMAP
    lda band_x,x
    sta PPUSCROLL
    lda band_y,x
    sta PPUSCROLL
    lda band_w1,x
    lsr a
    lsr a
    ora #$A0                ; NMI 許可, スプライト 8x16
    sta PPUCTRL
    bit M5_IRQSTAT          ; 保留中の IRQ を消す
    inx
    lda band_line,x
    beq @noirq
    sta M5_IRQLINE
    stx irq_idx
    lda #$80
    sta M5_IRQSTAT
    bne @sound
@noirq:
    lda #0
    sta M5_IRQSTAT
@sound:
nmi_ppu_done:               ; ここまでが VBlank 内に収まっていること (test/check_timing.py が実測する)
    inc nmi_count
    cli                     ; サウンド処理中も走査線 IRQ は受け付ける
    jsr snd_frame
    pla
    tay
    pla
    tax
    pla
    rti

; ExRAM キューを書く (VBlank 中)
xq_flush:
    lda #2
    sta M5_EXMODE
    ldx #0
@q: lda xq+1,x
    beq @done
    sta nmi_ptr+1
    lda xq,x
    sta nmi_ptr
    lda xq+2,x
    sta irq_n
    inx
    inx
    inx
    ldy #0
@d: lda xq,x
    sta (nmi_ptr),y
    inx
    iny
    cpy irq_n
    bne @d
    beq @q
@done:
    lda #1
    sta M5_EXMODE
    lda #0
    sta xq+1
    sta xq_len
    rts

; 列バッファ (colnt/colex の行 3-29) を列 col_x へ書く．VBlank 中か画面を消している間に呼ぶ
col_flush:
    lda #$84                ; +32 ずつ進む
    sta PPUCTRL
    lda #$20
    sta PPUADDR
    lda col_x
    ora #$60                ; $2060 + 列 = 行 3
    sta PPUADDR
    .repeat 27, i
    lda colnt+3+i
    sta PPUDATA
    .endrepeat
    lda #2
    sta M5_EXMODE           ; ExRAM は描画中しか書けないので，VBlank の間だけ RAM モードにして書く
    ldx col_x
    .repeat 27, i
    lda colex+3+i
    sta M5_EXRAM+(3+i)*32,x
    .endrepeat
    lda #1
    sta M5_EXMODE
    lda #0
    sta col_pending
    lda #$80
    sta PPUCTRL
    rts

; ---------------------------------------------------------------------
; 走査線 IRQ : 次の帯の X/Y スクロールへ切り替える
;   $2006, $2005(Y), $2005(X), $2006 の順に書き，最後の 2 回を HBlank に入れる
irq:
    pha
    txa
    pha
    tya
    pha
    bit M5_IRQSTAT          ; IRQ 受領
    ldx irq_idx
    lda band_w1,x
    sta PPUADDR
    lda band_y,x
    sta PPUSCROLL
    ; ここから HBlank (dot 257-) まで待つ
    .repeat IRQ_DELAY_NOPS
    nop
    .endrepeat
    lda band_n,x
    sta irq_n
    lda band_x,x
    ldy band_w4,x
    ldx irq_n
    sta PPUSCROLL
    sty PPUADDR
    stx M5_NTMAP
    ldx irq_idx
    lda band_m,x
    sta PPUMASK
    inx
    stx irq_idx
    lda band_line,x
    beq :+
    sta M5_IRQLINE
:   pla
    tay
    pla
    tax
    pla
    rti

; ---------------------------------------------------------------------
.segment "FIXC"

; フレームの終わり: 描画データを確定して次の VBlank を待つ
wait_frame:
    lda #1
    sta frame_ready
    lda nmi_count
:   cmp nmi_count
    beq :-
    inc frame_cnt
    ; fallthrough
read_pad:
    lda pad
    sta pad_prev
    jsr @rd
@again:
    lda tmp0
    sta tmp1
    jsr @rd                 ; DPCM 再生中の読み化け対策: 2 回続けて同じ値になるまで読む
    lda tmp0
    cmp tmp1
    bne @again
    sta pad
    eor pad_prev
    and pad
    sta pad_new
    ; ---- 下画面から触った分 (回数の差が押下) ----
    lda tk_flap
    cmp sn_flap
    beq :+
    sta sn_flap
    lda pad_new
    ora #PAD_A
    sta pad_new
:   lda tk_dash
    cmp sn_dash
    beq :+
    sta sn_dash
    lda pad_new
    ora #PAD_B
    sta pad_new
:   lda tk_start
    cmp sn_start
    beq :+
    sta sn_start
    lda pad_new
    ora #PAD_START
    sta pad_new
:   lda tk_notec
    cmp sn_note
    beq :+
    sta sn_note
    txa
    pha
    lda tk_nstg
    ldx tk_note
    jsr note_sfx
    pla
    tax
:   rts
@rd:
    lda #1
    sta JOY1
    sta tmp0
    lsr a
    sta JOY1
:   lda JOY1
    and #3
    cmp #1
    rol tmp0
    bcc :-
    rts

; A = 面 (0-4), X = 高さ (0-7) : その面の音階の音を鳴らす
note_sfx:
    cmp #5
    bcs @r
    cpx #8
    bcs @r
    asl a
    asl a
    asl a
    stx tmp0
    ora tmp0
    tax
    lda note_scale,x
    jmp snd_sfx
@r: rts
; 面の曲の，転調の前と後の両方にある音だけを使う (1: ニ・ヘ長調  2: 変ロ・変ホ長調  3: 嬰ヘ・イ短調  4: ニ・ヘ長調  5: ハ・変ホ長調)
note_scale:
    .byte SFX_N74, SFX_N76, SFX_N79, SFX_N81, SFX_N86, SFX_N88, SFX_N91, SFX_N93
    .byte SFX_N70, SFX_N72, SFX_N75, SFX_N77, SFX_N79, SFX_N82, SFX_N84, SFX_N87
    .byte SFX_N69, SFX_N71, SFX_N74, SFX_N76, SFX_N81, SFX_N83, SFX_N86, SFX_N88
    .byte SFX_N74, SFX_N76, SFX_N79, SFX_N81, SFX_N86, SFX_N88, SFX_N91, SFX_N93
    .byte SFX_N72, SFX_N74, SFX_N77, SFX_N79, SFX_N84, SFX_N86, SFX_N89, SFX_N91

; A = 待つフレーム数
wait_frames:
    sta tmp7
:   jsr wait_frame
    dec tmp7
    bne :-
    rts

; 乱数 (16bit ガロア LFSR). A に 8bit を返す
rand:
    lda rng
    lsr a
    ror rng+1
    bcc :+
    eor #$B4
:   sta rng
    eor rng+1
    rts

; ---- PRG バンク切り替え ----
set_bank8:
    sta bank8
    ora #$80
    sta M5_PRG8
    rts
set_bankA:
    sta bankA
    ora #$80
    sta M5_PRGA
    rts

; ---- 画面を消す / 点ける ----
; 画面を消して NMI を PPU から切り離す (以後メイン側が PPU を直接書ける)
ppu_off:
    jsr bands_single
    ldx band_next
    lda #0
    sta band_m,x
    jsr oam_clear
    jsr wait_frame
    lda #1
    sta nmi_lock
    lda #0
    sta M5_IRQSTAT
    sta PPUMASK
    rts

; 画面を点ける (帯テーブルは呼び出し側が用意しておく)
ppu_on:
    lda #0
    sta nmi_lock
    sta vq
    sta vq_len
    sta xq+1
    sta xq_len
    sta col_pending
    jmp wait_frame

; 帯テーブルを「全画面 1 帯, スクロール 0」にする
bands_single:
    lda band_act
    eor #MAXBAND
    sta band_next
    tax
    lda #0
    sta band_line,x
    sta band_w1,x
    sta band_y,x
    sta band_x,x
    sta band_w4,x
    sta band_line+1,x
    lda #MASK_ONL
    sta band_m,x
    lda #$50
    sta band_n,x
    rts

; ---- OAM ----
oam_clear:
    lda #$F8
    ldx #0
:   sta OAM,x
    inx
    inx
    inx
    inx
    bne :-
    stx oam_idx
    rts

; 残りのスプライトを画面外へ
oam_finish:
    ldx oam_idx
    lda #$F8
:   sta OAM,x
    inx
    inx
    inx
    inx
    bne :-
    stx oam_idx
    rts

; ---- パレット ----
; pal_buf と fade_level から pal_out を作って転送を予約する
pal_commit:
    ldx #31
@l:
    lda pal_buf,x
    ldy fade_level
    beq @st
    bmi @white
@dk:
    sec
    sbc #$10
    bcs :+
    lda #$0F
    bne @st
:   dey
    bne @dk
    beq @st
@white:
    cmp #$0F
    bne :+
    lda #$00
:   pha
    tya
    and #$07
    tay
    pla
@wl:
    clc
    adc #$10
    cmp #$40
    bcc :+
    lda #$30
:   dey
    bne @wl
@st:
    sta pal_out,x
    dex
    bpl @l
    lda pal_out             ; $3F10 は $3F00 の鏡像なので背景色を入れておく
    sta pal_out+16
    lda #1
    sta pal_dirty
    rts

; 暗転 (現在の画面のまま 4 段階)
fade_out:
    lda #1
@l: sta fade_level
    jsr pal_commit
    lda #3
    jsr wait_frames
    lda fade_level
    clc
    adc #1
    cmp #5
    bne @l
    rts

fade_in:
    lda #3
@l: sta fade_level
    jsr pal_commit
    lda #3
    jsr wait_frames
    lda fade_level
    sec
    sbc #1
    bpl @l
    lda #0
    sta fade_level
    rts

; ptr0 の 32 バイトを pal_buf へ
pal_load:
    ldy #31
:   lda (ptr0),y
    sta pal_buf,y
    dey
    bpl :-
    rts

; ---- 一枚絵の読み込み (画面は消えていること) ----
; ptr0 = データ (BGパレット16, NT 960, 拡張属性 960), A = ネームテーブル (0/1)
load_picture:
    asl a
    asl a
    ora #$20
    pha
    ldy #15
:   lda (ptr0),y
    sta pal_buf,y
    dey
    bpl :-
    clc
    lda ptr0
    adc #16
    sta ptr0
    bcc :+
    inc ptr0+1
:   lda #$80
    sta PPUCTRL
    pla
    sta PPUADDR
    lda #0
    sta PPUADDR
    ldx #4                  ; 960 = 3*256 + 192
    ldy #0
@nt:
    lda (ptr0),y
    sta PPUDATA
    iny
    bne :+
    inc ptr0+1
    dex
:   cpx #1
    bne @nt
    cpy #192
    bne @nt
    ; 属性テーブル領域 (ExGrafix では使われない) を 0 に
    lda #0
    ldx #64
:   sta PPUDATA
    dex
    bne :-
    clc
    lda ptr0
    adc #192
    sta ptr0
    bcc :+
    inc ptr0+1
:   ; ---- 拡張属性 ----
    lda #2
    sta M5_EXMODE
    lda #<M5_EXRAM
    sta ptr1
    lda #>M5_EXRAM
    sta ptr1+1
    ldx #4
    ldy #0
@ex:
    lda (ptr0),y
    sta (ptr1),y
    iny
    bne :+
    inc ptr0+1
    inc ptr1+1
    dex
:   cpx #1
    bne @ex
    cpy #192
    bne @ex
    lda #1
    sta M5_EXMODE
    rts

; ネームテーブル A (0/1) を空白で埋める (画面は消えていること)
clear_nt:
    asl a
    asl a
    ora #$20
    sta PPUADDR
    lda #0
    sta PPUADDR
    ldx #4
    tay
:   sta PPUDATA
    iny
    bne :-
    dex
    bne :-
    rts

; スプライト用 CHR バンク ($0000-$0FFF) を 4KB バンク A に向ける
set_sprite_bank:
    asl a
    asl a
    ldx #0
:   sta M5_CHRSPR,x
    clc
    adc #1
    inx
    cpx #4
    bne :-
    rts
; $1000-$1FFF 側
; BG 用の通常バンク ($5128-$512B) を 4KB バンク A に向ける．
; ExGrafix 中は使われないが，各フレーム最初の 2 タイルだけは拡張属性が効く前に読まれるので，
; タイル 0 が空白のバンクを指しておく
set_bg_bank:
    asl a
    asl a
    ldx #0
:   sta M5_CHRBG,x
    clc
    adc #1
    inx
    cpx #4
    bne :-
    rts
set_sprite_bank2:
    asl a
    asl a
    ldx #4
:   sta M5_CHRSPR,x
    clc
    adc #1
    inx
    cpx #8
    bne :-
    rts

; ---- VRAM キューへ追加: X=アドレス上位, Y=下位, A=長さ. 戻り X = データを書く位置 (vq,x) ----
vq_begin:
    pha
    stx tmp0
    ldx vq_len
    lda tmp0
    sta vq,x
    tya
    sta vq+1,x
    pla
    sta vq+2,x
    inx
    inx
    inx
    rts
; データを書き終えたら X を渡して呼ぶ
vq_end:
    stx vq_len
    lda #0
    sta vq,x
    rts

.segment "VECTORS"
    .word nmi, reset, irq
