; 台本を読む仕組み（2 本同時：0=幕の進行，1=大一番の相手）とボス
.segment "CODE"
vm_run:
  lda stop
  bne @r
  ldx #0
  jsr vm_one
  lda bs_on
  beq @r
  lda bs_die
  bne @r
  ldx #1
  jsr vm_one
@r: rts
vm_one:
  lda vm_on,x
  bne :+
@r: rts
: stx vmx2
  lda vm_w,x
  beq @go
  dec vm_w,x
  rts
@go:
  lda vm_q,x
  beq @fetch
  cmp #1
  bne :+
  jsr foes_n           ; 1=人が減るまで
  ldx vmx2
  cmp vm_c2,x
  beq @clr
  bcc @clr
  rts
: cmp #2
  bne :+
  lda cq_t             ; 2=きっかけが済むまで
  beq @clr
  rts
: lda bs_die           ; 3=大一番が済むまで
  cmp #2
  bne @r
@clr:
  lda #0
  sta vm_q,x
@fetch:
  BANKA #BK_SCR
  ldx vmx2
  lda vm_lo,x
  sta ptr2
  lda vm_hi,x
  sta ptr2+1
@next:
  ldy #0
  lda (ptr2),y
  asl
  tax
  lda optab,x
  sta ptr
  lda optab+1,x
  sta ptr+1
  jsr jptr             ; 返り：A=進める長さ．C=1 ならこのコマはここまで
  php
  clc
  adc ptr2
  sta ptr2
  bcc :+
  inc ptr2+1
: ldx vmx2
  lda ptr2
  sta vm_lo,x
  lda ptr2+1
  sta vm_hi,x
  plp
  bcc @next
  rts
.segment "BSS"
vmx2: .res 1
vm_c2: .res 2
trans: .res 1          ; 1=暗転の頼み
trset: .res 1
.segment "CODE"
optab: .word op_end, op_w, op_wn, op_sp, op_cue, op_wq, op_tx, op_song, op_bm, op_by, op_bf, op_bo, op_sh, op_shk, op_se, op_jp, op_tools, op_wb, op_set, op_boss, op_ln, op_lp, op_cp, op_aim, op_bh, op_shout, op_br, op_rsp, op_tr
.macro ARG n
  ldy #n
  lda (ptr2),y
.endmacro
op_end:
  ldx vmx2
  lda #0
  sta vm_on,x
  cpx #0
  bne :+
  lda #1
  sta actend
: lda #0
  sec
  rts
op_w:
  ldx vmx2
  ARG 1
  asl
  bcs :+
  asl
  bcc :++
: lda #255
: sta vm_w,x
  lda #2
  sec
  rts
op_wn:
  ldx vmx2
  ARG 1
  sta vm_c2,x
  lda #1
  sta vm_q,x
  lda #2
  sec
  rts
op_sp:
  ARG 2
  sta t4
  ARG 3
  sta t5
  ARG 4
  sta t6
  ARG 1
  jsr foe_spawn
  lda #5
  clc
  rts
op_cue:
  ARG 1
  sta cq_t
  ARG 2
  sta cq_p
  ARG 3
  sta cq_r
  sta cq_n
  lsr
  sta cq_au
  ldx io_diff          ; やさしい：ねずみが早めに手を出す（ひとりのとき残り 3/4，裏方がいるとき残り 3/8）
  beq :+
  lsr
  clc
  adc cq_au
  sta cq_au
  lsr
  bne :++
: lda #0
: sta cq_ad
  lda #0
  sta cq_k
  sta cq_res
  sta sn_c
  lda side
  sta cq_side
  inc cq_s
  SFX SE_CUE
  lda #4
  clc
  rts
op_wq:
  ldx vmx2
  lda #2
  sta vm_q,x
  lda #1
  sec
  rts
op_tx:
  ARG 1
  sta capq
  lda #2
  clc
  rts
op_song:
  ARG 1
  jsr play_song
  BANKA #BK_SCR
  lda #2
  clc
  rts
op_bm:
  ARG 1
  sta bs_tx
  ARG 2
  sta bs_sp
  lda #3
  clc
  rts
op_by:
  ARG 1
  sta bs_ty
  lda #2
  clc
  rts
op_bf:
  ARG 1
  sta bs_fr
  lda #2
  clc
  rts
