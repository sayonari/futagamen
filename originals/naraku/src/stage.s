; 舞台のからくり：せり，回り舞台，雪，明かり，鳴り物，きっかけ
.segment "PLAY"
LIFTX: .byte 32, 104, 176
; X=せり → t2/t3 に，その面のせりの列の番地（18 行目＋A 行）
lift_adr:
  sta t0
  lda LIFTX,x
  lsr
  lsr
  lsr
  sta t2
  lda t0               ; 行 0-5 → $2240+32*行
  asl
  asl
  asl
  asl
  asl
  clc
  adc t2
  adc #$40
  sta t2
  lda side
  asl
  asl
  ora #$22
  sta t3
  bcc :+
  inc t3
: rts

lifts:
  ; おとなしく戻る合図，回っている間は下ろす
  ldx #2
@mv:
  lda rev_on
  ora trans            ; 盆が回る間と暗転の間は，みな下ろす
  bne @zero
  lda io_auto
  bne @au
  lda o_lift,x
  cmp #$ff
  beq @au
  cmp #49
  bcc @tg
  lda #48
  bne @tg
@au:
  lda stormy           ; 道具が勝手に暴れる
  beq :+
  jsr storm
: lda lf_a,x
@tg:
  ldy sea
  beq @tg2
  cmp #14              ; 海では沈みきらない
  bcs @tg2
  lda #14
  bne @tg2
@zero:
  lda #0
@tg2:
  and #$fe
  sta lf_t,x
  sec
  sbc lf_h,x
  beq @still
  bcc @dn
  cmp #6
  bcc :+
  lda #6
: cmp #4
  bcc @sl
  ldy frame            ; 立ち上がりはゆっくり
  bne @sl
@sl:
  and #$fe
  bne :+
  lda #2
: sta lf_v,x
  clc
  adc lf_h,x
  sta lf_h,x
  ldy lf_v,x
  cpy #4
  bcc :+
  sty lf_sp            ; 勢いよく上がった
: jmp @snd
@dn:
  cmp #$fc
  bcs :+
  lda #$fc
: sta lf_v,x
  clc
  adc lf_h,x
  sta lf_h,x
@snd:
  lda frame
  and #7
  bne @nx
  txa
  pha
  SFX SE_ROPE
  pla
  tax
  jmp @nx
@still:
  lda lf_v,x
  beq @nx
  bmi :+
  cmp #4
  bcc :+
  jsr lift_top
: lda #0
  sta lf_v,x
@nx:
  dex
  bmi :+
  jmp @mv
:
  ; 描く
  lda st_n
  bne @nodraw
  ldy #2
@dr:
  inc lf_rr
  lda lf_rr
  cmp #3
  bcc :+
  lda #0
  sta lf_rr
: tax
  lda lf_h,x
  cmp lf_d,x
  beq :+
  lda vlen
  cmp #30
  bcs @nodraw
  sty t7
  jsr lift_draw
  ldy t7
: dey
  bpl @dr
@nodraw:
  rts
storm:                 ; ときどき行き先をでたらめに変える
  lda frame
  and #63
  cmp stormt,x
  bne @r
  jsr rand
  and #1
  beq :+
  lda #48
: sta lf_a,x
  lda cq_t             ; おさえる合図の間は上へ上へと暴れる
  cmp #Q_LIFT
  bne @r
  lda #48
  sta lf_a,x
@r: rts
stormt: .byte 5, 25, 45
; 勢いよく上がりきった：乗っている者をはね上げる
lift_top:
  stx vmx
  SFX SE_THUD
  ldx #4
  stx shake
  ldx vmx
  ldy #NE-1
@e:
  lda e_t,y
  beq @n
  lda e_g,y
  sec
  sbc #2
  cmp vmx
  bne @n
  lda e_st,y
  cmp #ES_FLY
  beq @n
  lda #<-5
  sta e_vy,y
  lda #ES_FLUNG
  sta e_st,y
  lda #0
  sta e_g,y
  sta e_tm,y
  lda #4
  jsr heat_add
  lda #SH_YO
  jsr shout
