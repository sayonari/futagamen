// フタガメン：libretro コア（Mesen）を回す部分．GPLv3
//   エミュレータは専用のスレッドで動く．g_core を取っている間だけコアに触ってよい．
//   下画面からの書き込みは g_writes にためて，コマの切れ目でまとめて入れる（途中の状態をゲームに見せない）．
#include <aaudio/AAudio.h>
#include <android/log.h>
#include <EGL/egl.h>
#include <GLES3/gl3.h>
#include <android/native_window_jni.h>
#include <dlfcn.h>
#include <jni.h>
#include <pthread.h>
#include <sys/resource.h>

#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>

#include "automap.h"

#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, "futagamen", __VA_ARGS__)

struct retro_game_info { const char* path; const void* data; size_t size; const char* meta; };
struct retro_variable { const char* key; const char* value; };
struct retro_geometry { unsigned bw, bh, mw, mh; float aspect; };
struct retro_timing { double fps, rate; };
struct retro_av_info { retro_geometry g; retro_timing t; };

namespace core {
void* so;
#define FN(ret, name, ...) ret (*name)(__VA_ARGS__)
FN(void, init, ); FN(void, deinit, ); FN(void, run, ); FN(void, reset, );
FN(bool, load_game, const retro_game_info*); FN(void, unload_game, );
FN(void, get_system_av_info, retro_av_info*);
FN(size_t, serialize_size, ); FN(bool, serialize, void*, size_t); FN(bool, unserialize, const void*, size_t);
FN(void*, get_memory_data, unsigned); FN(size_t, get_memory_size, unsigned);
FN(void, ds_peek, uint16_t, uint8_t*, uint32_t); FN(bool, ds_poke, uint16_t, uint8_t);
FN(void, ds_battery, bool); FN(bool, ds_save_batteries, );
FN(void, ds_bg, void*); FN(void, ds_bg_begin, ); FN(void, ds_bg_end, );
FN(void, ds_vpeek, uint16_t, uint8_t*, uint32_t); FN(bool, ds_vpoke, uint16_t, uint8_t);
template <class T> bool sym(T& f, const char* n) { f = (T)dlsym(so, n); if (!f) LOGI("no symbol %s", n); return f; }
bool load() {
    static bool good = false; if (so) return good;
    so = dlopen("libmesen.so", RTLD_NOW);
    if (!so) { LOGI("dlopen: %s", dlerror()); return false; }
#define S(x) sym(x, "retro_" #x)
    return good = S(init) & S(deinit) & S(run) & S(reset) & S(load_game) & S(unload_game) & S(get_system_av_info) & S(serialize_size) & S(serialize) &
           S(unserialize) & S(get_memory_data) & S(get_memory_size) & S(ds_peek) & S(ds_poke) & S(ds_vpeek) & S(ds_vpoke) & S(ds_bg) & S(ds_bg_begin) & S(ds_bg_end) & S(ds_battery) & S(ds_save_batteries);
}
}  // namespace core

static std::mutex g_core;                 // コアを触るとき
static std::mutex g_q;                    // 書き込みの待ち行列
struct Write { bool vram; uint16_t addr; uint8_t val; };
static std::vector<Write> g_writes;
static int g_session = 0;                 // いまのゲームの通し番号（g_q で守る）．前のゲームの下画面から遅れて届いた書き込みを捨てるため
static std::atomic<uint32_t> g_pad[2];
static std::atomic<int> g_autoMask{0}, g_autoFrames{0};      // 下画面からの「ボタンを押す」
static std::atomic<bool> g_loaded{false}, g_paused{true}, g_quit{false}, g_fast{false}, g_mute{false};
static std::atomic<uint32_t> g_frames{0};
static std::atomic<int> g_busyUs{0};      // 1コマの計算にかかる時間（平均，マイクロ秒）
static std::string g_dir;
// 自動地図（lib/automap）．g_core を取っている間だけ触る．使わないゲームでは g_map は空のまま
static std::unique_ptr<automap::Map> g_map; static DsBg g_bg; static std::string g_mapFile; static uint32_t g_mapSaved = 0; static std::atomic<int> g_mapUs{0};
static bool g_inited = false;

