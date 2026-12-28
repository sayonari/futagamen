; ---------------------------------------------------------------- 場面の流れ
.segment "CODE"
.macro COPYW src,dst,n  ; n はページ数
.local l
 ldx #0
l:
 .repeat n,i
 lda src+i*256,x
 sta dst+i*256,x
 .endrep
 inx
 bne l
.endmacro
LD=$8000
main:
 lda #0
 sta mpw
 lda #'H'
 sta st_sig
 lda #'D'
 sta st_sig+1
 lda #'S'
 sta st_sig+2
 lda #'2'
 sta st_sig+3
 jsr loadsave
 jsr loadlang
 jmp title

; 1 コマの終わり
endframe:
 lda #1
 sta vready
@w: lda vready
 bne @w
 inc st_frame
 inc playt
 rts

; ---- 層を用意
play_init:
 jsr scroff
 lda #BANK_PLAY
 sta banka
 lda layer
 sta bank8
 jsr setbanks
 COPYW LD,map,12
 COPYW LD+$C00,kt0,2
 ldx #0
@k: lda LD+$E00,x
 sta kconE,x
 lda LD+$E80,x
 sta params,x
 lda LD+$F00,x
 sta elist,x
 inx
 bpl @k
 ldx #63
 lda #K_ROCK
@g: sta mapguard,x
 sta mapguard2,x
 dex
 bpl @g
 ldx #31
@p: lda LD+$F80,x
 sta pal,x
 dex
 bpl @p
 ldx #0
 txa
@lm: sta lmap,x
 sta lmap+256,x
 sta lmap+512,x
 inx
 bne @lm
 jsr putparams
 ; 仕掛けの始末
 lda #0
 sta st_goal
 sta st_got
 sta st_valve
 sta mo_s
 sta mqr
 sta mqw
 sta escape
 sta st_heat
 sta evh
 sta eptr
 sta msgon
 sta polish
 sta st_fst
 sta strgrp
 ldx #NE-1
@e: sta e_type,x
 dex
 bpl @e
 lda #$FF
 ldx #NS-1
@s: sta s_y,x
 dex
 bpl @s
 jsr puttreasure
 ldx layer              ; ともしびを取った後なら台は空
 lda st_relic
 and bit6b,x
 beq @nr
 jsr relicgone
@nr:
 lda pr_sx
 sta startx
 lda pr_sy
 sta starty
 jsr hudinit
respawn:                ; 主人公を入り口へ
 lda startx
 jsr mul16
 sta px+1
 stx px+2
 lda starty
 jsr mul16
 clc
 adc #4
 sta py+1
 stx py+2
 lda #0
 sta px
 sta py
 sta vx
 sta vx+1
 sta vy
 sta vy+1
 sta pst
 sta digt
 sta combo
 sta combot
 sta hitstop
 sta inv
 sta face
 sta moview
 sta inwater
 sta landt
 sta st_ping
 sta lqi
 lda st_hpmax
 bne @h
 lda #3
 sta st_hpmax
@h: sta hp
 lda #100
 sta st_bat
 sta st_air
 lda #$FF
 sta lrow
 sta lrow+1
 ldx #7
@v: sta hudv,x
 dex
 bpl @v
 ldx #NP-1
 lda #0
@f: sta f_n,x
 dex
 bpl @f
 ; 画面の位置を一気に決める
 ldx #120
@c: txa
 pha
 jsr camera
 jsr camera
 pla
 tax
 dex
 bne @c
 WX 8
 WY 16
 jsr probe
 lda cx
 sta hcx
 lda cy
 sta hcy
 jsr scroff
 jsr drawall
 lda #4
 sta bgfade
 sta spfade
 lda #1
 sta splitmode
 lda #$28
 sta hudnt
 lda #CHR_HERO
 sta n_chr
 jsr sprbank
 lda layer
 asl
 sta t0
 asl
 adc t0
 clc
 adc #CHR_LAY
 sta n_chr+4
 adc #1
 sta n_chr+5
 adc #1
 sta animc
 jsr camcommit
 jsr oamclear
 jsr fadepal
 lda #0
 sta fadet
 sta stimer
 lda #SC::PLAY
 sta scene
 jsr scron
 lda pr_song
 jmp snd_play
sprbank: lda layer
 asl
 clc
 adc #CHR_LSPR
 sta n_chr+1
 rts
