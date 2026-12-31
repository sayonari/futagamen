// ファミコン以外のコアの絵を，いまの 256×240 の描き場（RGBA）へ置く．Android の部品を使わないので，PC だけで試験できる（tests/multi/）．GPLv3
#pragma once
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace host {
enum Format { RGB1555 = 0, XRGB8888 = 1, RGB565 = 2 };      // libretro の retro_pixel_format と同じ番号

inline uint32_t pixel(const uint8_t* row, unsigned x, int fmt) {
    if (fmt == XRGB8888) { uint32_t c; memcpy(&c, row + x * 4, 4); return 0xFF000000u | (c & 0xFF) << 16 | (c & 0xFF00) | (c >> 16 & 0xFF); }
    uint16_t v; memcpy(&v, row + x * 2, 2); uint32_t r, g, b = v & 31;
    if (fmt == RGB565) { r = v >> 11; g = v >> 5 & 63; g = g << 2 | g >> 4; } else { r = v >> 10 & 31; g = v >> 5 & 31; g = g << 3 | g >> 2; }
    r = r << 3 | r >> 2; b = b << 3 | b >> 2; return 0xFF000000u | b << 16 | g << 8 | r;
}

// 絵を pw×ph の枠の中央に置く（out は横 256 の描き場．使うのは左上の pw×ph だけ）．GB は枠を 160×144 にするので切り出しと同じになる．
// 大きい絵：横 512 は隣り合う2画素を混ぜて（半透明の表現に使うゲームがある），縦 448・478 は間を抜いて収める
inline void blit(const void* data, unsigned w, unsigned h, size_t pitch, int fmt, uint32_t* out, unsigned pw = 256, unsigned ph = 240) {
    if (!data || !w || !h) return;
    unsigned sx = (w + pw - 1) / pw, sy = (h + ph - 1) / ph, ow = w / sx, oh = h / sy, ox = (pw - ow) / 2, oy = (ph - oh) / 2;
    if (ow != pw || oh != ph) for (unsigned y = 0; y < ph; y++) for (unsigned x = 0; x < pw; x++) out[y * 256 + x] = 0xFF000000u;
    for (unsigned y = 0; y < oh; y++) {
        const uint8_t* row = (const uint8_t*)data + (size_t)y * sy * pitch; uint32_t* o = out + (oy + y) * 256 + ox;
        if (sx == 1) for (unsigned x = 0; x < ow; x++) o[x] = pixel(row, x, fmt);
        else if (sx == 2) for (unsigned x = 0; x < ow; x++) { uint32_t a = pixel(row, x * 2, fmt), b = pixel(row, x * 2 + 1, fmt); o[x] = (a & b) + ((a ^ b) >> 1 & 0x7F7F7F7Fu) | 0xFF000000u; }
        else for (unsigned x = 0; x < ow; x++) o[x] = pixel(row, x * sx, fmt);
    }
}
}  // namespace host