// ---- 絵 ----
//   描く係（draw_loop）だけが EGL に触る．エミュは最新の絵を置くだけで，画面の合成を待たない．
//   ANativeWindow_lock で CPU から描く方法は，1枚ごとに同期用のファイルが1つ漏れる環境があり（約9分で止まる），使わない
static uint32_t g_fb[256 * 240];          // コアが描いた絵（RGBA）
static uint32_t g_show[256 * 240];        // 画面に出す絵（ここから下の6つは g_showM で守る）
static std::mutex g_showM; static std::condition_variable g_showCv, g_winCv;
static bool g_showNew = false;
static int g_winWant = 0, g_winDone = 0;        // 描く先の世代．Done が Want に追いついたら，前の描く先にはもう触らない
static ANativeWindow* g_winNext = nullptr;      // 次に描く先
static std::atomic<int> g_look{0};              // 0＝そのまま 1＝ブラウン管ふう 2＝やわらかく
static std::atomic<uint32_t> g_drawn{0};
static std::thread g_drawThread;

static const char* VS = "#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}";
static const char* FS = R"(#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform int look;
const vec2 S=vec2(256.,240.);
// 画素の境目だけを1画素ぶんなじませる（整数倍ならくっきり，そうでない倍率でもドットの幅がそろって見える）
vec3 sharp(vec2 p){vec2 w=fwidth(p),f=floor(p-.5)+.5,d=p-f;d=clamp((d-.5)/max(w,vec2(1e-4))+.5,0.,1.);return texture(t,(f+d)/S).rgb;}
void main(){
  vec2 p=uv*S; vec3 c;
  if(look==2){c=texture(t,uv).rgb;}
  else if(look==1){
    vec2 e=uv*2.-1.; e*=1.+vec2(e.y*e.y,e.x*e.x)*vec2(.012,.018); vec2 u=e*.5+.5;                // ほんの少しの丸み
    if(u.x<0.||u.x>1.||u.y<0.||u.y>1.){o=vec4(0,0,0,1);return;}
    p=u*S; c=sharp(p); vec3 g=vec3(0); for(int i=-2;i<=2;i++)g+=texture(t,(p+vec2(float(i)*.9,0.))/S).rgb*(i==0?.3:abs(i)==1?.22:.13); c=mix(c,g,.45);
    float l=dot(c,vec3(.3,.6,.1)),d=abs(fract(p.y)-.5)*2.; c*=mix(1.,1.-.62*d*d,1.-.45*l);          // 走査線．明るい所ほど太る
    float m=mod(gl_FragCoord.x,3.); c*=vec3(m<1.?1.:.86,m>=1.&&m<2.?1.:.86,m>=2.?1.:.86); c*=1.32;     // 光の三原色の縞
    vec2 q=u*(1.-u); c*=pow(16.*q.x*q.y*4.,.10);
  } else c=sharp(p);
  o=vec4(c,1);
})";
static GLuint shader(GLenum k, const char* src) { GLuint h = glCreateShader(k); glShaderSource(h, 1, &src, nullptr); glCompileShader(h); GLint ok; glGetShaderiv(h, GL_COMPILE_STATUS, &ok); if (!ok) { char m[512]; glGetShaderInfoLog(h, 512, nullptr, m); LOGI("shader: %s", m); } return h; }

