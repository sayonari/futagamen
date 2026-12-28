// ブラウザ版の接ぎ目：libretro の呼び戻しを C++ の中で受け，JS からは簡単な関数だけを呼べばよいようにする．GPLv3
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <memory>
#include <emscripten/emscripten.h>
#include "automap.h"
struct retro_game_info { const char* path; const void* data; size_t size; const char* meta; };
struct av_info { unsigned bw, bh, mw, mh; float aspect; double fps, rate; };
extern "C" {
void retro_init(); void retro_deinit(); void retro_run(); void retro_reset(); bool retro_load_game(const retro_game_info*); void retro_unload_game(); void retro_get_system_av_info(av_info*);
void retro_set_environment(bool (*)(unsigned, void*)); void retro_set_video_refresh(void (*)(const void*, unsigned, unsigned, size_t)); void retro_set_audio_sample(void (*)(int16_t, int16_t));
void retro_set_audio_sample_batch(size_t (*)(const int16_t*, size_t)); void retro_set_input_poll(void (*)()); void retro_set_input_state(int16_t (*)(unsigned, unsigned, unsigned, unsigned));
void retro_ds_bg(void*); void retro_ds_bg_begin(); void retro_ds_bg_end(); void retro_ds_battery(bool);
}
static int fmt = 0; static uint32_t fb[256 * 240]; static uint32_t pad[2]; static std::vector<int16_t> snd; static bool inited = false, loaded = false; static av_info av; static std::unique_ptr<automap::Map> amap; static DsBg bg; static bool novideo = false;
static bool env(unsigned c, void* d) {
	switch (c & 0xFFFF) {
	case 10: fmt = *(int*)d; return true;
	case 9: case 31: *(const char**)d = "/save"; return true;
	case 15: ((const char**)d)[1] = nullptr; return false;
	case 17: *(bool*)d = false; return true;
	} return false;
}
static void video(const void* d, unsigned w, unsigned h, size_t pitch) {
	if (!d || novideo) return; if (w > 256) w = 256; if (h > 240) h = 240;
	for (unsigned y = 0; y < h; y++) { const uint8_t* s = (const uint8_t*)d + y * pitch; uint32_t* o = fb + y * 256;
		if (fmt == 1) for (unsigned x = 0; x < w; x++) { uint32_t p = ((const uint32_t*)s)[x]; o[x] = 0xFF000000u | (p & 0xFF00) | (p >> 16 & 0xFF) | (p & 0xFF) << 16; }
		else for (unsigned x = 0; x < w; x++) { uint32_t p = ((const uint16_t*)s)[x], r, g, b; if (fmt == 2) { r = p >> 11 << 3; g = (p >> 5 & 63) << 2; b = (p & 31) << 3; } else { r = (p >> 10 & 31) << 3; g = (p >> 5 & 31) << 3; b = (p & 31) << 3; } o[x] = 0xFF000000u | r | g << 8 | b << 16; } }
}
static size_t audio(const int16_t* d, size_t n) { if (snd.size() < 200000) snd.insert(snd.end(), d, d + n * 2); return n; }
static int16_t input(unsigned port, unsigned dev, unsigned, unsigned id) { if (port > 1 || dev != 1) return 0; return id == 256 ? (int16_t)pad[port] : (int16_t)(pad[port] >> id & 1); }
#define K extern "C" EMSCRIPTEN_KEEPALIVE
// path の場所に ROM のファイルを置いてから呼ぶ．電池保存は /save に出入りする
K int w_load(const char* path, const uint8_t* rom, int n, int battery) {
	if (inited) { retro_ds_bg(nullptr); amap.reset(); retro_unload_game(); retro_deinit(); } inited = loaded = false; snd.clear(); memset(fb, 0, sizeof fb);
	retro_set_environment(env); retro_init(); retro_set_video_refresh(video); retro_set_audio_sample([](int16_t l, int16_t r) { int16_t s[2] = {l, r}; audio(s, 1); }); retro_set_audio_sample_batch(audio); retro_set_input_poll([] {}); retro_set_input_state(input);
	inited = true; retro_ds_battery(battery != 0); retro_game_info g{path, rom, (size_t)n, nullptr}; loaded = retro_load_game(&g); if (loaded) retro_get_system_av_info(&av); return loaded;
}
K void w_unload() { if (inited) { retro_ds_bg(nullptr); amap.reset(); retro_unload_game(); retro_deinit(); } inited = loaded = false; }
K double w_fps() { return av.fps; }
K double w_rate() { return av.rate; }
K void w_pad(int p, uint32_t v) { pad[p & 1] = v; }
// n コマ進める．quiet なら絵と音を作らない（素材づくり用．最後のコマだけ絵を残す）
K void w_run(int n, int quiet) {
	for (int i = 0; i < n && loaded; i++) { novideo = quiet && i < n - 1; if (amap) retro_ds_bg_begin(); retro_run(); if (amap) { retro_ds_bg_end(); amap->frame(bg, pad[0]); } if (quiet) snd.clear(); } novideo = false;
}
K uint32_t* w_frame() { return fb; }
K int16_t* w_audio() { return snd.data(); }
K int w_audio_len() { return (int)snd.size() / 2; }
K void w_audio_clear() { snd.clear(); }
// 自動地図（lib/automap）
K void w_map_on() { if (!loaded) return; amap.reset(new automap::Map()); retro_ds_bg(&bg); }
K int w_map_load(const uint8_t* d, int n) { return amap && amap->load(d, n); }
static std::vector<uint8_t> out;
K const uint8_t* w_map_poll(int full) { out.clear(); if (amap) out = amap->poll(full != 0); return out.data(); }
K const uint8_t* w_map_save() { out.clear(); if (amap) out = amap->save(); return out.data(); }
K int w_out_len() { return (int)out.size(); }
K void w_map_do(int op, int id) { if (amap) amap->command(op, id); }
K void w_map_jumped() { if (amap) amap->jumped(); }