.segment "WRAM"
params: .res 128
pr_sx=params
pr_sy=params+1
pr_theme=params+2
pr_song=params+3
pr_liq=params+4
pr_liqspd=params+5
pr_liqpal=params+6
pr_lava=params+7
pr_dark=params+8
pr_nv=params+9
pr_vx=params+10
pr_vy=params+13
pr_vl=params+16
pr_sw=params+24         ; swx4 swy4
pr_door=params+32       ; x16 y16
pr_nc=params+64
pr_cx=params+65
pr_cy=params+81
pr_rx=params+97         ; ともしびの台
pr_ry=params+98
pr_hot=params+99
.segment "CODE"
bit6b: .byte 1,2,4,8,16,32
putparams:
 lda pr_theme
 sta theme
 lda pr_liq
 sta liq
 sta liqt
 lda pr_liqspd
 sta liqspd
 lda pr_liqpal
 sta liqpal
 lda pr_lava
 sta liqk_lava
 sta st_liqk
 lda pr_dark
 sta dark
 lda #0
 sta lampr
 lda pr_nv
 sta nvalve
 ldx #2
@a: lda pr_vx,x
 sta valx,x
 lda pr_vy,x
 sta valy,x
 dex
 bpl @a
 ldx #7
@b: lda pr_vl,x
 sta vlevel,x
 lda pr_sw,x
 sta swx,x
 dex
 bpl @b
 ldx #31
@c: lda pr_door,x
 sta doorx,x
 dex
 bpl @c
 rts
; 宝の置き場所を毎回くじで決める
puttreasure:
 ldx #5
 lda #$FF
@a: sta trx,x
 sta try,x
 dex
 bpl @a
 ldy #0
@l: sty t5
 lda layer
 asl
 sta t0
 asl
 adc t0
 adc t5
 tax
 lda cat,x
 beq @put
 ldy t5
 lda st_got
 ora bit6b,y
 sta st_got
 jmp @n
@put:
 jsr rand
 and #15
 tax
@q: cpx pr_nc
 bcc @r
 ldx #0
@r: lda pr_cx,x
 cmp #$FF
 bne @ok
 inx
 bne @q
@ok: ldy t5
 sta trx,y
 sta cx
 lda pr_cy,x
 sta try,y
 sta cy
 lda #$FF
 sta pr_cx,x
 jsr getcell
 lda #K_SOFTT
 sta (p0),y
@n: ldy t5
 iny
 cpy #6
 bne @l
 rts
relicgone:
 lda pr_rx
 sta cx
 lda pr_ry
 sta cy
 jsr getcell
 lda #K_PEDEST
 sta (p0),y
 rts
; 計器盤の下地（画面を消している間に）
hudinit:
 lda st_lang
 sta langsh
 lda #BANK_TEXT
 sta bank8
 jsr setbanks
 lda #$2B
 sta $2006
 lda #$40
 sta $2006
 ldx #0
@a: lda hudnam,x
 sta $2007
 inx
 bpl @a
 lda #$2F
 sta $2006
 lda #$40
 sta $2006
 lda #0
 tax
@b: sta $2007
 inx
 bpl @b
 lda #$2F
 jsr @at
 lda #$2B
 jsr @at
 lda #$2B               ; 層の名前
 sta t0
 lda #$8A
 sta t1
 lda layer
 clc
 adc #MSG_LAYER
 jmp puttext
@at: sta $2006
 lda #$F0
 sta $2006
 ldx #16
 lda #$FF
@c: sta $2007
 dex
 bne @c
 rts

; ---- 状態の控えを下画面へ
statecopy:
 lda scene
 sta st_scene
 lda layer
 sta st_layer
 lda px+1
 sta st_px
 lda px+2
 sta st_px+1
 lda py+1
 sta st_py
 lda py+2
 sta st_py+1
 lda hp
 sta st_hp
 lda panim
 ldx face
 beq @a
 ora #$80
@a: sta st_anim
 lda liq
 sta st_liq
 lda liqt
 sta st_liqt
 rts

; ---------------------------------------------------------------- 探検の 1 コマ
.segment "CODE"
playloop:
 jsr readpad
 jsr mailbox
 lda scene
 cmp #SC::PLAY
 beq @play
 cmp #SC::FOUND
 bne @a
 jsr found
 jmp @draw
@a: cmp #SC::PAUSE
 bne @b
 jsr pausetick
 jmp @draw