static void draw_loop() {
    setpriority(PRIO_PROCESS, 0, -8);
    EGLDisplay d = eglGetDisplay(EGL_DEFAULT_DISPLAY); eglInitialize(d, nullptr, nullptr);
    const EGLint ca[] = {EGL_RENDERABLE_TYPE, 0x40 /* ES3 */, EGL_SURFACE_TYPE, EGL_WINDOW_BIT, EGL_RED_SIZE, 8, EGL_GREEN_SIZE, 8, EGL_BLUE_SIZE, 8, EGL_NONE}, xa[] = {EGL_CONTEXT_CLIENT_VERSION, 3, EGL_NONE};
    EGLConfig c; EGLint n = 0; eglChooseConfig(d, ca, &c, 1, &n);
    EGLContext x = eglCreateContext(d, c, EGL_NO_CONTEXT, xa); EGLSurface s = EGL_NO_SURFACE; ANativeWindow* w = nullptr;
    GLuint prog = 0, tex = 0, vao = 0; static uint32_t pic[256 * 240];
    while (true) {
        bool redraw = false, change = false; ANativeWindow* nw = nullptr; int gen = 0;
        {
            std::unique_lock<std::mutex> l(g_showM);
            g_showCv.wait_for(l, std::chrono::seconds(2), [] { return g_showNew || g_winWant != g_winDone || g_quit; });
            if (g_quit) break;
            if (g_winWant != g_winDone) { change = true; nw = g_winNext; g_winNext = nullptr; gen = g_winWant; }
            if (g_showNew || change) { memcpy(pic, g_show, sizeof pic); g_showNew = false; redraw = true; }
        }
        if (change) {                                         // 描く先が替わった：前のものを確実に手放してから知らせる（鍵は持たずに行う）
            eglMakeCurrent(d, EGL_NO_SURFACE, EGL_NO_SURFACE, EGL_NO_CONTEXT); if (s != EGL_NO_SURFACE) eglDestroySurface(d, s); s = EGL_NO_SURFACE;
            if (w) ANativeWindow_release(w);
            { std::lock_guard<std::mutex> l(g_showM); g_winDone = gen; } g_winCv.notify_all();
            w = nw; if (w) { s = eglCreateWindowSurface(d, c, w, nullptr); if (s == EGL_NO_SURFACE || !eglMakeCurrent(d, s, s, x)) { LOGI("egl error %x", eglGetError()); if (s != EGL_NO_SURFACE) eglDestroySurface(d, s); s = EGL_NO_SURFACE; } else eglSwapInterval(d, 1); }
        }
        if (!redraw || s == EGL_NO_SURFACE) continue;
        if (!prog) {
            prog = glCreateProgram(); glAttachShader(prog, shader(GL_VERTEX_SHADER, VS)); glAttachShader(prog, shader(GL_FRAGMENT_SHADER, FS)); glLinkProgram(prog);
            glGenVertexArrays(1, &vao); glGenTextures(1, &tex); glBindTexture(GL_TEXTURE_2D, tex); glTexStorage2D(GL_TEXTURE_2D, 1, GL_RGBA8, 256, 240);
            for (GLenum k : {GL_TEXTURE_MIN_FILTER, GL_TEXTURE_MAG_FILTER}) glTexParameteri(GL_TEXTURE_2D, k, GL_LINEAR);
            for (GLenum k : {GL_TEXTURE_WRAP_S, GL_TEXTURE_WRAP_T}) glTexParameteri(GL_TEXTURE_2D, k, GL_CLAMP_TO_EDGE);
        }
        EGLint vw = 0, vh = 0; eglQuerySurface(d, s, EGL_WIDTH, &vw); eglQuerySurface(d, s, EGL_HEIGHT, &vh); glViewport(0, 0, vw, vh);
        glBindTexture(GL_TEXTURE_2D, tex); glTexSubImage2D(GL_TEXTURE_2D, 0, 0, 0, 256, 240, GL_RGBA, GL_UNSIGNED_BYTE, pic);
        glUseProgram(prog); glUniform1i(glGetUniformLocation(prog, "look"), g_look); glBindVertexArray(vao); glDrawArrays(GL_TRIANGLE_STRIP, 0, 4);
        if (!eglSwapBuffers(d, s)) LOGI("swap error %x", eglGetError());
        g_drawn++;
    }
}
static void show_frame() { { std::lock_guard<std::mutex> l(g_showM); memcpy(g_show, g_fb, sizeof g_show); g_showNew = true; } g_showCv.notify_one(); }

static void on_video(const void* data, unsigned w, unsigned h, size_t pitch) {
    if (!data) return;
    for (unsigned y = 0; y < h && y < 240; y++) {
        const uint32_t* s = (const uint32_t*)((const uint8_t*)data + y * pitch); uint32_t* d = g_fb + y * 256;
        for (unsigned x = 0; x < w && x < 256; x++) { uint32_t c = s[x]; d[x] = 0xFF000000u | (c & 0xFF) << 16 | (c & 0xFF00) | (c >> 16 & 0xFF); }
    }
}

