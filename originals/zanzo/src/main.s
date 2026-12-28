; ZANZO DRIVE -- 全体をまとめる (ca65)
.include "ram.s"
.include "kernel.s"
.include "game.s"
.include "objs.s"
.include "enemies.s"
.include "boss.s"
.include "flow.s"
.include "state.s"
.include "sound.s"
.include "music.s"

.segment "CODE2"
.include "../build/tables.inc"
.include "../build/sprites.inc"
.include "../build/scenes.inc"
.include "../build/scripts.inc"

.include "../build/dpcm.inc"
.include "../build/music_tab2.inc"

.segment "VECTORS"
        .word nmi, reset, irq