@n:
  dey
  bpl @e
  ldx vmx
  lda hgnd             ; 役者も飛ぶ：A を押していれば大ジャンプ，でなければおっとっと
  sec
  sbc #2
  cmp vmx
  bne @r
  lda hst
  cmp #H_MIEW
  bcs @r
  lda #0
  sta hgnd
  lda pad
  bpl @gag
  lda #<-7
  sta hvy+1
  lda #$80
  sta hvy
  lda #5
  jsr heat_add
  SFX SE_JUMP
  ldx vmx
  rts
@gag:
  lda pad              ; ころぶのは，ぼんやり立っていた時だけ（ねずみ任せのときはころばせない）
  ora io_auto
  bne @r
  lda lf_h,x
  cmp #40
  bcc @r
  lda #<-3
  sta hvy+1
  jsr gag
@r:
  ldx vmx
  rts

; せり X を lf_h に合わせて描く
lift_draw:
  lda #48
  sec
  sbc lf_h,x
  lsr
  lsr
  lsr
  sta t4               ; 上端の行
  lda #48
  sec
  sbc lf_d,x
  lsr
  lsr
  lsr
  sta t5               ; 前の上端の行
  lda #48
  sec
  sbc lf_h,x
  and #6
  sta t6               ; 行の中のずれ 0,2,4,6
  lda lf_h,x
  sta lf_d,x
  stx vmx
  ; 書く範囲：同じ行なら上端と次の行だけ，違うなら上の変わった行から下まで
  lda t4
  cmp t5
  bne @wide
  sta n_r
  clc
  adc #1
  sta n_e
  jmp @go
@wide:
  bcc :+
  lda t5
: sta n_r
  lda #5
  sta n_e
@go:
@row:
  lda n_r
  cmp #6
  bcc :+
  jmp @end
:
  ldx vmx
  jsr lift_adr
  lda #6
  jsr vhead
  ; この行の左・中・右の絵
  lda n_r
  cmp t4
  bcc @beh
  beq @cap
  sbc t4
  cmp #1
  bne @body
  ldy t6
  beq @body
  lda lowt-2,y         ; ふたの下の部分
  bne @lmr
@body:
  and #1
  beq :+
  lda #TL_BODY1
  bne @lmr
: lda #TL_BODY0
  bne @lmr
@beh:
  jsr ltsel
  ldy n_r
  lda (ptr),y
  ldy #6
: sta vbuf,x
  inx
  dey
  bne :-
  beq @next
@cap:
  lda t6
  bne :+
  lda #TL_CAP
  bne @lmr
: jsr ltsel
  lda n_r
  asl
  adc n_r
  adc t6
  tay                  ; 6 + 行*3 + (ずれ/2-1) → 行*3+ずれ-2 を別表で
  jsr mixidx
  lda (ptr),y
@lmr:
  sta vbuf,x
  clc
  adc #1
  sta vbuf+1,x
  sta vbuf+2,x
  sta vbuf+3,x
  sta vbuf+4,x
  adc #1
  sta vbuf+5,x
@next:
  inc n_r
  lda n_e
  cmp n_r
  bcc @end
  jmp @row
@end:
  ldx vmx
  rts
lowt: .byte TL_LOW, 0, TL_LOW+3, 0, TL_LOW+6
.segment "BSS"
n_r: .res 1
n_e: .res 1
.segment "PLAY"
mixidx:                ; y = 6 + 行*3 + ずれ/2 - 1
  lda t6
  lsr
  sta t0
  lda n_r
  asl
  adc n_r
  adc t0
  adc #5
  tay
  rts
ltsel:
  lda #<ltab
  sta ptr
  lda #>ltab
  sta ptr+1
  lda side
  beq :+
  lda #<(ltab+24)
  sta ptr
  lda #>(ltab+24)
  sta ptr+1
: rts