// ---- 音：コアが作った音をリングにため，AAudio が取り出す．リングの残り具合で進む速さを決める（音に合わせて走る） ----
static const int RING = 1 << 14;
static int16_t g_ring[RING * 2];
static std::atomic<uint32_t> g_rd{0}, g_wr{0};
static AAudioStream* g_audio = nullptr;          // 開け閉めは g_audioM を取ってから
static std::mutex g_audioM;
static std::atomic<bool> g_audioOn{false};
static double g_rate = 48000, g_fps = 60.0988;
static std::atomic<int> g_underrun{0};
static std::atomic<int> g_vol{256};
static int16_t g_lastL = 0, g_lastR = 0;

static size_t on_audio_batch(const int16_t* d, size_t n) {
    if (g_fast || g_mute || !g_audioOn) return n;
    uint32_t w = g_wr.load(std::memory_order_relaxed), r = g_rd.load(std::memory_order_acquire), cap = (uint32_t)(g_rate * 0.12); int vol = g_vol;   // 詰まったら捨てる（遅れをためない）
    for (size_t i = 0; i < n && w - r < cap; i++, w++) { g_ring[(w & (RING - 1)) * 2] = (int16_t)(d[i * 2] * vol >> 8); g_ring[(w & (RING - 1)) * 2 + 1] = (int16_t)(d[i * 2 + 1] * vol >> 8); }
    g_wr.store(w, std::memory_order_release);
    return n;
}
static void on_audio(int16_t l, int16_t r) { int16_t d[2] = {l, r}; on_audio_batch(d, 1); }

static aaudio_data_callback_result_t audio_cb(AAudioStream*, void*, void* out, int32_t n) {
    int16_t* o = (int16_t*)out;
    uint32_t r = g_rd.load(std::memory_order_relaxed), w = g_wr.load(std::memory_order_acquire);
    int i = 0;
    for (; i < n && r != w; i++, r++) { g_lastL = o[i * 2] = g_ring[(r & (RING - 1)) * 2]; g_lastR = o[i * 2 + 1] = g_ring[(r & (RING - 1)) * 2 + 1]; }
    if (i < n && !g_paused) g_underrun++;
    for (; i < n; i++) { g_lastL = g_lastL * 63 / 64; g_lastR = g_lastR * 63 / 64; o[i * 2] = g_lastL; o[i * 2 + 1] = g_lastR; }   // 足りないときはプツッと鳴らないよう静かに 0 へ
    g_rd.store(r, std::memory_order_release);
    return AAUDIO_CALLBACK_RESULT_CONTINUE;
}
static std::atomic<bool> g_audioLost{false};
static void audio_err(AAudioStream*, void*, aaudio_result_t) { g_audioLost = true; }
static void audio_close_locked() { g_audioOn = false; if (g_audio) { AAudioStream_requestStop(g_audio); AAudioStream_close(g_audio); g_audio = nullptr; } }
static void audio_close() { std::lock_guard<std::mutex> l(g_audioM); audio_close_locked(); }
static void audio_open() {
    std::lock_guard<std::mutex> l(g_audioM); audio_close_locked(); g_audioLost = false; g_rd = 0; g_wr = 0;
    AAudioStreamBuilder* b;
    if (AAudio_createStreamBuilder(&b) != AAUDIO_OK) return;
    AAudioStreamBuilder_setFormat(b, AAUDIO_FORMAT_PCM_I16);
    AAudioStreamBuilder_setChannelCount(b, 2);
    AAudioStreamBuilder_setSampleRate(b, (int32_t)g_rate);
    AAudioStreamBuilder_setUsage(b, AAUDIO_USAGE_GAME);
    AAudioStreamBuilder_setPerformanceMode(b, AAUDIO_PERFORMANCE_MODE_LOW_LATENCY);
    AAudioStreamBuilder_setDataCallback(b, audio_cb, nullptr);
    AAudioStreamBuilder_setErrorCallback(b, audio_err, nullptr);
    if (AAudioStreamBuilder_openStream(b, &g_audio) != AAUDIO_OK) g_audio = nullptr;
    AAudioStreamBuilder_delete(b);
    if (g_audio && AAudioStream_requestStart(g_audio) != AAUDIO_OK) { AAudioStream_close(g_audio); g_audio = nullptr; }
    g_audioOn = g_audio != nullptr;
    LOGI("audio %s rate=%d burst=%d", g_audio ? "ok" : "none", (int)g_rate, g_audio ? AAudioStream_getFramesPerBurst(g_audio) : 0);
}