@b: cmp #SC::MENU
 bne @c
 lda bgfade             ; 下で鑑定中：上は少し暗くして待つ
 bne @b1
 lda #1
 sta bgfade
 jsr fadepal
@b1: lda #AN_SIT
 sta panim
 lda padp
 and #P_B|P_ST
 beq @draw
 lda #SC::PLAY
 sta scene
 lda #0
 sta bgfade
 jsr fadepal
 jmp @draw
@c: cmp #SC::TRANS
 bne @d
 jsr transtick
 jmp @draw
@d: cmp #SC::OVER
 bne @draw
 jsr overtick
 jmp @draw
@play:
 jsr fadein
 lda padp
 and #P_ST
 beq @np
 lda #SC::PAUSE
 sta scene
 lda #1
 sta bgfade
 sta spfade
 jsr fadepal
 jsr dosave
 lda #MSG_PAUSE
 jsr say
 lda #SFX_PAUSE
 jsr sfx
 jmp @draw
@np:
 jsr selectkey
 lda moview
 bne @mv
 jsr player
 lda scene
 cmp #SC::PLAY
 bne @draw
@mv:
 lda hitstop
 bne @hs
 jsr entities
@hs: jsr spawn
 jsr sandtick
 jsr moletick
 jsr liqtick
 jsr heattick
 jsr pingtick
@draw:
 lda scene
 cmp #SC::PAUSE
 beq @nofx
 jsr fxmove
@nofx:
 jsr camera
 jsr scrollstrips
 jsr liqdraw
 jsr lighttick
 lda strip
 bne @nohud
 jsr langtick
 jsr saytick
 jsr hudtick
@nohud:
 jsr runcells
 jsr oamclear
 jsr drawitem
 jsr drawhero
 lda scene
 cmp #SC::FOUND
 beq @f
 jsr drawmole
 jsr drawents
@f: jsr drawfx
 jsr camcommit
 jsr statecopy
 jsr stream
 jsr endframe
 jmp playloop

fadein:                 ; 場面が始まってから少しずつ明るく
 lda bgfade
 beq @x
 inc fadet
 lda fadet
 and #7
 bne @x
 dec bgfade
 lda bgfade
 sta spfade
 jsr fadepal
 lda bgfade
 bne @x
 lda stimer
 bne @x
 inc stimer
 lda layer
 clc
 adc #MSG_ENTER
 jmp say
@x: rts

; SELECT：短く＝その場で音波，長押し＝もぐらを動かす
selectkey:
 lda pad
 and #P_SEL
 beq @rel
 inc selhold
 lda selhold
 cmp #16
 bcc @x
 lda layer
 cmp #2
 bcc @x
 lda moview
 bne @on
 lda #1
 sta moview
 lda mo_s
 bne @on
 jsr moleout
@on:
 lda #40
 sta selhold
 lda mqr
 cmp mqw
 bne @x
 lda mst
 cmp #2
 bcs @x
 ldx #0
 lda pad
 lsr
 bcs @p
 ldx #1
 and #2
 bne @p
 ldx #2
 lda pad
 and #P_L
 bne @p
 ldx #3
 lda pad
 and #P_U
 beq @x
@p: txa
 ldx mqw
 sta mqbuf,x
 inx
 txa
 and #63
 sta mqw
@x: rts
@rel:
 lda selhold
 beq @x
 ldx #0
 stx selhold
 stx moview
 cmp #16
 bcs @x
 lda st_bat
 cmp #8
 bcs @p1
 lda #SFX_CLANG
 jmp sfx
@p1: sbc #8
 sta st_bat
 WX 8
 WY 16
 jsr probe
 lda cx
 sta st_pcx
 lda cy
 sta st_pcy
 jmp pingstart

heattick:
 lda pr_hot
 beq @x
 inc heatt
 lda heatt
 and #15
 bne @x
 lda px+1
 WY 20
 lda t2
 ldx t3
 jsr y8
 clc
 adc #9                 ; 溶岩まで 9 段（72 ドット）以内なら熱い
 cmp liq
 bcs @hot
 lda st_heat
 beq @x
 dec st_heat
 dec st_heat
 bpl @x
 lda #0
 sta st_heat
@x: rts
@hot:
 lda st_heat
 cmp #100
 bcs @burn
 adc #3
 sta st_heat
 rts
@burn: jmp hurt

