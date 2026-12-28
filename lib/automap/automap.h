// 自動地図：どのゲームでも，歩いた所を背景の絵のまま紙に貼りつないでいく．GPLv3
//   ゲームの番地の知識は使わない．材料は PPU が実際に取り込んだ背景（ds_bg.h）と，押しているボタンだけ．
//   ひとつの Map はひとつのスレッドから使うこと（フタガメンでは g_core を取っている間）．
#pragma once
#include <memory>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>
#include "ds_bg.h"

namespace automap {

struct Cell {                   // 8x8 画素の1マス
	uint16_t tile = 0, pal = 0;    // 絵と色の番号．tile 0＝まだ見ていない
	uint16_t pt = 0, pp = 0;       // 食いちがいの候補（水面の動き・会話の窓・壊れた壁など）
	uint16_t ptravel = 0;          // 候補を見つけたときの，それまでに画面が動いた量
	uint8_t pn = 0, page = 0;      // 候補を続けて見た回数／見つけてからのコマ数（/4）
	uint8_t row = 0, col = 0;      // 最初に見た画面の上の位置
	uint16_t back = 0; uint8_t cyc = 0;      // もとの絵と行き来した相手と，その回数
	uint8_t fl = 0;                // 1＝画面の端で見ただけ 2＝画面のちがう位置でも見た（＝固定の表示ではない）
};
struct Chunk { Cell c[1024]; uint32_t dirty[32] = {}; };          // 32x32 マス＝256x256 画素
struct Paper {
	uint16_t id = 0; uint8_t kind = 0;   // kind 0＝1画面ぶんだけ 1＝地図（つながっている） 2＝だめ（食いちがいが多く，見せない）
	std::unordered_map<uint32_t, std::unique_ptr<Chunk>> ch;
	int tx = 0, ty = 0;                   // これまでに横・縦へ動いた量
	int cells = 0, x0 = 1 << 20, y0 = 1 << 20, x1 = -(1 << 20), y1 = -(1 << 20);
	uint32_t last = 0, dwell = 0; bool dirty = false, moved = false;
	uint32_t go = 0, par = 0;            // 動いているコマ数と，そのうち別々に動く帯があったコマ数
	uint32_t info = 0, bad = 0;          // 動いているあいだに見比べたマスと，食いちがったマスの数
	uint32_t ck = ~0u; Chunk* cc = nullptr;
	Chunk* chunk(int cx, int cy, bool make);
	Cell* at(int x, int y, bool make) { Chunk* c = chunk(x >> 5, y >> 5, make); return c ? &c->c[(y & 31) * 32 + (x & 31)] : nullptr; }
	void touch(int x, int y) { Chunk* c = chunk(x >> 5, y >> 5, false); if (c) { c->dirty[y & 31] |= 1u << (x & 31); dirty = true; } }
};

class Map {
public:
	Map();
	void frame(const DsBg& b, uint32_t pad);          // 1コマ回すごとに．pad は libretro のボタンのビット
	void jumped();                                    // 状態の読み込み・リセットの直後に（つながりを切る）
	const std::vector<uint8_t>& poll(bool full);      // 前回からの変わった所．full＝最初から全部送り直す
	bool command(int op, int id);                     // 1＝紙を捨てる 2＝全部捨てる
	std::vector<uint8_t> save();
	bool load(const uint8_t* d, size_t n);
	size_t memory() const;
	int verdict() const;                              // 0＝まだわからない 1＝地図が役に立つ 2＝固定画面のゲーム 3＝合わない描き方
	struct Stat { uint32_t frames, dark, raster, cuts, links, unlinks, merges, flips, shifts, builds, resumes; } st = {};
	uint16_t current() const { return T ? T->id : 0; }

private:
	struct Scr { uint16_t t[30][33], p[30][33]; uint8_t w[30][33]; bool rv[30]; int ry[30]; int cx0, info; } s = {};
	struct Cmp { int same = 0, mism = 0, known = 0, pal = 0, ws = 0, wm = 0; int info() const { return same + mism; } float ratio() const { return ws + wm ? (float)ws / (ws + wm) : 0; } };
	struct Link { uint16_t id = 0; int ox = 0, oy = 0; int bad = 0; uint32_t n = 0; };
	struct Prev { uint16_t id = 0; int x = 0, y = 0; Link link; uint8_t oam[256] = {}, old[256] = {}; uint32_t f = 0, f0 = 0, dwell = 0, pad = 0; int gap = 0; };
	// 絵と色の辞書
	std::vector<uint8_t> tdata; std::vector<uint8_t> tuse; std::vector<uint16_t> thash, talias; int ntile = 0;
	std::vector<uint32_t> pcol; std::vector<uint8_t> pdark; std::unordered_map<uint32_t, uint16_t> phash; std::vector<uint16_t> palias;
	std::unordered_map<uint32_t, uint8_t> tpair, ppair; std::unordered_set<uint32_t> palMove; uint8_t lastPal[16] = {}; bool palSeen = false; uint16_t useMask[4] = {};
	uint16_t tile(const uint8_t* lo, const uint8_t* hi, size_t step); uint16_t palette(uint32_t c);
	uint16_t canon(uint16_t t) const { return talias[t]; } uint16_t pcanon(uint16_t p) const { return palias[p]; }
	void alias(std::vector<uint16_t>& tab, uint16_t from, uint16_t to);
	int sentTile = 0, sentPal = 0;
	std::vector<std::unique_ptr<Paper>> papers; Paper* T = nullptr; uint16_t nextId = 1; int chunks = 0;
	Paper* find(uint16_t id); Paper* fresh(); void drop(Paper* p, bool tell); void limit();
	int px = 0, py = 0;                               // 画面の左上が，紙のどこか（画素）
	bool haveReg = false; int regX = 0, regY = 0; uint32_t f = 0; int bad = 0, dark = 0, lastMism = 0; uint32_t travel = 0; int still = 0;
	bool inMain[240] = {}; uint8_t solid[240] = {}; int32_t lineKey[240] = {}; uint8_t hud[240] = {}; int8_t rowSame[30] = {};
	int mainN = 0; Link link; Prev calm, prev, home;       // 落ち着いていたときの控え／閉じた紙／最後にいた地図
	uint16_t snap[30][33] = {}; int16_t snapY[30] = {}; bool snapOk = false; uint32_t freshUntil = 0; std::vector<uint16_t> tcount;
	int flipTo(const Prev& p, int& nx, int& ny); bool roomFree(const Prev& p, int nx, int ny); void flipHud(const Prev& p); bool triedFlip = false, flipSeen = false; int flipX = 0, flipY = 0; std::vector<uint64_t> banned;
	uint32_t padF[4] = {}, padLast[4] = {};
	uint32_t mapF = 0, playF = 0, rasterF = 0; static const int maxRooms = 24;
	const DsBg* b = nullptr;
	bool analyze(int& X, int& Y); void build(); Cmp cmp(Paper& p, int x, int y, int step = 1); void write(); void cut(); void close(); bool near(int x, int y, float need, bool strict); void newT(); void learnHud(int y0, int y1);
	bool tryFlip(); void merge(Paper* from, Paper* to, int ox, int oy); void setLink(uint16_t id, int ox, int oy); void check_link();
	int cxOf(int x) const { return (x - (regX & 7)) >> 3; }
	int align(int v, int r) const { int d = ((r - v) % 8 + 8) % 8; return d > 4 ? v + d - 8 : v + d; }
	// 照合（少しずつ進める）
	struct Job { bool on = false; std::vector<uint16_t> order; size_t pi = 0; std::vector<uint32_t> keys; size_t ki = 0; std::vector<uint32_t> hv; std::vector<int16_t> hx, hy; std::unordered_map<uint64_t, int> votes; } job; int jobCells = 0;
	void startJob(); void stepJob(); void endJob(); Cmp cmpAll(Paper& t, Paper& a, int ox, int oy, int lim); uint32_t block(Paper& p, int x, int y); uint32_t sig(const Cell& c) const;
	// 主人公らしい人物
	struct Track { float x = 0, y = 0, score = 0; float wx = 0, wy = 0; int miss = 0; bool on = false; }; Track tr[12]; int pX = -1, pY = -1; void player(uint32_t pad);
	std::vector<uint8_t> out; std::vector<uint8_t> events; int nEvents = 0; struct Merged { uint16_t a, b; int x, y; }; std::vector<Merged> merged;      // どの紙がどこへ移ったか．下画面が閉じている間の分も，次に開いたとき印や手書きを動かせるように残す
	 void event(uint8_t type, uint16_t a, uint16_t b, int x, int y);
};

}  // namespace automap

extern "C" {                 // Mac の試験（ctypes）用
	void* am_new(); void am_free(void*); void am_frame(void*, const DsBg*, uint32_t pad); void am_jumped(void*); const uint8_t* am_poll(void*, int full, int* n);
	int am_save(void*, uint8_t* out, int cap); int am_load(void*, const uint8_t*, int n); int am_command(void*, int op, int id); void am_stat(void*, uint32_t* out16);
}