// ---- コアからの問い合わせ ----
static bool on_env(unsigned cmd, void* data) {
    switch (cmd & 0xFFFF) {
        case 10: return *(int*)data == 1;                                       // XRGB8888 だけ
        case 9: case 31: *(const char**)data = g_dir.c_str(); return true;      // 設定・保存の置き場所
        case 15: ((retro_variable*)data)->value = nullptr; return false;
        case 17: *(bool*)data = false; return true;
    }
    return false;
}
static void on_poll() {}
static int16_t on_input(unsigned port, unsigned dev, unsigned, unsigned id) {
    if (port > 1 || dev != 1) return 0;
    uint32_t p = g_pad[port];
    if (port == 0 && g_autoFrames > 0) p |= g_autoMask;
    if (id == 256) return (int16_t)p;
    return id < 16 ? p >> id & 1 : 0;
}

// ---- 走らせるスレッド ----
static std::mutex g_wakeM; static std::condition_variable g_wake;
static std::thread g_thread;
static void loop() {
    setpriority(PRIO_PROCESS, 0, -10);
    using clk = std::chrono::steady_clock;
    auto next = clk::now(); double rate = 48000, fps = 60.1;
    while (!g_quit) {
        if (g_paused || !g_loaded) {                                             // 止まっている間は寝て待つ（電池を使わない）
            std::unique_lock<std::mutex> l(g_wakeM); g_wake.wait_for(l, std::chrono::seconds(2), [] { return g_quit || (!g_paused && g_loaded); }); next = clk::now(); continue;
        }
        {
            std::lock_guard<std::mutex> l(g_core);
            if (!g_loaded || g_paused) continue;
            if (g_audioLost) audio_open();                                       // イヤホンの抜き差しなど
            std::vector<Write> w;
            { std::lock_guard<std::mutex> q(g_q); w.swap(g_writes); }
            for (auto& x : w) x.vram ? core::ds_vpoke(x.addr, x.val) : core::ds_poke(x.addr, x.val);
            uint32_t pad = g_pad[0] | (g_autoFrames > 0 ? (uint32_t)g_autoMask : 0);
            if (g_map) core::ds_bg_begin();
            auto t0 = clk::now(); core::run();
            if (g_map) { core::ds_bg_end(); auto t1 = clk::now(); g_map->frame(g_bg, pad); g_mapUs = (g_mapUs * 31 + (int)std::chrono::duration_cast<std::chrono::microseconds>(clk::now() - t1).count()) / 32; }
            g_busyUs = (g_busyUs * 31 + (int)std::chrono::duration_cast<std::chrono::microseconds>(clk::now() - t0).count()) / 32;
            if (g_autoFrames > 0) g_autoFrames--;
            rate = g_rate; fps = g_fps; g_frames++;
            if (!g_fast || g_frames % 4 == 0) show_frame();
        }
        if (g_fast) { next = clk::now(); continue; }
        // 時計を基準に走り，音のたまり具合が目標（約 50ms）からずれたぶんだけ，ごくわずか（最大 0.6%）速さを変える．音の装置が詰まってもゲームは遅れない
        double adj = 0;
        if (g_audioOn && !g_mute) { double target = rate * 0.05, fill = g_wr.load() - g_rd.load(); adj = (fill - target) / target; adj = (adj > 1 ? 1 : adj < -1 ? -1 : adj) * 0.006; }
        next += std::chrono::nanoseconds((int64_t)(1e9 / fps * (1 + adj)));
        auto now = clk::now();
        if (next < now - std::chrono::milliseconds(100)) next = now;              // 大きく遅れたら追いかけない
        std::this_thread::sleep_until(next);
    }
}