pausetick:
 lda padp
 and #P_ST
 beq @x
 lda #SC::PLAY
 sta scene
 lda #0
 sta bgfade
 sta spfade
 jsr fadepal
 jsr hush
 lda #SFX_PAUSE
 jmp sfx
@x: rts

transtick:
 lda #AN_BACK
 sta panim
 inc stimer
 lda stimer
 cmp #40
 bcc @x
 and #7
 bne @x
 inc bgfade
 lda bgfade
 sta spfade
 jsr fadepal
 lda bgfade
 cmp #5
 bcc @x
 inc layer
 lda layer
 cmp #6
 bne @n
 dec layer
 jsr dosave
 jmp ending
@n:
 jsr dosave
 ldx #$FF               ; 戻り先を捨てて新しい層へ
 txs
 jsr play_init
 jmp playloop
@x: rts

overtick:
 lda #AN_HURT
 sta panim
 inc stimer
 lda stimer
 cmp #1
 bne @a
 lda #SONG_OVER
 jsr snd_play
@a: cmp #70
 bcc @x
 and #15
 bne @x
 inc bgfade
 lda bgfade
 sta spfade
 jsr fadepal
 lda bgfade
 cmp #5
 bcc @x
 lda escape
 beq @ne
 lda pr_liq             ; 逃げ切り直し：溶岩を戻す
 sta liq
@ne:
 ldx #$FF
 txs
 jsr respawn
 lda #1
 sta stimer
 lda #MSG_RETRY
 jsr say
 jmp playloop
@x: rts

; ---------------------------------------------------------------- 掘り出しの場面
found:
 lda stimer
 cmp #255
 beq @wait
 inc stimer
 lda stimer
 cmp #1
 bne @1
 lda #0
 jsr snd_play
 lda #0
 sta polish
 lda st_last
 cmp #36
 bcc @1
 lda #0
 sta st_fst
@1: lda stimer
 cmp #8
 bne @2
 lda #1|$80
 bne @fd
@2: cmp #14
 bne @3
 lda #3|$80
@fd: sta bgfade
 jmp fadepal
@3: cmp #22
 bne @4
 ldx #CHR_ITEM
 lda st_last
 cmp #32
 bcc @3a
 ldx #CHR_ITEM+2
@3a: stx n_chr+1
 lda #1|$80
 sta bgfade
 jsr fadepal
 lda #SONG_FOUND
 ldx st_last
 cpx #36
 bcc @3b
 lda #SONG_RELIC
@3b: jmp snd_play
@4: bcc @5
 lda #AN_JOY
 sta panim
 lda stimer
 cmp #70
 bne @5
 lda st_last
 clc
 adc #MSG_ITEM
 jmp say
@5: rts
@wait:
 lda #AN_JOY
 sta panim
 lda st_last
 cmp #36
 bcs @end
 lda st_fst
 cmp #3
 beq @done
 cmp #2
 beq @bkey
 cmp #1
 bne @end
 lda padp
 bpl @bkey
 inc polish
 lda #SFX_RUB
 jsr sfx
 jsr rubstar
 lda polish
 cmp #8
 bcc @r
 ldx st_last
 lda cat,x
 cmp #2
 bcs @dn
 lda #2
 jsr grade
 jsr dosave
@dn: lda #3
 sta st_fst
@r: rts
@bkey: lda padp
 and #P_B|P_ST
 beq @r
 lda #0
 sta st_fst
@end:
 lda #0
 sta bgfade
 sta spfade
 sta st_fst
 jsr fadepal
 jsr sprbank
 jsr dosave
 lda #SC::PLAY
 sta scene
 lda #1
 sta stimer
 lda escape
 beq @ns
 lda #SONG_ESCAPE
 bne @sg
@ns: lda pr_song
@sg: jsr snd_play
 lda st_last
 cmp #36
 bcc @h
 lda layer
 clc
 adc #MSG_AFTER
 jmp say
@h: jmp hush
@done:                  ; 星の数を見せてから終わる
 inc foundt
 lda foundt
 cmp #90
 bcc @r
 lda #0
 sta foundt
 beq @end
rubstar:
 jsr rand
 and #15
 sbc #4
 sta t4
 WX 4
 lda t0
 clc
 adc t4
 sta t0
 WY -20
 lda #0
 sta t4
 sta t6
 lda #<-6
 sta t5
 lda #14
 sta t7
 lda #SP_GLINT
 ldx #3
 jmp fx
