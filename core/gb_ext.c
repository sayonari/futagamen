// ゲームボーイ／カラーのコア（SameBoy．MIT）に足す，下画面用の読み書きの口．GPLv3
// コアの本体の変更は core/gb.patch．すべて「コマの切れ目」（retro_run の外）から呼ぶこと．ゲームのレジスタを動かす副作用は起こさない．
//
// 番地は 32 ビット．上の1バイトが場所の種類（スーパーファミコン core/sfc_ext.cpp と，1〜4 の意味をそろえてある）：
//   00  CPU から見た番地（ROM・VRAM・カートリッジの RAM・本体 RAM $C000〜・OAM $FE00〜・レジスタ $FF00〜・HRAM $FF80〜）．切り替えのある所は，いま見えている側
//   01  VRAM を頭から（8KB．カラーは 16KB）　02  カラーの色（背景 64 バイト＋人物 64 バイト）　03  人物の表 OAM（160 バイト）
//   04  カートリッジの RAM を頭からの通し番号で　05  本体 RAM を頭から（8KB．カラーは 32KB）
#include <Core/gb.h>
#include <Core/random.h>
#include "libretro.h"
extern GB_gameboy_t gameboy[2];

static uint8_t* area(GB_direct_access_t k, size_t* n, uint16_t* bank) { return (uint8_t*)GB_get_direct_access(&gameboy[0], k, n, bank); }
static uint8_t at(GB_direct_access_t k, uint32_t a) { size_t n; uint16_t b; uint8_t* p = area(k, &n, &b); return p && a < n ? p[a] : 0; }

// 書ける場所（本体 RAM・カートリッジの RAM・HRAM）なら，その置き場所
static uint8_t* writable(uint32_t addr)
{
    uint32_t k = addr >> 24, a = addr & 0xFFFFFF; size_t n; uint16_t b; uint8_t* p;
    if (k == 4) { p = area(GB_DIRECT_ACCESS_CART_RAM, &n, &b); return p && a < n ? p + a : NULL; }
    if (k == 5) { p = area(GB_DIRECT_ACCESS_RAM, &n, &b); return p && a < n ? p + a : NULL; }
    if (k || a > 0xFFFF) return NULL;
    if (a >= 0xFF80 && a < 0xFFFF) return area(GB_DIRECT_ACCESS_HRAM, &n, &b) + (a - 0xFF80);
    if (a >= 0xE000 && a < 0xFE00) a -= 0x2000;
    if (a >= 0xC000 && a < 0xE000) { p = area(GB_DIRECT_ACCESS_RAM, &n, &b); if (a < 0xD000) return p + (a - 0xC000); if (!GB_is_cgb(&gameboy[0]) || !b) b = 1; a = a - 0xD000 + b * 0x1000; return a < n ? p + a : NULL; }
    if (a >= 0xA000 && a < 0xC000) { p = area(GB_DIRECT_ACCESS_CART_RAM, &n, &b); a = a - 0xA000 + b * 0x2000; return p && a < n ? p + a : NULL; }
    return NULL;
}

RETRO_API void retro_ds_peek32(uint32_t addr, uint8_t* out, uint32_t len)
{
    uint32_t kind = addr >> 24, base = addr & 0xFFFFFF; size_t n; uint16_t bank;
    for (uint32_t i = 0; i < len; i++) {
        uint32_t a = base + i; uint8_t v = 0; uint8_t* p;
        switch (kind) {
            case 0:
                if (a > 0xFFFF) break;
                if (a >= 0x8000 && a < 0xA000) { area(GB_DIRECT_ACCESS_VRAM, &n, &bank); v = at(GB_DIRECT_ACCESS_VRAM, a - 0x8000 + bank * 0x2000); }
                else if (a >= 0xFE00 && a < 0xFEA0) v = at(GB_DIRECT_ACCESS_OAM, a - 0xFE00);
                else if ((p = writable(a))) v = *p;
                else if (a >= 0xFF00 && a < 0xFF80) v = at(GB_DIRECT_ACCESS_IO, a - 0xFF00);
                else if (a < 0x8000 || a == 0xFFFF) v = GB_safe_read_memory(&gameboy[0], a);
                break;
            case 1: v = at(GB_DIRECT_ACCESS_VRAM, a); break;
            case 2: v = a < 64 ? at(GB_DIRECT_ACCESS_BGP, a) : at(GB_DIRECT_ACCESS_OBP, a - 64); break;
            case 3: v = at(GB_DIRECT_ACCESS_OAM, a); break;
            case 4: v = at(GB_DIRECT_ACCESS_CART_RAM, a); break;
            case 5: v = at(GB_DIRECT_ACCESS_RAM, a); break;
        }
        out[i] = v;
    }
}

// 解析用：乱数（電源を入れた直後の RAM の中身など）を毎回同じにする
RETRO_API void retro_ds_random(bool on) { GB_random_set_enabled(on); }
RETRO_API bool retro_ds_poke32(uint32_t addr, uint8_t value) { uint8_t* p = writable(addr); if (!p) return false; *p = value; return true; }