; ---- 回り舞台 ----
revolve:
  lda rev_on
  bne @run
  ; 始まり：手で回し始めたか，自動の指図
  lda rev_a
  bne @st2
  lda io_auto
  bne @r
  lda o_bong
  beq @r
  lda o_bon
  cmp #6
  bcc @r
@st:
  lda io_tools
  and #2
  beq @r
@st2:
  lda #1
  sta rev_on
  lda #0
  sta rev_p
@r: rts
@run:
  ; せりが下りきるのを待つ
  lda lf_d
  ora lf_d+1
  ora lf_d+2
  bne @r
  lda st_n
  bne @r
  lda rev_p
  sta t0
  lda rev_a
  bne @auto
  lda io_auto
  bne @auto
  lda o_bong
  beq @auto            ; 手をはなしたら，近い方へ
  lda rev_p
  cmp #246
  bcs @go3             ; もうひと息のところまで来たら，そのまま回りきる
  lda o_bon
  sec
  sbc rev_p
  beq @r
  bcs @fw
  lda o_bon            ; 逆には戻さない（少しなら待つ）
  jmp @r
@fw:
  cmp #7
  bcc :+
  lda #7
: jmp @add
@auto:
  lda rev_a
  bne @go3
  lda rev_p
  cmp #90
  bcs @go3
  sec                  ; 半ばまでに放した：戻る
  sbc #4
  bcs :+
  lda #0
  sta rev_on
: sta rev_p
  lda #<4
  sta t1
  jmp @carry
@go3:
  lda #3
@add:
  clc
  adc rev_p
  bcs @flip
  sta rev_p
  sec
  sbc t0
  eor #$ff
  clc
  adc #1
  sta t1               ; 盆の上の者は左へ運ばれる
@carry:
  lda frame
  and #7
  bne :+
  SFX SE_GEAR
: jmp rev_carry
@flip:
  lda side
  eor #1
  sta side
  lda #0
  sta rev_p
  sta rev_on
  sta rev_a
  lda sea              ; 海の幕：回りおわって舟が上がるまでは守る
  beq :+
  lda #130
  sta hinv
: SFX SE_THUD
  lda #6
  sta shake
  lda #SH_YO
  jsr shout
  rts
rev_carry:
  ldx #NE-1
@l:
  lda e_t,x
  beq @n
  lda e_g,x
  beq @n
  lda e_x,x
  clc
  adc t1
  sta e_x,x
  bcs @n               ; 左へはみ出したら退場
  cmp #240
  bcc @n
  lda #0
  sta e_t,x
  lda #6
  jsr heat_add
  lda #SH_LAUGH
  jsr shout
@n:
  dex
  bpl @l
  lda hgnd             ; 役者は逆らって歩く．少しだけ流される
  beq @r
  lda frame
  and #1
  bne @r
  lda hx
  cmp #20
  bcc @r
  dec hx
@r: rts

; ---- 雪と紙ふぶき ----
snow:
  lda sn_e
  beq @cl
  dec sn_e
  lda sn_e
  and #3
  bne @cl
  jsr rand
  and #$7f
  sta t0
  jsr rand
  and #$7f
  clc
  adc t0
  tay
  lda #26
  jsr flake
  lda sn_kind
  bne @cl
  ; 床の 1 列に積もる
  lda sn_cov
  cmp #64
  bcs :+
  inc sn_cov
: jsr rand
  and #31
  tax
  lda sea
  bne @cl
  lda flo,x
  cmp #TF_SNOW
  beq @cl
  lda #TF_SNOW
  jsr setflo
@cl:
  rts
; Y=横, A=縦 に 1 ひら
flake:
  ldx #NP-1
: ldy p_l,x
  beq :+
  dex
  bpl :-
  rts
: sta p_y,x
  lda t0
  sta p_x,x
  jsr rand
  and #15
  sec
  sbc #8
  sta p_vx,x
  lda rnd
  and #7
  clc
  adc #14
  sta p_vy,x
  lda sn_kind
  asl
  clc
  adc #PK_FLAKE
  sta p_k,x
  lda #150
  sta p_l,x
  rts