drawitem:
 lda scene
 cmp #SC::FOUND
 jne @x
 lda stimer
 cmp #24
 jcc @x
 ; 高さ：24〜44 で上がる
 cmp #44
 bcc @a
 lda #44
@a: sec
 sbc #24
 sta t4
 WX 0
 lda py+1
 sec
 sbc t4
 sta t2
 lda py+2
 sbc #0
 sta t3
 lda st_last
 asl
 and #63
 clc
 adc #64
 pha
 ldx st_last
 lda itempal,x
 tax
 pla
 jsr spr16
 lda st_last
 cmp #36
 bcs @gl
 lda st_fst
 cmp #3
 bne @gl
 ; 星
 ldx st_last
 lda cat,x
 sec
 sbc #1
 sta t6
 WX -8
 WY -34
@s: lda t6
 beq @x
 pha
 lda #SP_HSTAR
 ldx #0
 jsr spr8
 lda t0
 clc
 adc #11
 sta t0
 bcc @s1
 inc t1
@s1: pla
 sec
 sbc #1
 sta t6
 jmp @s
@gl: lda frame
 and #15
 bne @x
 jmp rubstar
@x: rts
relic_event:
 lda #0
 sta foundt
 ldx layer
 cpx #4
 bne @x
 ; 溶岩の層：取ると溶岩が上がってくる
 lda #1
 sta escape
 lda pr_vl
 sta liqt
 lda pr_rx              ; やり直しはここから
 sta startx
 lda pr_ry
 sec
 sbc #1
 sta starty
@x: rts

; ---------------------------------------------------------------- 題名・はじまり・おわり
; 絵は 32x26 の番号と色．人物は px,py を使って重ねる
picture:                ; 題名の絵を出す（夜の色）
 jsr scroff
 lda #BANK_TEXT
 sta bank8
 lda #BANK_PIC
 sta banka
 jsr setbanks
 lda #$20
 sta $2006
 lda #0
 sta $2006
 ldx #0
@a: lda PICNAM,x
 sta $2007
 inx
 bne @a
@b: lda PICNAM+256,x
 sta $2007
 inx
 bne @b
@c: lda PICNAM+512,x
 sta $2007
 inx
 bne @c
@d: lda PICNAM+768,x
 sta $2007
 inx
 bne @d
 jsr clrpanels
 ldx #31
@p: lda PICPAL,x
 sta pal,x
 dex
 bpl @p
 lda #0
 sta camx
 sta camx+1
 sta camy
 sta camy+1
 sta n_sx
 sta n_sy
 sta n_nt
 sta shake
 sta inv
 sta msgon
 lda #CHR_HERO
 sta n_chr
 lda #CHR_LSPR
 sta n_chr+1
 lda #CHR_TITLE
 sta n_chr+2
 lda #CHR_TITLE+1
 sta n_chr+3
 lda #CHR_TITLE+2
 sta n_chr+4
 lda #CHR_TITLE+3
 sta n_chr+5
 lda #2
 sta splitmode
 lda #$28
 sta hudnt
 ldx #NP-1
 lda #0
@f: sta f_n,x
 dex
 bpl @f
 lda #BANK_PLAY
 sta banka
 jmp setbanks
clrpanels:
 lda #$2B
 jsr @a
 lda #$2F
@a: sta $2006
 pha
 lda #$40
 sta $2006
 lda #0
 tax
@b: sta $2007
 inx
 bpl @b
 pla
 sta $2006
 lda #$F0
 sta $2006
 lda #$FF
 ldx #16
@c: sta $2007
 dex
 bne @c
 rts
tsplit_r: .byte $82,$84,$FF
tsplit_b: .byte CHR_TITLE+4,CHR_TITLE+6
tsplit_r2: .byte $83,$85
tsplit_b2: .byte CHR_TITLE+5,CHR_TITLE+7
tsplit_n: .byte TITLE_L2,TITLE_L3

title:
 ldx #$FF
 txs
 lda #SC::TITLE
 sta scene
 jsr picture
 jsr menutext
 lda #0
 sta bgfade
 sta spfade
 sta menusel
 sta face
 sta stimer
 lda hassave
 beq @ns
 inc menusel
@ns:
 lda #TITLE_HX
 sta px+1
 lda #TITLE_HY
 sta py+1
 lda #0
 sta px+2
 sta py+2
 jsr fadepal
 lda #SONG_TITLE
 jsr snd_play
 jsr scron