static std::vector<uint8_t> bytes(JNIEnv* e, jbyteArray a) {
    std::vector<uint8_t> v(a ? e->GetArrayLength(a) : 0);
    if (!v.empty()) e->GetByteArrayRegion(a, 0, (jsize)v.size(), (jbyte*)v.data());
    return v;
}
static jbyteArray jbytes(JNIEnv* e, const void* p, size_t n) { jbyteArray a = e->NewByteArray((jsize)n); e->SetByteArrayRegion(a, 0, (jsize)n, (const jbyte*)p); return a; }

#define J(ret, name) extern "C" JNIEXPORT ret JNICALL Java_io_github_sayonari_futagamen_Core_##name

static std::string str(JNIEnv* e, jstring s) { const char* d = e->GetStringUTFChars(s, nullptr); std::string r = d; e->ReleaseStringUTFChars(s, d); return r; }
J(jboolean, load)(JNIEnv* e, jclass, jint session, jstring romPath, jstring dir) {      // コアは ROM をファイルから読む
    std::string nd = str(e, dir), path = str(e, romPath);
    std::lock_guard<std::mutex> l(g_core);
    if (!core::load()) return false;
    g_map.reset(); g_loaded = false; g_dir = nd;
    if (g_inited) { core::unload_game(); core::deinit(); }
    void (*se)(bool (*)(unsigned, void*)); void (*sv)(void (*)(const void*, unsigned, unsigned, size_t)); void (*sa)(void (*)(int16_t, int16_t));
    void (*sb)(size_t (*)(const int16_t*, size_t)); void (*sp)(void (*)()); void (*si)(int16_t (*)(unsigned, unsigned, unsigned, unsigned));
    if (!(core::sym(se, "retro_set_environment") & core::sym(sv, "retro_set_video_refresh") & core::sym(sa, "retro_set_audio_sample") &
          core::sym(sb, "retro_set_audio_sample_batch") & core::sym(sp, "retro_set_input_poll") & core::sym(si, "retro_set_input_state"))) return false;
    se(on_env); core::ds_battery(true); core::init(); g_inited = true;                                   // Mesen は init の後でないと映像の受け口を覚えない
    sv(on_video); sa(on_audio); sb(on_audio_batch); sp(on_poll); si(on_input);
    retro_game_info gi{path.c_str(), nullptr, 0, nullptr};
    if (!core::load_game(&gi)) { LOGI("load_game failed: %s", path.c_str()); return false; }
    retro_av_info av{}; core::get_system_av_info(&av);
    if (av.t.rate > 8000) g_rate = av.t.rate;
    if (av.t.fps > 40) g_fps = av.t.fps;
    { std::lock_guard<std::mutex> q(g_q); g_writes.clear(); g_session = session; }
    g_frames = 0; g_autoFrames = 0; g_fast = false; g_loaded = true;
    LOGI("loaded %s fps=%.3f rate=%.0f ", path.c_str(), g_fps, g_rate);
    if (!g_thread.joinable()) { g_quit = false; g_thread = std::thread(loop); }
    return true;
}
J(void, setPaused)(JNIEnv*, jclass, jboolean p) {
    if (p == g_paused) return;
    if (p) { g_paused = true; std::lock_guard<std::mutex> l(g_core); audio_close(); }   // コマの途中でないことを確かめてから音を止める
    else { std::lock_guard<std::mutex> l(g_core); audio_open(); { std::lock_guard<std::mutex> w(g_wakeM); g_paused = false; } g_wake.notify_one(); }
}
// 描く先を渡す（null＝もう描かない）．前の描く先を手放し終わるまで待ってから戻る
J(void, setSurface)(JNIEnv* e, jclass, jobject sf, jint look) {
    g_look = look; std::unique_lock<std::mutex> l(g_showM);
    if (g_winNext) ANativeWindow_release(g_winNext);
    g_winNext = sf ? ANativeWindow_fromSurface(e, sf) : nullptr; int want = ++g_winWant;
    if (!g_drawThread.joinable()) g_drawThread = std::thread(draw_loop);
    g_showCv.notify_one(); 
    while (!g_winCv.wait_for(l, std::chrono::seconds(2), [want] { return g_winDone >= want; })) LOGI("waiting for the old surface");      // 手放す前に戻ると，消えた画面に描いて落ちる
}
J(void, setLook)(JNIEnv*, jclass, jint k) { g_look = k; { std::lock_guard<std::mutex> l(g_showM); g_showNew = true; } g_showCv.notify_one(); }
J(void, setPad)(JNIEnv*, jclass, jint port, jint mask) { if (port >= 0 && port < 2) g_pad[port] = (uint32_t)mask; }
J(void, press)(JNIEnv*, jclass, jint session, jint mask, jint frames) { std::lock_guard<std::mutex> q(g_q); if (session != g_session) return; g_autoMask = mask; g_autoFrames = frames; }
J(void, setFast)(JNIEnv*, jclass, jboolean f) { g_fast = f; }
J(void, setVolume)(JNIEnv*, jclass, jint v) { g_mute = v <= 0; g_vol = v * v * 256 / 10000; }
J(void, reset)(JNIEnv*, jclass) { std::lock_guard<std::mutex> l(g_core); if (g_loaded) core::reset(); if (g_map) g_map->jumped(); }
// 自動地図を始める（いまのゲームの間だけ）．前の地図があれば読む．呼び直しても，続いている地図はそのまま
J(void, automapOn)(JNIEnv* e, jclass, jstring file) {
    std::string path = str(e, file); std::lock_guard<std::mutex> l(g_core); if (!g_loaded || (g_map && g_mapFile == path)) return;
    g_map.reset(new automap::Map()); g_mapFile = path; g_mapSaved = 0;
    if (FILE* f = fopen(path.c_str(), "rb")) { std::vector<uint8_t> b; uint8_t t[4096]; size_t n; while ((n = fread(t, 1, sizeof t, f)) > 0) b.insert(b.end(), t, t + n); fclose(f); if (!g_map->load(b.data(), b.size())) { LOGI("automap: cannot read %s", path.c_str()); rename(path.c_str(), (path + ".bad").c_str()); } }
    core::ds_bg(&g_bg);
}
J(jbyteArray, automap)(JNIEnv* e, jclass, jboolean full) { std::vector<uint8_t> v; { std::lock_guard<std::mutex> l(g_core); if (!g_map) return nullptr; v = g_map->poll(full); } return jbytes(e, v.data(), v.size()); }
J(void, automapDo)(JNIEnv*, jclass, jint op, jint id) { std::lock_guard<std::mutex> l(g_core); if (g_map) g_map->command(op, id); }
J(jint, automapUs)(JNIEnv*, jclass) { return g_mapUs.load(); }
// 書くのは裏の係から．途中で切れても壊れないよう，別名で書いてから置き換える．書けなければ false
J(jboolean, automapSave)(JNIEnv*, jclass) {
    std::vector<uint8_t> v; std::string path; uint32_t n; { std::lock_guard<std::mutex> l(g_core); if (!g_map || g_map->st.builds == g_mapSaved || (!g_paused && g_map->memory() > (6u << 20))) return true;      // とても大きな地図は，コマ落ちしないよう中断・終了のときだけ書く
      n = g_map->st.builds; v = g_map->save(); path = g_mapFile; }
    std::string tmp = path + ".tmp"; FILE* f = fopen(tmp.c_str(), "wb"); if (!f) return false; bool ok = fwrite(v.data(), 1, v.size(), f) == v.size() && fflush(f) == 0 && fsync(fileno(f)) == 0; ok = fclose(f) == 0 && ok; ok = ok && rename(tmp.c_str(), path.c_str()) == 0;
    if (!ok) { remove(tmp.c_str()); return false; } std::lock_guard<std::mutex> l(g_core); g_mapSaved = n; return true;
}
J(void, unload)(JNIEnv*, jclass) {
    g_paused = true; std::lock_guard<std::mutex> l(g_core); audio_close(); g_loaded = false; g_autoFrames = 0; g_fast = false;
    { std::lock_guard<std::mutex> q(g_q); g_writes.clear(); g_session = 0; }
    if (g_inited) core::ds_bg(nullptr); g_map.reset(); if (g_inited) { core::unload_game(); core::deinit(); g_inited = false; }
    memset(g_fb, 0, sizeof g_fb);
}
J(jint, frames)(JNIEnv*, jclass) { return (jint)g_frames.load(); }
J(jint, underruns)(JNIEnv*, jclass) { return g_underrun.load(); }
J(jint, busyUs)(JNIEnv*, jclass) { return g_busyUs.load(); }
J(jint, drawn)(JNIEnv*, jclass) { return (jint)g_drawn.load(); }
// [番地, 長さ, 番地, 長さ, …] をまとめて同じコマの値で読む．番地に 0x10000 を足すと PPU 側
J(jbyteArray, peek)(JNIEnv* e, jclass, jintArray ranges) {
    jsize n = e->GetArrayLength(ranges); std::vector<jint> r(n); e->GetIntArrayRegion(ranges, 0, n, r.data());
    size_t total = 0; for (jsize i = 1; i < n; i += 2) { if (r[i] < 0 || r[i] > 0x10000) r[i] = 0; total += (size_t)r[i]; }
    std::vector<uint8_t> out(total);
    {
        std::lock_guard<std::mutex> l(g_core);
        if (g_loaded) { size_t o = 0; for (jsize i = 0; i + 1 < n; i += 2) { (r[i] & 0x10000 ? core::ds_vpeek : core::ds_peek)((uint16_t)r[i], out.data() + o, (uint32_t)r[i + 1]); o += (size_t)r[i + 1]; } }
    }
    return jbytes(e, out.data(), out.size());
}
// [番地, 値, …] を次のコマの頭でまとめて書く．番地に 0x10000 を足すと PPU 側
J(void, poke)(JNIEnv* e, jclass, jint session, jintArray list) {
    jsize n = e->GetArrayLength(list); if (n > 65536) return; std::vector<jint> r(n); e->GetIntArrayRegion(list, 0, n, r.data());
    std::lock_guard<std::mutex> q(g_q); if (session != g_session || g_writes.size() > 65536) return;
    for (jsize i = 0; i + 1 < n; i += 2) g_writes.push_back({(r[i] & 0x10000) != 0, (uint16_t)r[i], (uint8_t)r[i + 1]});
}
J(jbyteArray, saveState)(JNIEnv* e, jclass) {
    std::lock_guard<std::mutex> l(g_core); if (!g_loaded) return nullptr;
    std::vector<uint8_t> b(core::serialize_size()); if (!core::serialize(b.data(), b.size())) return nullptr;
    return jbytes(e, b.data(), b.size());
}
J(jboolean, loadState)(JNIEnv* e, jclass, jbyteArray a) {
    auto b = bytes(e, a); if (b.size() < 64) return false; std::lock_guard<std::mutex> l(g_core); { std::lock_guard<std::mutex> q(g_q); g_writes.clear(); }
    bool ok = g_loaded && core::unserialize(b.data(), b.size()); if (g_map) g_map->jumped(); return ok;
}
J(jboolean, saveBatteries)(JNIEnv*, jclass) { std::lock_guard<std::mutex> l(g_core); return !g_loaded || core::ds_save_batteries(); }
// 続きを読んだ・リセットした・離れたとき：たまっている書き込みと自動入力を捨てる
J(void, flushInput)(JNIEnv*, jclass) { std::lock_guard<std::mutex> q(g_q); g_writes.clear(); g_autoFrames = 0; g_autoMask = 0; }
J(jintArray, frame)(JNIEnv* e, jclass) {       // いまの画面（ARGB．状態保存の見出し絵に使う）
    std::vector<jint> v(256 * 240);
    { std::lock_guard<std::mutex> l(g_core); for (int i = 0; i < 256 * 240; i++) { uint32_t c = g_fb[i]; v[i] = (jint)(0xFF000000u | (c & 0xFF) << 16 | (c & 0xFF00) | (c >> 16 & 0xFF)); } }
    jintArray a = e->NewIntArray(256 * 240); e->SetIntArrayRegion(a, 0, 256 * 240, v.data()); return a;
}
