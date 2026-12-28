// ---- 自動地図：core/ds_ext.inc の末尾に足す ----
#include "../Core/ds_bg.h"
extern DsBg* ds_bg;
extern "C" {
	// 背景の記録を始める（buf＝DsBg 1つぶんの置き場所．null でやめる）．retro_run の外から呼ぶ
	RETRO_API void retro_ds_bg(void* buf) { ds_bg = (DsBg*)buf; }
	// 1コマ回す前に呼ぶ：前のコマの記録の印を消す
	RETRO_API void retro_ds_bg_begin() { if(ds_bg) for(int i = 0; i < 240; i++) ds_bg->line[i].flags = 0; }
	// 1コマ回した後に呼ぶ：人物の表を写す
	RETRO_API void retro_ds_bg_end()
	{
		if(!ds_bg) return;
		PPUDebugState s; _console->GetPpu()->GetState(s);
		ds_bg->big = s.ControlFlags.LargeSprites ? 1 : 0;
		memcpy(ds_bg->oam, _console->GetPpu()->GetSpriteRam(), 256);
	}
}