; 床の X 列を絵 A に
setflo:
  sta flo,x
  sta t1
  lda vlen
  cmp #80
  bcs @r
  txa
  sta t2
  lda #$23
  sta t3
  lda t1
  pha
  lda #1
  jsr vhead
  pla
  sta vbuf,x
@r: rts
floor_reset:
  ldx #31
: lda sea
  beq :+
  txa
  and #1
  clc
  adc #TF_SEA
  bne :++
: txa
  and #7
  clc
  adc #TF_FLOOR
:
  sta flo,x
  dex
  bpl :---
  rts

; ---- 下画面からの注文を読む ----
desk_in:
  lda o_heart
  beq @au
  dec o_heart
  lda #0
  beq :+
@au:
  lda #1
: sta io_auto
  ; 鳴り物の回数の差
  lda o_tsuke
  tax
  sec
  sbc o_ts
  sta ts_new
  stx o_ts
  lda o_drum
  tax
  sec
  sbc o_dr
  sta dr_new
  stx o_dr
  lda o_snow
  tax
  sec
  sbc o_sn
  stx o_sn
  ldy io_auto
  bne @nosn
  cmp #0
  beq @nosn
  cmp #14
  bcc :+
  pha
  jsr basket           ; ふりすぎると籠ごと落ちる
  pla
: asl
  asl
  clc
  adc sn_e
  bcc :+
  lda #160
: cmp #160
  bcc :+
  lda #160
: sta sn_e
  lda sn_c
  clc
  adc #6
  bcs :+
  sta sn_c
:
@nosn:
  ; 明かり
  lda io_auto
  bne @lau
  lda o_light
  bne @lset
@lau:
  lda lxd
@lset:
  sta t0
  beq @l0
  lda lx
  bne :+
  lda t0
  sta lx
: lda t0
  sec
  sbc lx
  beq @ld
  bcs @lr
  cmp #<-6
  bcs :+
  lda #<-6
: bne @la
@lr:
  cmp #6
  bcc @la
  lda #6
@la:
  clc
  adc lx
  sta lx
  jmp @ld
@l0:
  sta lx
@ld:
  ; ツケ
  inc ts_t
  bne :+
  dec ts_t
: inc hit_t
  bne :+
  dec hit_t
: lda ts_new
  beq @nt
  SFX SE_TSUKE
  lda #0
  sta ts_t
  lda hst
  cmp #H_MIEW
  beq @nt
  cmp #H_MIEH
  beq @nt
  lda cq_t
  cmp #Q_TSUKE
  beq @nt
  lda hit_t
  cmp #20
  bcs @idle
  lda #20
  sta hit_t
  inc io_hits
  lda #3
  jsr heat_add
  lda #1
  ldx #4
  jsr score
  ldy hx
  ldx hy
  jsr sparkle
  jmp @nt
@idle:
  inc idle_ts
  lda idle_ts
  cmp #7
  bcc @nt
  lda #0
  sta idle_ts
  lda #SH_LAUGH
  jsr shout
@nt:
  inc idle_tt
  lda idle_tt
  and #31
  bne :+
  lda idle_ts
  beq :+
  dec idle_ts
:
  ; 太鼓：床にいる者がはねる
  lda dr_cd
  beq :+
  dec dr_cd
: lda dr_new
  beq @nd
  SFX SE_TAIKO
  lda dr_cd
  bne @nd
  lda #24
  sta dr_cd
  lda #3
  sta shake
  ldx #NE-1
@dl:
  lda e_t,x
  beq @dn
  lda e_g,x
  beq @dn
  lda e_st,x
  cmp #ES_FLY
  bcs @dn
  lda #<-2
  sta e_vy,x
  lda #0
  sta e_g,x
  lda #ES_STUN
  sta e_st,x
  lda #30
  sta e_tm,x
@dn:
  dex
  bpl @dl
@nd:
  ; SELECT：足もとのせりの合図
  lda call_t
  beq @nc
  dec call_t
  bne @nc
  ldx call_l           ; 裏方が動かなければ，ねずみが動かす
  lda #40
  ldy lf_h,x
  cpy #24
  bcc :+
  lda #0