@l:
 jsr readpad
 jsr mailbox
 lda frame
 and #127
 cmp #6
 lda #AN_BLINK
 bcc @an
 lda frame
 and #64
 beq @a0
 lda #AN_BREATH
 bne @an
@a0: lda #AN_STAND
@an: sta panim
 lda padp
 and #P_U
 beq @nu
 dec menusel
 bpl @mv
 lda #2
 sta menusel
 bne @mv
@nu: lda padp
 and #P_D|P_SEL
 beq @nd
 inc menusel
 lda menusel
 cmp #3
 bcc @mv
 lda #0
 sta menusel
@mv: lda menusel
 cmp #1
 bne @m2
 lda hassave
 bne @m2
 lda padp
 and #P_U
 beq @m1
 dec menusel
 bpl @m2
@m1: inc menusel
@m2: lda #SFX_TYPE
 jsr sfx
@nd:
 lda padp
 and #P_A|P_ST
 beq @no
 lda menusel
 beq @new
 cmp #1
 beq @cont
 lda st_lang
 eor #1
 jsr picklang
 lda #SFX_TYPE
 jsr sfx
 jmp @no
@cont: lda #SFX_GRADE
 jsr sfx
 jsr fadeout
 jsr loadsave
 jsr loadlang
 jsr play_init
 jmp playloop
@new:
 lda #SFX_GRADE
 jsr sfx
 jmp story
@no:
 lda st_lang            ; 下画面か本人が言葉を変えた：えらぶ行だけ書き直す
 cmp langsh
 beq @lk
 lda vqn
 bne @lk
 lda st_lang
 sta langsh
 lda #$84
 sta t2
 lda #28
 sta t3
 lda #MSG_MENU
 jsr vqtext
 lda #1                 ; 続けて次のコマに題の読み
 sta subq
 bne @lk2
@lk: lda subq
 beq @lk2
 lda vqn
 bne @lk2
 sta subq
 lda #$63
 sta t2
 lda #28
 sta t3
 lda #MSG_SUB
 jsr vqtop
@lk2:
 jsr picframe
 jsr putcursor
 jsr endframe
 jmp @l
putcursor:              ; えらぶ印（背景の文字）
 lda vqn
 bne @x
 ldy #2
@l: lda #$2B
 sta t0
 lda curpos,y
 sta t1
 lda #1
 jsr vqopen
 lda #0
 cpy menusel
 bne @s
 lda #GL_CUR
@s: sta vq,x
 inx
 jsr vqclose
 dey
 bpl @l
@x: rts
curpos: .byte $82,$8B,$94
menutext:
 lda st_lang
 sta langsh
 lda #$2B
 sta t0
 lda #$84
 sta t1
 lda #MSG_MENU
 jsr puttext
 lda #$2B               ; 英語のときは絵の題字の下に読みを添える
 sta t0
 lda #$43
 sta t1
 lda #MSG_SUB
 jmp puttext
fadeout:
 lda #0
 sta stimer
@l: jsr picframe
 jsr endframe
 inc stimer
 lda stimer
 and #7
 bne @l
 inc bgfade
 inc spfade
 jsr fadepal
 lda bgfade
 cmp #5
 bne @l
 lda #1
 sta stimer
 rts
; 絵の場面の 1 コマ：星のまたたき・穴の光・人物
picframe:
 jsr fxmove
 lda frame
 and #15
 bne @n
 jsr rand
 and #31
 clc
 adc #TITLE_GX
 sta t0
 lda #0
 sta t1
 sta t3
 sta t4
 sta t6
 lda #TITLE_GY
 sta t2
 lda #<-9
 sta t5
 lda #60
 sta t7
 lda #SP_GLINT
 ldx #3
 jsr fx
@n:
 jsr oamclear
 jsr drawhero
 jmp drawfx

waitframes:             ; X コマ
 stx stimer
@l: jsr readpad
 jsr picframe
 jsr saytick
 jsr endframe
 lda padp
 and #P_ST
 bne @x
 dec stimer
 bne @l
@x: rts
talk:                   ; A=番号．読み終わりか A/START まで
 jsr say
 lda #0
 sta stimer
@l: jsr readpad
 jsr mailbox
 lda st_lang            ; 途中で言葉が変わったら，その文を言い直す
 cmp langsh
 beq @s
 sta langsh
 lda st_msg
 jsr say
