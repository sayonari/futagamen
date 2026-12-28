; ホリダシ -地底の灯- 第2版   Copyright (C) 2026  GPL-3.0-or-later
.setcpu "6502"
.macpack longbranch
.include "defs.inc"
.segment "HEADER"
 .byte "NES",$1A, 16,16, $4A,$00, 0,0,0,0,0,0,0,0   ; MMC3・電池・4画面
.include "state.s"
.include "engine.s"
.include "play.s"
.include "play2.s"
.include "ui.s"
.include "scen.s"
.include "sound.s"
.segment "CODE"
.include "sounddata.inc"
itempal: .incbin "itempal.bin"
.segment "DATA"
.incbin "data.bin"
.segment "VECTORS"
.word nmi,reset,irq
.segment "CHR"
.incbin "chr.bin"