op_bo:
  ARG 1
  sta bs_open
  lda #2
  clc
  rts
op_sh:                 ; 種, x, y, vx, vy（大一番では相手の位置から）
  jsr sh_pos
  ARG 1
  jsr shot
  sty t7
  bcc :+
  ARG 4
  ldx t7
  sta s_vx,x
  ARG 5
  sta s_vy,x
: lda #6
  clc
  rts
sh_pos:
  ARG 2
  sta t4
  ARG 3
  sta t5
  lda vmx2
  beq :+
  lda t4
  clc
  adc bs_x
  sta t4
  lda t5
  clc
  adc bs_y
  sta t5
: rts
op_aim:                ; 種, x, y, 速さ：役者をねらう（横だけ合わせ，縦は下へ）
  jsr sh_pos
  ARG 1
  jsr shot
  sty t7
  bcc @r
  lda hx
  sec
  sbc t4
  sta t0
  bcs :+
  eor #$ff
  adc #1
: lsr                  ; |dx|/2 → 速さ 4.4
  cmp #46
  bcc :+
  lda #46
: ldx hx
  cpx t4
  bcs :+
  eor #$ff
  clc
  adc #1
: ldx t7
  sta s_vx,x
  ARG 4
  sta s_vy,x
@r: lda #5
  clc
  rts
op_shk:
  ARG 1
  sta shake
  lda #2
  clc
  rts
op_se:
  ARG 1
  jsr sfx
  lda #2
  clc
  rts
op_jp:
  ARG 1
  pha
  ARG 2
  sta ptr2+1
  pla
  sta ptr2
  lda #0
  sec
  rts
op_tools:
  ARG 1
  sta io_tools
  lda #2
  clc
  rts
op_wb:
  ldx vmx2
  lda #3
  sta vm_q,x
  lda #1
  sec
  rts
op_set:
  ARG 1
  asl
  tax
  lda settab,x
  sta ptr
  lda settab+1,x
  sta ptr+1
  ARG 2
  ldy #0
  sta (ptr),y
  lda #3
  clc
  rts
settab: .word lxd, sn_kind, sea, lf_a, lf_a+1, lf_a+2, dark, hfly, sn_e, ropeY, bs_bobon, io_ph, heat, stormy, lx, rev_a
op_boss:               ; 組, 台本 lo, hi
  ARG 1
  sta trset
  ARG 2
  sta vm_lo+1
  ARG 3
  sta vm_hi+1
  lda #0
  sta vm_w+1
  sta vm_q+1
  lda #1
  sta vm_on+1
  lda #2
  sta trans
  lda #4
  sec
  rts
op_tr:                 ; 暗転して別の組へ
  ARG 1
  sta trset
  lda #1
  sta trans
  lda #2
  sec
  rts
op_ln:
  ldx vmx2
  ARG 1
  sta vm_c,x
  lda #2
  clc
  rts
op_lp:
  ldx vmx2
  dec vm_c,x
  beq :+
  jmp op_jp
: lda #3
  clc
  rts
op_cp:                 ; 場の区切り：ここからやり直せる．裏方がいないとき（と，やさしい）は，ねずみが提灯を 1 つともす
  lda io_auto
  ora io_diff
  beq :+
  jsr heal
:
  lda ptr2
  clc
  adc #1
  sta cp_lo
  lda ptr2+1
  adc #0
  sta cp_hi
  lda #1
  clc
  rts
op_bh:                 ; 相手の体力が n より少なければ飛ぶ
  ARG 1
  cmp io_bhp
  bcc @no
  ARG 2
  pha
  ARG 3
  sta ptr2+1
  pla
  sta ptr2
  lda #0
  sec
  rts
@no:
  lda #4
  clc
  rts
op_br:                 ; 前のきっかけをねずみがやった（遅れた）なら飛ぶ
  lda io_res
  cmp #3
  bne :+
  jmp op_jp
: 
  lda #3
  clc
  rts
op_shout:
  ARG 1
  jsr shout
  lda #2
  clc
  rts
op_rsp:                ; 種：左右どちらかの袖から
  jsr rand
  and #1
  sta t6
  beq :+
  lda #240
  bne :++
: lda #14
: sta t4
  lda #GND
  sta t5
  ARG 1
  jsr foe_spawn
  lda #2
  clc
  rts
foes_n:
  ldy #0
  ldx #NE-1