: sta lf_a,x
@nc:
  lda padn
  and #BT_SEL
  beq @r
  lda io_tools
  and #1
  beq @r
  jsr hlift
  bcc @r
  stx call_l
  stx io_calll
  inc io_call
  lda io_auto
  beq :+
  lda #1
  bne :++
: lda #70
: sta call_t
  SFX SE_CLAPH
@r: rts
; 役者の横位置にあるせり → X, C=1
hlift:
  lda hx
liftat:                ; A=横位置
  ldx #2
: cmp LIFTX,x
  bcc :+
  pha
  sbc LIFTX,x
  cmp #48
  pla
  bcc @y
: dex
  bpl :--
  clc
  rts
@y: sec
  rts

; ---- 台本の合図（きっかけ） ----
; 1 目盛り=4 コマ．時間切れになると，ねずみたちがあわててやる
cue_run:
  lda sign_t
  beq :+
  dec sign_t
: lda o_touch          ; 裏方が道具に手をかけた：看板を出す
  beq :+
  sta sign_k
  lda #20
  sta sign_t
: lda cq_t
  bne :+
  rts
: sta sign_k
  lda #20
  sta sign_t
  jsr cue_ok
  bcs @ok
  lda frame
  and #3
  bne @r
  lda cq_r
  beq :+
  dec cq_r
: lda io_auto
  beq @desk
  lda cq_r             ; 裏方がいないとき：ころあいで，ねずみがやる
  cmp cq_au
  bne :+
  jsr cue_mice
: lda cq_r
  bne @r
@desk:
  lda cq_ad
  cmp cq_r
  bcc @r
  lda cq_res
  bne @r               ; もうねずみが動いている
  lda #3
  sta cq_res
  jsr cue_mice
@r: rts
@ok:
  ldx cq_res
  bne @set             ; ねずみがやった（3）
  ldx #1
  lda cq_r
  asl
  cmp cq_n
  bcs @set             ; 前半で決めた＝ぴったり
  ldx #2
@set:
  stx io_res
  inc io_rs
  inc io_cues
  lda #0
  sta cq_t
  lda io_auto
  beq :+
  ldx #3
: cpx #1
  bne :+
  inc io_best
  jsr heal             ; ぴったり決まると，役者の提灯が 1 つともる
  lda #12
  jsr heat_add
  lda #3
  ldx #4
  jsr score
  lda #SH_MATTE
  jsr shout
  SFX SE_GOOD
  rts
: cpx #2
  bne :+
  lda #6
  jsr heat_add
  lda #1
  ldx #4
  jsr score
  lda #SH_YO
  jsr shout
  SFX SE_GOOD
  rts
: lda io_auto
  ora io_diff
  bne :+
  lda #SH_LAUGH
  jsr shout
  rts
: lda io_cues          ; 裏方がいないとき（と，やさしい）は，きっかけ 3 つごとに提灯が 1 つともる
: sec
  sbc #3
  beq :+
  bcs :-
  bcc :++
: jsr heal
: lda #3
  jmp heat_add
heal:
  lda hp
  beq :+
  cmp io_hpm
  bcs :+
  inc hp
: rts
; できたか → C=1
cue_ok:
  lda cq_t
  asl
  tax
  lda cqtab,x
  sta ptr
  lda cqtab+1,x
  sta ptr+1
  jmp (ptr)
cqtab: .word c_no, c_lift, c_bon, c_light, c_snow, c_tsuke, c_drum, c_wire
c_no: sec
  rts
c_lift:                ; cq_p：下 2 桁=どれ（3=どれでも），$80=下げる
  lda cq_p
  bmi @dn
  and #3
  cmp #3
  bcs @any
  tax
  lda lf_h,x
  cmp #36
  rts
@any:
  ldx #2
: lda lf_h,x
  cmp #36
  bcs :+
  dex
  bpl :-
  clc