@s: jsr picframe
 jsr saytick
 jsr endframe
 lda padp
 and #P_A|P_ST
 bne @x
 lda msgon
 bne @l
@x: rts
story:
 lda #SC::STORY
 sta scene
 sta st_scene
 ; 新しい記録
 lda #0
 sta layer
 sta st_layer
 sta st_relic
 sta st_total
 sta st_val
 sta st_val+1
 ldx #35
@c: sta cat,x
 dex
 bpl @c
 lda #3
 sta st_hpmax
 jsr rand
 sta st_sid
 jsr rand
 sta st_sid+1
 lda #$40
 jsr clrmenu
 lda #$60
 jsr clrmenu
 lda #$80
 jsr clrmenu
 lda #MSG_STORY
 jsr talk
 lda #MSG_STORY+1
 jsr talk
 lda #MSG_STORY+2
 jsr talk
 jsr hush
 ; 穴まで歩いて跳びこむ
@w: jsr readpad
 inc px+1
 lda px+1
 lsr
 lsr
 lsr
 and #3
 clc
 adc #AN_W1
 sta panim
 jsr picframe
 jsr endframe
 lda px+1
 cmp #TITLE_JX
 bne @w
 lda #SFX_JUMP
 jsr sfx
 lda #0
 sta stimer
@j: ldx stimer
 lda jumpy,x
 clc
 adc py+1
 sta py+1
 lda stimer
 and #3
 beq @jx
 inc px+1
@jx: lda #AN_JUMP
 cpx #14
 bcc @j1
 lda #AN_FALL
@j1: sta panim
 jsr picframe
 lda py+1               ; 穴の縁より下は見えない
 cmp #TITLE_HOLE
 bcc @j2
 jsr oamclear
@j2: jsr endframe
 inc stimer
 lda stimer
 cmp #40
 bne @j
 lda #SFX_FALL
 jsr sfx
 lda #240
 sta py+1
 jsr fadeout
 lda #0
 sta stimer
 jsr dosave
 lda #1
 sta hassave
 jsr play_init
 jmp playloop
clrmenu:
 sta t1
 lda #$2B
 sta t0
 lda #32
 jsr vqopen
 ldy #32
 lda #0
@l: sta vq,x
 inx
 dey
 bne @l
 jsr vqclose
 jmp endframe
jumpy: .byte <-4,<-4,<-3,<-3,<-3,<-2,<-2,<-2,<-1,<-1,<-1,0,0,0,1,1,1,2,2,2,3,3,3,4,4,4,4,5,5,5,5,5,5,5,5,5,5,5,5,5

ending:
 ldx #$FF
 txs
 lda #SC::END
 sta scene
 sta st_scene
 lda #SONG_ENDING
 jsr snd_play
 jsr picture
 lda #4
 sta bgfade
 sta spfade
 jsr fadepal
 lda #TITLE_HX
 sta px+1
 lda #TITLE_HY
 sta py+1
 lda #0
 sta px+2
 sta py+2
 sta face
 lda #AN_BACK
 sta panim
 jsr scron
 jsr @fin
 lda #MSG_END
 jsr talk
 ; 夜明け：色を 4 段で変える
 lda #0
 sta foundt
@d: lda #BANK_PIC
 sta banka
 jsr setbanks
 lda foundt
 asl
 asl
 asl
 asl
 tay
 ldx #0
@p: lda PICDAWN,y
 sta pal,x
 iny
 inx
 cpx #16
 bne @p
 lda #BANK_PLAY
 sta banka
 jsr setbanks
 jsr fadepal
 ldx #70
 jsr waitframes
 inc foundt
 lda foundt
 cmp #4
 bne @d
 lda #AN_JOY
 sta panim
 lda #MSG_END+1
 jsr talk
 lda #MSG_END+2
 jsr talk
 lda #MSG_END+3         ; 宝の数で言葉が変わる
 ldx st_total
 cpx #18
 bcc @r
 lda #MSG_END+4
 cpx #36
 bcc @r
 lda #MSG_END+5
@r: jsr talk
 lda #MSG_END+6
 jsr talk
@z: jsr readpad
 jsr mailbox
 jsr picframe
 jsr endframe
 lda padp
 and #P_ST
 beq @z
 jsr fadeout
 jmp title
@fin: ldx #8
 jsr waitframes
 lda bgfade
 beq @fx
 dec bgfade
 dec spfade
 jsr fadepal
 jmp @fin
@fx: rts
