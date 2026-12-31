// ブラウザ版の接ぎ目（スーパーファミコン・ゲームボーイ用．ファミコンは web_glue.cpp）．JS から見た関数の名前と使い方は web_glue.cpp とそろえてある．GPLv3
//   組み立て：core/build_web2.sh ．-DVIEW_W・-DVIEW_H＝見せる絵の大きさ（SFC 256×240，GB 160×144）
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <emscripten/emscripten.h>
#include "host.h"
struct retro_game_info { const char* path; const void* data; size_t size; const char* meta; };
struct retro_variable { const char* key; const char* value; };
struct av_info { unsigned bw, bh, mw, mh; float aspect; double fps, rate; };
extern "C" {
void retro_init(); void retro_deinit(); void retro_run(); bool retro_load_game(const retro_game_info*); void retro_unload_game(); void retro_get_system_av_info(av_info*);
void* retro_get_memory_data(unsigned); size_t retro_get_memory_size(unsigned);
void retro_set_environment(bool (*)(unsigned, void*)); void retro_set_video_refresh(void (*)(const void*, unsigned, unsigned, size_t)); void retro_set_audio_sample(void (*)(int16_t, int16_t));
void retro_set_audio_sample_batch(size_t (*)(const int16_t*, size_t)); void retro_set_input_poll(void (*)()); void retro_set_input_state(int16_t (*)(unsigned, unsigned, unsigned, unsigned));
}
#ifdef NO_THREADS      // ブラウザ用の部品に無い関数．スレッドは使わない設定（"st"）なので呼ばれない．もし呼ばれたら，その場で止めて気づけるようにする
#include <pthread.h>
#include <semaphore.h>
extern "C" { int pthread_getaffinity_np(pthread_t, size_t, struct cpu_set_t*) { abort(); } int pthread_setaffinity_np(pthread_t, size_t, const struct cpu_set_t*) { abort(); } int sem_timedwait(sem_t*, const struct timespec*) { abort(); } }
#endif
static int fmt = host::RGB1555; static uint32_t fb[256 * 240], pad[2]; static std::vector<int16_t> snd; static std::vector<uint8_t> rom, sram[2]; static bool inited = false, loaded = false, battery = false, novideo = false; static av_info av;
static const char* const SAVE[2] = {"/save/game.srm", "/save/game.rtc"};      // Android 版（frontend.cpp）と同じ名前
static bool env(unsigned c, void* d) {
	switch (c & 0xFFFF) {
	case 10: if (*(int*)d < 0 || *(int*)d > 2) return false; fmt = *(int*)d; return true;
	case 9: case 31: *(const char**)d = "/save"; return true;
	case 15: { auto* v = (retro_variable*)d; v->value = nullptr; if (!v->key) return false;      // 描く係を別のスレッドに分けない（"st"）：ブラウザでスレッドを使うには，置き場所の側に特別な設定が要るため
		static const char* const OPT[][2] = {{"supafaust_pixel_format", "xrgb8888"}, {"supafaust_renderer", "st"}, {"supafaust_audio_rate", "48000"}, {"supafaust_thread_affinity_emu", "0x0"}, {"supafaust_thread_affinity_ppu", "0x0"}, {"sameboy_mono_palette", "greyscale"}, {"sameboy_color_correction_mode", "emulate hardware"}};
		for (auto& o : OPT) if (!strcmp(v->key, o[0])) { v->value = o[1]; return true; } return false; }
	case 17: *(bool*)d = false; return true;
	case 81: *(unsigned*)d = 48000; return true;
	} return false;
}
static unsigned rawh = 0;
static void video(const void* d, unsigned w, unsigned h, size_t pitch) { if (d) rawh = h; if (d && !novideo) host::blit(d, w, h, pitch, fmt, fb, VIEW_W, VIEW_H); }
static size_t audio(const int16_t* d, size_t n) { if (snd.size() < 200000) snd.insert(snd.end(), d, d + n * 2); return n; }
static int16_t input(unsigned port, unsigned dev, unsigned, unsigned id) { if (port > 1 || dev != 1) return 0; return id == 256 ? (int16_t)pad[port] : id < 16 ? (int16_t)(pad[port] >> id & 1) : 0; }
static void sram_load() {
	for (int i = 0; i < 2; i++) { uint8_t* p = (uint8_t*)retro_get_memory_data(i); size_t n = retro_get_memory_size(i); sram[i].clear(); if (!p || !n) continue;
		if (FILE* f = battery ? fopen(SAVE[i], "rb") : nullptr) { std::vector<uint8_t> b(n); size_t r = fread(b.data(), 1, n, f); fclose(f); memcpy(p, b.data(), r); } sram[i].assign(p, p + n); }
}
static void close() { if (inited) { if (loaded) retro_unload_game(); retro_deinit(); } inited = loaded = false; }
#define K extern "C" EMSCRIPTEN_KEEPALIVE
K int w_load(const char* path, const uint8_t* d, int n, int bat) {
	close(); snd.clear(); memset(fb, 0, sizeof fb); fmt = host::RGB1555; battery = bat != 0; rom.assign(d, d + n);
	retro_set_environment(env); retro_init(); inited = true; retro_set_video_refresh(video); retro_set_audio_sample([](int16_t l, int16_t r) { int16_t s[2] = {l, r}; audio(s, 1); }); retro_set_audio_sample_batch(audio); retro_set_input_poll([] {}); retro_set_input_state(input);
	retro_game_info g{path, rom.data(), rom.size(), nullptr}; loaded = retro_load_game(&g); if (loaded) { sram_load(); retro_get_system_av_info(&av); } return loaded;
}
K void w_unload() { close(); }
K double w_fps() { return av.fps; }
K double w_rate() { return av.rate; }
K int w_width() { return VIEW_W; }
K int w_height() { return VIEW_H; }
K int w_raw_h() { return (int)rawh; }
K void w_pad(int p, uint32_t v) { pad[p & 1] = v; }
K void w_run(int n, int quiet) { for (int i = 0; i < n && loaded; i++) { novideo = quiet && i < n - 1; retro_run(); if (quiet) snd.clear(); } novideo = false; }
K uint32_t* w_frame() { return fb; }      // 横 256 の描き場．使うのは左上の w_width × w_height
K int16_t* w_audio() { return snd.data(); }
K int w_audio_len() { return (int)snd.size() / 2; }
K void w_audio_clear() { snd.clear(); }
// 電池保存：前に書いた時から変わっていれば /save に書く
K int w_save_batteries() {
	bool all = true; if (!loaded || !battery) return 1;
	for (int i = 0; i < 2; i++) { uint8_t* p = (uint8_t*)retro_get_memory_data(i); size_t n = retro_get_memory_size(i); if (!p || !n || (sram[i].size() == n && !memcmp(p, sram[i].data(), n))) continue;
		FILE* f = fopen(SAVE[i], "wb"); if (!f) { all = false; continue; } bool ok = fwrite(p, 1, n, f) == n; ok = fclose(f) == 0 && ok; if (ok) sram[i].assign(p, p + n); else all = false; }
	return all;
}
