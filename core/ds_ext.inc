// 2画面用の追加の口（libretro.cpp の末尾に読み込む．GPLv3）
// Core/ への変更は core/mesen.patch にまとめてある（電池保存，状態読み込みの ROM 照合，空の ROM の拒否）
// すべて「コマの切れ目」（retro_run の外）から呼ぶこと．読み書きとも，ゲームのレジスタを動かす副作用は起こさない．
extern bool ds_battery, ds_batteryError;
extern "C" {
	// 電池保存（.sav や EEPROM など，そのカートリッジの全部）をコアに書かせるかと，いますぐ書く合図
	RETRO_API void retro_ds_battery(bool on) { ds_battery = on; }
	// 書けなかったら false（空き容量が無いなど）
	RETRO_API bool retro_ds_save_batteries() { ds_batteryError = false; _console->SaveBatteries(); return !ds_batteryError; }

	// CPU から見た $0000〜$FFFF を len バイト読む（レジスタの場所は 0 など意味の無い値になる）
	RETRO_API void retro_ds_peek(uint16_t addr, uint8_t* out, uint32_t len)
	{
		MemoryManager* m = _console->GetMemoryManager();
		for(uint32_t i = 0; i < len; i++) {
			uint16_t a = (uint16_t)(addr + i);
			out[i] = a < 0x2000 ? m->GetInternalRAM()[a & 0x7FF] : (a < 0x4020 ? 0 : m->DebugRead(a, true));
		}
	}

	// $0000〜$1FFF（本体 RAM）と，カートリッジの RAM だけに書ける．ROM やレジスタへの書き込みは無視して false
	RETRO_API bool retro_ds_poke(uint16_t addr, uint8_t value)
	{
		if(addr < 0x2000) {
			_console->GetMemoryManager()->GetInternalRAM()[addr & 0x7FF] = value;
			return true;
		}
		uint8_t* p = addr >= 0x4100 ? _console->GetRamBuffer(addr) : nullptr;   // その番地そのものを指す．RAM でなければ null
		if(!p) return false;
		*p = value;
		return true;
	}

	// PPU $0000〜$3EFF（絵・画面の並び）と $3F00〜$3F1F（色）
	RETRO_API void retro_ds_vpeek(uint16_t addr, uint8_t* out, uint32_t len)
	{
		for(uint32_t i = 0; i < len; i++) {
			uint16_t a = (uint16_t)(addr + i) & 0x3FFF;
			out[i] = a >= 0x3F00 ? _console->GetPpu()->ReadPaletteRAM(a) : _console->GetMapper()->DebugReadVRAM(a, true);
		}
	}

	RETRO_API bool retro_ds_vpoke(uint16_t addr, uint8_t value)
	{
		addr &= 0x3FFF;
		if(addr >= 0x3F00) { _console->GetPpu()->WritePaletteRAM(addr, value & 0x3F); return true; }
		PpuAddressTypeInfo t; _console->GetMapper()->GetPpuAbsoluteAddressAndType(addr, &t);      // いまその番地に見えているのが ROM なら書かない
		if(t.Type != PpuAddressType::ChrRam && t.Type != PpuAddressType::NametableRam) return false;
		_console->GetMapper()->DebugWriteVRAM(addr, value, true);
		return true;
	}
}
// ---- 自動地図（lib/automap） ----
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