: lda e_t,x
  beq :+
  iny
: dex
  bpl :--
  tya
  rts
.segment "BSS"
bs_bobon: .res 1
stormy: .res 1
.segment "PLAY"
; ---- ボス ----
boss_run:
  lda bs_on
  bne :+
  rts
: lda bs_hurt
  beq :+
  dec bs_hurt
: lda bs_die
  beq :+
  jmp @die
: ; 横
  lda bs_tx
  sec
  sbc bs_x
  beq @y
  bvs @y
  bmi @lf
  lda bs_sp
  clc
  adc bs_xs
  cmp #16
  bcc @sx
  inc bs_x
  sbc #16
  cmp #16
  bcc @sx
  inc bs_x
  sbc #16
@sx: and #15
  sta bs_xs
  jmp @y
@lf:
  lda bs_sp
  clc
  adc bs_xs
  cmp #16
  bcc @sx
  dec bs_x
  sbc #16
  cmp #16
  bcc @sx
  dec bs_x
  sbc #16
  jmp @sx
@y:
  lda bs_ty
  sec
  sbc bs_y
  beq @bob
  bmi :+
  inc bs_y
  lda bs_ty
  sec
  sbc bs_y
  beq @bob
  inc bs_y
  jmp @bob
: dec bs_y
@bob:
  lda bs_bobon
  beq :+
  lda frame
  lsr
  lsr
  lsr
  and #7
  tax
  lda bobt,x
: sta bs_bob
@page:
  ldx bs_fr
  lda bs_hurt
  cmp #8
  bcc :+
  ldx #2
: lda bs_page,x
  sta s_r1
  rts
@die:
  ldx #2
  lda bs_page,x
  sta s_r1
  lda bs_die
  cmp #2
  bcs @r
  inc bs_c
  lda bs_c
  and #7
  bne :+
  jsr rand
  and #127
  clc
  adc #64
  tay
  lda rnd
  and #63
  clc
  adc #40
  tax
  jsr sparkle
  SFX SE_KO
  lda #6
  sta shake
: lda bs_c
  and #3
  bne :+
  lda bs_y
  cmp #22
  bcs :+
  inc bs_y
: lda bs_c
  cmp #110
  bcc @r
  lda #2
  sta bs_die
@r: rts
.segment "BSS"
bs_c: .res 1
.segment "PLAY"
bobt: .byte 0, 0, 1, 2, 2, 2, 1, 0
; 太刀（t4,t5=中心）が弱い所に届くか → C=1
boss_near:
  lda #34
  bne :+
boss_near2:
  lda #14
: sta t0
  lda bs_die
  bne @no
  lda bs_wx
  clc
  adc bs_x
  sec
  sbc t4
  bcs :+
  eor #$ff
  adc #1
: sec
  sbc bs_ww
  bcc :+
  sbc #18
  bcs @no
: lda bs_wy
  clc
  adc bs_y
  sec
  sbc t5
  bcs :+
  eor #$ff
  adc #1
: sec
  sbc bs_wh
  bcc :+
  cmp t0
  bcs @no
: sec
  rts
@no: clc
  rts
; A=強さ（1 太刀，4 見得，8 バッタリ見得）
boss_hit:
  sta t0
  lda bs_die
  bne @r
  lda t0
  cmp #4
  bcs @ok
  lda bs_open
  bne @ok
  SFX SE_CLANG
  lda t4
  tay
  ldx t5
  jmp sparkle
@ok:
  lda #14
  sta bs_hurt
  lda #4
  sta stop
  lda io_bhp
  sec
  sbc t0
  bcs :+
  lda #0
: sta io_bhp
  pha
  lda bs_open          ; 決まった数だけ当てたら起きあがる
  beq :+
  dec bs_open
:
  lda t4
  tay
  ldx t5
  jsr sparkle
  jsr hitgain
  lda #1
  ldx #4
  jsr score
  SFX SE_BHIT
  pla
  bne @r
  lda #1
  sta bs_die
  lda #0
  sta bs_c
  sta bs_open
  lda #40
  jsr heat_add
  lda #SH_NARAKU
  jsr shout
  ldx #NE-1
: lda e_t,x
  beq :+
  jsr foe_ko
: dex
  bpl :--
  ldy #NS-1
: lda #0
  sta s_t,y
  dey
  bpl :-
@r: rts