: rts
@dn:
  and #3
  tax
  lda lf_h,x
  cmp #4
  bcs :+
  sec
  rts
: clc
  rts
c_bon:
  lda side
  cmp cq_side
  beq :+
  sec
  rts
: clc
  rts
c_light:               ; cq_p=照らす横位置
  lda lx
  beq @no
  sec
  sbc cq_p
  bcs :+
  eor #$ff
  adc #1
: cmp #22
  bcs @no
  inc cq_k
  lda cq_k
  cmp #14
  rts
@no:
  lda #0
  sta cq_k
  clc
  rts
c_snow:
  lda sn_c
  cmp cq_p
  rts
c_tsuke:
  lda ts_new
  jmp :+
c_drum:
  lda dr_new
: clc
  adc cq_k
  sta cq_k
  cmp cq_p
  rts
c_wire:
  lda ropeY
  sec
  sbc cq_p
  bcs :+
  eor #$ff
  adc #1
: cmp #12
  bcc :+
  clc
  rts
: sec
  rts
; ねずみたちがやる
cue_mice:
  lda cq_t
  cmp #Q_LIFT
  bne @nolift
  lda cq_p
  and #3
  cmp #3
  bne :+
  lda #1
: tax
  lda cq_p
  bmi :+
  lda #44
  sta lf_a,x
  lda #$ff
  sta o_lift,x
  bne @r
: lda #0
  sta lf_a,x
  sta stormy
  lda #$ff
  sta o_lift,x
@r: inc io_lrs
  rts
@nolift:
  cmp #Q_BON
  bne :+
  lda #1
  sta rev_a
  rts
: cmp #Q_LIGHT
  bne :+
  lda cq_p
  sta lxd
  sta lx
  lda #0
  sta o_light
  rts
: cmp #Q_SNOW
  bne :+
  lda #160
  sta sn_e
  lda cq_p
  sta sn_c
  rts
: cmp #Q_WIRE
  bne :+
  lda cq_p
  sta ropeY
  rts
: cmp #Q_DRUM
  beq :+
  SFX SE_TSUKE
  jmp @k
: SFX SE_TAIKO
  lda #3
  sta shake
@k:
  lda cq_p
  sta cq_k
  rts

; 籠が落ちてくる
basket:
  ldy #NS-1
: lda s_t,y
  cmp #ST_BASKET
  beq @r
  dey
  bpl :-
  lda hx
  clc
  adc #8
  sta t4
  lda #28
  sta t5
  lda #ST_BASKET
  jsr shot
@r: rts

.segment "CODE"
; 盛り上がり
heat_add:              ; A を足す（X,Y を壊さない）
  clc
  adc heat
  cmp #100
  bcc :+
  lda #100
: sta heat
  rts
heat_sub:
  sta t0
  lda heat
  sec
  sbc t0
  bcs :+
  lda #0
: sta heat
  rts
heat_run:
  inc heatf
  lda heatf
  ldx io_lv            ; わいているほど，さめやすい
  cmp cooltab,x
  bcc :+
  lda #0
  sta heatf
  lda heat
  beq :+
  dec heat
: ldx #0
  lda heat
  cmp #20
  bcc :+
  inx
  cmp #50
  bcc :+
  inx
  cmp #82
  bcc :+
  inx
: cpx io_lv
  beq @r
  bcc @s
  txa
  pha
  SFX SE_CROWD
  lda #60
  sta audt
  pla
  tax
  cpx #3
  bne @s
  lda #SH_NARAKU
  jsr shout
  ldx #3
@s: stx io_lv
@r: rts

cooltab: .byte 160, 80, 44, 26
; 点：桁 X（5=1 の位）に A を足す
score:
  clc
  adc sc,x
  sta sc,x
@c: lda sc,x
  cmp #10
  bcc @d
  sbc #10
  sta sc,x
  dex
  bmi @o
  inc sc,x
  bne @c
@d: rts
@o: lda #9
  ldx #5
: sta sc,x
  dex
  bpl :-
  rts
