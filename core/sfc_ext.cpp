// スーパーファミコンのコア（Supafaust．GPLv2 以降）に足す，下画面用の読み書きの口．GPLv3
// コアの本体の変更は core/sfc.patch．すべて「コマの切れ目」（retro_run の外）から呼ぶこと．ゲームのレジスタを動かす副作用は起こさない．
//
// 番地は 32 ビット．上の1バイトが場所の種類：
//   00  CPU から見た番地（$7E0000〜 本体 RAM，カートリッジの RAM・ROM，SA-1 の I-RAM $3000〜$37FF）．レジスタの場所は 0
//   01  VRAM（64KB．下位バイトが先）      02  色 CGRAM（512 バイト）      03  人物の表 OAM（512＋32 バイト）
//   04  カートリッジの RAM を頭からの通し番号で（電池 RAM，SA-1 の BW-RAM，Super FX の RAM）
//   05  SA-1 の I-RAM（2KB）      06  画面の設定（$2100〜$213F に最後に書かれた値．+$40〜 は背景 1〜4 の横・縦の位置，2 バイトずつ）
//   07  音の RAM（64KB．読むだけ）
#include "mednafen/snes_faust/snes.h"
#include "mednafen/snes_faust/ppu.h"
#include "mednafen/snes_faust/apu.h"
#include "mednafen/snes_faust/cart.h"
#include "mednafen/snes_faust/cart-private.h"
#include "mednafen/snes_faust/cart/sa1.h"
#include "libretro.h"

using namespace MDFN_IEN_SNES_FAUST;

static bool sys_area(uint32 a) { return !(a & 0x400000); }      // 銀行 $00〜$3F と $80〜$BF

static uint8 cpu_peek(uint32 a)
{
	const uint8 bank = a >> 16; const uint16 o = a;
	if((bank & 0xFE) == 0x7E) return PeekWRAM(a & 0x1FFFF);
	if(sys_area(a) && o < 0x2000) return PeekWRAM(o);
	if(sys_area(a) && o < 0x6000) { const uint8* ir = CART_SA1_DSIRAM(); return ir && o >= 0x3000 && o < 0x3800 ? ir[o - 0x3000] : 0; }
	if(CART_SA1_DSIRAM() && bank >= 0x40 && bank <= 0x4F) return Cart.RAM_Size ? Cart.RAM[a & Cart.RAM_Mask] : 0;
	const uint32 ts = CPUM.timestamp; const uint8 mdr = CPUM.mdr; const uint8 v = CPUM.ReadFuncs[CPUM.RWIndex[a]](a); CPUM.timestamp = ts; CPUM.mdr = mdr;      // ROM と電池 RAM．時計だけ元に戻す
	return v;
}

// カートリッジの RAM が見えている番地なら，通し番号．でなければ -1
static int64 cart_ram_at(uint32 a)
{
	const uint8 bank = a >> 16; const uint16 o = a; if(!Cart.RAM_Size) return -1;
	if(CART_SA1_DSIRAM()) return bank >= 0x40 && bank <= 0x4F ? (int64)(a & Cart.RAM_Mask) : -1;
	if(Cart.ROMLayout == ROM_LAYOUT_HIROM || Cart.ROMLayout == ROM_LAYOUT_EXHIROM) return (bank & 0x7F) >= 0x20 && (bank & 0x7F) <= 0x3F && o >= 0x6000 && o < 0x8000 ? (int64)(((a & 0x1FFF) | ((a >> 3) & 0x3E000)) & Cart.RAM_Mask) : -1;
	return ((bank >= 0x70 && bank <= 0x7D) || bank >= 0xF0) && o < 0x8000 ? (int64)(((a & 0x7FFF) | ((a >> 1) & ~0x7FFF)) & Cart.RAM_Mask) : -1;
}

extern "C" {
RETRO_API void retro_ds_peek32(uint32_t addr, uint8_t* out, uint32_t len)
{
	const uint8 kind = addr >> 24; const uint32 base = addr & 0xFFFFFF; uint8* ir = CART_SA1_DSIRAM();
	for(uint32_t i = 0; i < len; i++)
	{
		const uint32 a = base + i; uint8 v = 0;
		switch(kind)
		{
			case 0: v = cpu_peek(a & 0xFFFFFF); break;
			case 1: v = PPU_PeekVRAM((a & 0xFFFF) >> 1) >> ((a & 1) << 3); break;
			case 2: v = PPU_PeekCGRAM((a & 0x1FF) >> 1) >> ((a & 1) << 3); break;
			case 3: v = a < 0x200 ? PPU_PeekOAM(a) : a < 0x220 ? PPU_PeekOAMHI(a - 0x200) : 0; break;
			case 4: v = a < Cart.RAM_Size ? Cart.RAM[a] : 0; break;
			case 5: v = ir && a < 0x800 ? ir[a] : 0; break;
			case 6: v = a < 0x100 ? PPU_DSReg(a) : 0; break;
			case 7: v = a < 0x10000 ? APU_PeekRAM(a) : 0; break;
		}
		out[i] = v;
	}
}

// 本体 RAM，カートリッジの RAM，SA-1 の I-RAM にだけ書ける．ほかは無視して false
RETRO_API bool retro_ds_poke32(uint32_t addr, uint8_t value)
{
	const uint8 kind = addr >> 24; const uint32 a = addr & 0xFFFFFF; uint8* ir = CART_SA1_DSIRAM();
	if(kind == 0)
	{
		const uint16 o = a;
		if((a >> 17) == 0x3F) { PokeWRAM(a & 0x1FFFF, value); return true; }
		if(sys_area(a) && o < 0x2000) { PokeWRAM(o, value); return true; }
		if(ir && sys_area(a) && o >= 0x3000 && o < 0x3800) { ir[o - 0x3000] = value; return true; }
		const int64 n = cart_ram_at(a); if(n < 0) return false; Cart.RAM[n] = value; return true;
	}
	if(kind == 4 && a < Cart.RAM_Size) { Cart.RAM[a] = value; return true; }
	if(kind == 5 && ir && a < 0x800) { ir[a] = value; return true; }
	return false;
}
}
