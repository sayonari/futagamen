// 自動地図．考え方は automap.h と lib/automap/README.md．GPLv3
#include "automap.h"
#include <algorithm>
#include <cstdlib>
#include <cstring>

namespace automap {
static const int MAX_CHUNK = 800, MAX_PAPER = 96, MAX_PAPER_CHUNK = 320;      // 紙の大きさと数の上限（1枚の区画＝256x256 画素，約 16KB）
static const uint32_t K1 = 0x9E3779B1u;
static inline uint32_t mix(uint64_t h) { h ^= h >> 31; h *= 0x9E3779B97F4A7C15ull; return (uint32_t)(h >> 32); }
static inline int wrap(int d, int m) { d %= m; if (d < 0) d += m; return d >= m / 2 ? d - m : d; }
static inline bool isBlack(uint32_t c) { int k = c & 63; return (k & 15) >= 13 && k != 0x2D && k != 0x3D; }
enum { EDGE = 1, MOVED = 2 };
static const uint16_t SOLID = 1;                       // 1色だけの絵はどれも同じ絵として扱う（色で区別）

Chunk* Paper::chunk(int cx, int cy, bool make) {
	uint32_t k = (uint32_t)(cy + 0x8000) << 16 | (uint32_t)(cx + 0x8000);
	if (k == ck && (cc || !make)) return cc;
	auto it = ch.find(k);
	if (it == ch.end()) { ck = k; if (!make || ch.size() >= (size_t)MAX_PAPER_CHUNK) return cc = nullptr; it = ch.emplace(k, std::unique_ptr<Chunk>(new Chunk())).first; }
	ck = k; return cc = it->second.get();
}

Map::Map() {
	tdata.resize(32); tuse.resize(2); talias = {0, 1}; tuse[1] = 1; ntile = 2; thash.assign(1 << 17, 0);
	pcol = {0}; palias = {0}; pdark = {0};
}

// ---- 絵と色の辞書 ----
uint16_t Map::tile(const uint8_t* lo, const uint8_t* hi, size_t step) {
	uint8_t d[16]; for (int i = 0; i < 8; i++) { d[i] = lo[i * step]; d[8 + i] = hi[i * step]; }
	uint64_t a, c; memcpy(&a, d, 8); memcpy(&c, d + 8, 8);
	if ((a == 0 || a == ~0ull) && (c == 0 || c == ~0ull)) return SOLID;
	uint32_t h = mix(a * 0xD6E8FEB86659FD93ull ^ (c << 29 | c >> 35)) >> 15;
	for (;; h = (h + 1) & 0x1FFFF) {
		uint16_t i = thash[h]; if (!i) break;
		if (!memcmp(&tdata[i * 16], d, 16)) return i;
	}
	if (ntile >= 60000) return 0;
	uint16_t i = (uint16_t)ntile++; thash[h] = i; tdata.insert(tdata.end(), d, d + 16); talias.push_back(i);
	uint64_t n = ~0ull; tuse.push_back((uint8_t)(((~a & ~c & n) ? 1 : 0) | ((a & ~c) ? 2 : 0) | ((~a & c) ? 4 : 0) | ((a & c) ? 8 : 0)));
	return i;
}
uint16_t Map::palette(uint32_t c) {
	auto it = phash.find(c); if (it != phash.end()) return it->second;
	if (pcol.size() >= 60000) return 0;
	uint16_t i = (uint16_t)pcol.size(); pcol.push_back(c); palias.push_back(i); phash[c] = i; bool k = true; for (int j = 0; j < 32; j += 8) { uint32_t v = c >> j & 255; if (v < 64 && !isBlack(v)) k = false; } pdark.push_back(k); return i;
}
void Map::alias(std::vector<uint16_t>& tab, uint16_t from, uint16_t to) {      // from を to と同じ物とみなす
	uint16_t r = tab[to], old = tab[from]; if (r == old) return;
	if (&tab == &palias) { auto lum = [&](uint16_t p) { int n = 0; for (int k = 0; k < 32; k += 8) { int c = pcol[p] >> k & 255; if (c < 64) n += (c & 15) >= 13 ? 0 : (c >> 4) * 3 + 2; } return n; }; if (lum(old) > lum(r)) std::swap(r, old); }      // 点滅する色は，明るいほうに そろえる
	for (size_t i = 0; i < tab.size(); i++) if (tab[i] == old) tab[i] = r;
	for (auto& p : papers) for (auto& k : p->ch) { Chunk& c = *k.second; for (int i = 0; i < 1024; i++) { Cell& e = c.c[i]; if (!e.tile) continue; uint16_t t = talias[e.tile], q = palias[e.pal]; if (t != e.tile || q != e.pal) { e.tile = t; e.pal = q; c.dirty[i >> 5] |= 1u << (i & 31); p->dirty = true; } } }
}

// ---- 紙 ----
Paper* Map::find(uint16_t id) { for (auto& p : papers) if (p->id == id) return p.get(); return nullptr; }
Paper* Map::fresh() { papers.emplace_back(new Paper()); uint16_t id; do { id = nextId++; } while (!id || [&] { for (auto& p : papers) if (p->id == id) return true; return false; }()); papers.back()->id = id; return papers.back().get(); }
void Map::event(uint8_t type, uint16_t a, uint16_t c, int x, int y) {
	if (nEvents > 2000) return; nEvents++;
	int32_t v[2] = {x, y}; events.push_back(type); events.push_back((uint8_t)a); events.push_back(a >> 8); events.push_back((uint8_t)c); events.push_back(c >> 8);
	for (int k = 0; k < 2; k++) for (int i = 0; i < 4; i++) events.push_back((uint8_t)(v[k] >> 8 * i));
}
void Map::drop(Paper* p, bool tell) {
	if (tell) event(2, p->id, 0, 0, 0);
	if (link.id == p->id) link = Link(); for (Prev* v : {&prev, &calm, &home}) { if (v->id == p->id) v->id = 0; if (v->link.id == p->id) v->link = Link(); } if (T == p) T = nullptr;
	job.on = false;
	for (size_t i = 0; i < papers.size(); i++) if (papers[i].get() == p) { papers.erase(papers.begin() + i); break; }
}
void Map::limit() {
	for (;;) {
		int total = 0, rooms = 0; Paper* w = nullptr; double ws = 1e18; Paper* r = nullptr;
		for (auto& p : papers) {
			total += (int)p->ch.size(); if (p.get() == T || p->id == link.id || p->id == prev.id || p->id == prev.link.id || p->id == home.id) continue;
			double v = (p->kind == 2 ? 0 : p->cells) - (double)(f - p->last) / 600; if (v < ws) { ws = v; w = p.get(); }
			if (p->kind != 1) { rooms++; if (!r || p->last < r->last) r = p.get(); }
		}
		if (rooms > maxRooms) drop(r, true); else if (w && (total > MAX_CHUNK || (int)papers.size() > MAX_PAPER)) drop(w, true); else return;
	}
}

// ---- 走査線の並びから，いちばん広い「同じスクロールの帯」を本体と決める ----
bool Map::analyze(int& X, int& Y) {
	struct G { int x, y, n, w, mv; } g[16];      // n＝線の数，w＝絵のある線を重く見た広さ，mv＝前のコマから動いた（絵のある）線の数
	 int ng = 0; static thread_local int8_t gi[240];
	int lx = -1, ly = -1, cur = -1, on = 0;
	for (int y = 0; y < 240; y++) {
		const DsBgLine& l = b->line[y]; gi[y] = -1; if ((l.flags & 3) != 3) { cur = -1; lx = -1; continue; }
		on++; int v = l.v, cy = v >> 5 & 31; if (cy >= 30) { cur = -1; lx = -1; continue; }
		int x = ((v & 31) | (v >> 5 & 32)) * 8 + l.fx, yy = ((cy + (v & 0x800 ? 30 : 0)) * 8 + (v >> 12) - y + 480) % 480;
		if (x != lx || yy != ly) { lx = x; ly = yy; cur = -1; for (int i = 0; i < ng; i++) if (g[i].x == x && g[i].y == yy) cur = i; if (cur < 0 && ng < 16) { g[ng] = {x, yy, 0, 0, 0}; cur = ng++; } }
		if (cur >= 0) gi[y] = (int8_t)cur;
	}
	if (on < 64) { mainN = 0; return false; }
	// 大半が1色の線（壁・空．背景で描いた人物が少し混じっていてもよい）を見分ける．帯が分かれているときだけ
	memset(solid, 0, sizeof solid);
	if (ng > 1) for (int y = 0; y < 240; y++) if (gi[y] >= 0) {
		const DsBgLine& l = b->line[y]; uint8_t n[16] = {}; for (int i = 1; i < 33; i++) { uint8_t p = l.lo[i], q = l.hi[i]; if ((p == 0 || p == 255) && (q == 0 || q == 255)) n[p | q ? (l.at[i] & 3) * 4 + (p & 1) + (q & 1) * 2 : 0]++; }
		for (int k = 0; k < 16; k++) if (n[k] >= 22) { solid[y] = (uint8_t)(k + 1); break; }
	}
	for (int y = 0; y < 240; y++) if (gi[y] >= 0) { G& q = g[gi[y]]; if (hud[y] < 12) { q.n++; q.w += solid[y] ? 1 : 4; } int k = lineKey[y], d; if (!solid[y] && k >= 0 && (d = std::abs(wrap(q.x - (k >> 9), 256)) + std::abs(wrap(q.y - (k & 511), 240))) && d <= 32) q.mv++; }
	int best = -1; for (int i = 0; i < ng; i++) if (best < 0 || g[i].w > g[best].w) best = i;
	if (best >= 0 && g[best].mv < 8) for (int i = 0; i < ng; i++) if (i != best && g[i].mv >= 30 && g[i].mv > g[best].mv) best = i;      // 広くても止まっている帯より，動いている帯が本体
	if (best < 0 || g[best].n < 48) { mainN = -1; return false; }
	if (haveReg) for (int i = 0; i < ng; i++) if (i != best && g[i].n >= 48 && g[i].w * 10 >= g[best].w * (g[best].mv >= 8 ? 6 : 3)) {       // 同じくらいの広さなら，前のコマから続いている帯を選ぶ
		auto far = [&](int k) { return std::abs(wrap(g[k].x - regX, 256)) + std::abs(wrap(g[k].y - regY, 240)); };
		if (far(i) + 8 < far(best) || (g[best].mv < 8 && far(i) == 0 && far(best) > 0)) best = i;
	}
	X = g[best].x; Y = g[best].y; mainN = g[best].n;
	int par = 0;                                             // 本体とは別に動いている帯の広さ（遠景，電車と地面 など）
	for (int y = 0; y < 240; y++) { inMain[y] = gi[y] == best; int k = gi[y] < 0 ? -1 : g[gi[y]].x << 9 | g[gi[y]].y; if (k >= 0 && lineKey[y] >= 0 && k != lineKey[y] && !inMain[y] && std::abs(wrap((k >> 9) - (lineKey[y] >> 9), 256)) <= 16) par++; lineKey[y] = k; }
	if (T && haveReg && (X != regX || Y != regY || par)) { T->go++; if ((par >= 60 && mainN < 100) || mainN < 72) T->par++;      // 本体が細い帯しかない場面も，地図には向かない
		 if (T->go > 4000) { T->go /= 2; T->par /= 2; } }
	// 本体にはさまれた，横に1色だけの線（壁や空）は，どう動いても同じ絵なので本体に入れる
	{ int a = 0, e = 239; while (a < 240 && !inMain[a]) a++; while (e > a && !inMain[e]) e--;
		for (int y = 0; y < 240; y++) if (y < a || y > e || inMain[y]) solid[y] = 0; else if (solid[y]) inMain[y] = true; }      // 人物は消し，その色の線とみなす
	// 動いているあいだ本体と別の動きをする帯は，固定の表示欄（または遠景）
	int dx = haveReg ? std::abs(wrap(X - regX, 256)) : 0, dy = haveReg ? std::abs(wrap(Y - regY, 240)) : 0; bool go = dx + dy > 0 && dx <= 32 && dy <= 32;
	if (go && ng > 1) {
		bool cross = false;
		for (int y = 0; y < 240; y++) if (!inMain[y] && (b->line[y].flags & 3) == 3) { if (hud[y] < 200 && ++hud[y] == 12) { hud[y] = 60; cross = true; } } else if (inMain[y]) hud[y] = hud[y] > 4 ? hud[y] - 4 : 0;
		if (cross) for (int y = 0; y < 240; y++) if (hud[y] == 60) { int e = y; while (e < 240 && hud[e] >= 12) e++; learnHud(y, e); y = e; }
	} else if (go) for (int y = 0; y < 240; y++) if (inMain[y]) hud[y] = hud[y] > 4 ? hud[y] - 4 : 0;
	return true;
}
// 固定の表示欄とわかった行を，いまの紙から消す（動いて確かめたマスは残す）
void Map::learnHud(int a, int e) {
	if (!T) return; int r0 = a >> 3, r1 = (e - 1) >> 3;
	for (auto& k : T->ch) { int cx = (int)(k.first & 0xFFFF) - 0x8000, cy = (int)(k.first >> 16) - 0x8000;
		for (int i = 0; i < 1024; i++) { Cell& c = k.second->c[i]; if (c.tile && !(c.fl & MOVED) && c.row >= r0 && c.row <= r1) { c = Cell(); T->cells--; T->touch(cx * 32 + (i & 31), cy * 32 + (i >> 5)); } } }
}

// ---- いまの画面をマスの並びにする ----
void Map::build() {
	int ph = ((8 - (regY & 7)) & 7); s.info = 0; s.cx0 = cxOf(px);
	uint8_t pals[16]; uint16_t pc[4][16]; bool have = false;
	for (int r = 0; r < 30; r++) {
		int y0 = ph + r * 8; s.ry[r] = y0; s.rv[r] = false; if (y0 + 8 > 240) continue;
		bool ok = true; for (int y = y0; y < y0 + 8; y++) if (!inMain[y] || hud[y] >= 12) { ok = false; break; }
		if (!ok) continue; s.rv[r] = true;
		const DsBgLine* l = &b->line[y0]; const DsBgLine& m = l[4];
		if (!have && palSeen && memcmp(lastPal, m.pal, 16)) {      // 色そのものが入れかわった組を覚える（マスの色の割り当てが変わっただけのものと区別する）
			for (int at = 0; at < 4; at++) if (memcmp(lastPal + at * 4, m.pal + at * 4, 4) || lastPal[0] != m.pal[0]) for (int u = 1; u < 16; u++) if (useMask[at] >> u & 1) {
				auto col = [&](const uint8_t* q) { return palette((u & 1 ? q[0] & 63 : 0xFFu) | (u & 2 ? q[at * 4 + 1] & 63 : 0xFFu) << 8 | (u & 4 ? q[at * 4 + 2] & 63 : 0xFFu) << 16 | (uint32_t)(u & 8 ? q[at * 4 + 3] & 63 : 0xFFu) << 24); };
				uint16_t x = col(lastPal), y = col(m.pal); if (x != y && palMove.size() < 20000) palMove.insert((uint32_t)std::min(x, y) << 16 | std::max(x, y)); }
		}
		if (!have) { memcpy(lastPal, m.pal, 16); palSeen = true; }
		if (!have || memcmp(pals, m.pal, 16)) { memcpy(pals, m.pal, 16); memset(pc, 0, sizeof pc); have = true; }
		uint8_t bg = m.pal[0] & 63;
		for (int i = 0; i < 33; i++) {
			int at = m.at[i] & 3; uint16_t t, p; if (solid[y0 + 4]) { s.t[r][i] = SOLID; s.p[r][i] = palette(0xFFFFFF00u | (m.pal[solid[y0 + 4] - 1] & 63)); continue; } t = tile(&l->lo[i], &l->hi[i], sizeof(DsBgLine));
			int u;
			if (t == SOLID) { u = (l->lo[i] & 1) | (l->hi[i] & 1) << 1; uint16_t& q = pc[at][u ? 1 << u : 0]; if (!q) q = palette(0xFFFFFF00u | (u ? m.pal[at * 4 + u] & 63 : bg)); p = q; }
			else { u = tuse[t]; uint16_t& q = pc[at][u == 1 || !(u & (u - 1)) ? 1 : u];      // 1色の絵は上で処理ずみ．使っていない色は FF にして，同じ見た目を同じ番号に
				if (!q) q = palette((u & 1 ? bg : 0xFFu) | (u & 2 ? m.pal[at * 4 + 1] & 63 : 0xFFu) << 8 | (u & 4 ? m.pal[at * 4 + 2] & 63 : 0xFFu) << 16 | (uint32_t)(u & 8 ? m.pal[at * 4 + 3] & 63 : 0xFFu) << 24);
				p = q; if (pdark[p]) { t = SOLID; p = palette(0xFFFFFF0Fu); } else { s.info++; useMask[at] |= 1u << u; } }      // 使っている色が全部黒の絵は，黒いマスと同じ
			s.t[r][i] = t; s.p[r][i] = p;
		}
	}
	// よくある絵（壁紙・草むら）は手がかりとして軽く数える
	if (tcount.size() < (size_t)ntile + 1200) tcount.resize(ntile + 4096, 0);
	for (int r = 0; r < 30; r++) if (s.rv[r]) for (int i = 1; i < 31; i++) tcount[canon(s.t[r][i])]++;
	for (int r = 0; r < 30; r++) if (s.rv[r]) for (int i = 1; i < 31; i++) { int n = tcount[canon(s.t[r][i])]; s.w[r][i] = (uint8_t)(n <= 32 ? 16 : n >= 512 ? 1 : 512 / n); }
	for (int r = 0; r < 30; r++) if (s.rv[r]) for (int i = 1; i < 31; i++) tcount[canon(s.t[r][i])] = 0;
	st.builds++;
}
// 紙 p の，画面の左上が (x,y) に来る所と見比べる
Map::Cmp Map::cmp(Paper& p, int x, int y, int step) {
	Cmp c; int cx0 = cxOf(x), sol = 0;
	for (int r = step > 1 ? 1 : 0; r < 30; r += step) if (s.rv[r]) {
		int cy = (y + s.ry[r]) >> 3; const uint16_t *t = s.t[r], *q = s.p[r];
		for (int i = 1; i < 31;) {
			int cx = cx0 + i, e = std::min(31, i + 32 - (cx & 31)); Chunk* k = p.chunk(cx >> 5, cy >> 5, false);
			if (!k) { i = e; continue; }
			const Cell* a = &k->c[(cy & 31) * 32 + (cx & 31)];
			for (; i < e; i++, a++) if (a->tile) {
				c.known++;
				if (canon(a->tile) == canon(t[i])) { if (t[i] != SOLID) { c.same++; c.ws += s.w[r][i]; if (pcanon(a->pal) == pcanon(q[i])) c.pal++; } else if (!(a->fl & EDGE) && pcanon(a->pal) != pcanon(q[i])) sol++; }
				else if (!(a->fl & EDGE)) { c.mism++; c.wm += std::max<int>(s.w[r][i], 8); }
			}
		}
	}
	if (c.pal * 10 >= c.same * 7) { c.mism += sol; c.wm += sol * 4; }      // 1色のマスの色ちがい：画面全体の明暗の変化でなければ，食いちがいに数える
	return c;
}

// ---- 紙に書く ----
void Map::write() {
	bool young = (T->dwell < 60 && !T->moved) || f < freshUntil; int mism = 0, W = travel & 0xFFFF; s.cx0 = cxOf(px); bool page = still >= 40 && regX % 256 == 0 && regY % 240 == 0;      // page＝1画面ごとに止まるゲームの止まった所（端まで本物の絵）
	for (int r = 0; r < 30; r++) if (s.rv[r]) {
		int cy = (py + s.ry[r]) >> 3, row = s.ry[r] >> 3; bool ye = s.ry[r] < 8 || s.ry[r] >= 224;
		for (int i = 0; i < 33; i++) {
			uint16_t t = s.t[r][i], p = s.p[r][i]; if (!t) continue;
			int cx = s.cx0 + i, sx = i * 8 - (regX & 7); bool xe = sx < 8 || sx >= 240, edge = xe || ye, run = !page && ((ye && T->ty >= 16) || (xe && T->tx >= 16));
			if (sx <= -8 || sx >= 256) continue;
			Cell* c = T->at(cx, cy, true); if (!c) continue;
			auto put = [&](uint16_t nt, uint16_t np, uint8_t fl) { if (!c->tile) { T->cells++; T->x0 = std::min(T->x0, cx); T->y0 = std::min(T->y0, cy); T->x1 = std::max(T->x1, cx); T->y1 = std::max(T->y1, cy); }
				if (c->tile != nt || c->pal != np) T->touch(cx, cy); c->tile = nt; c->pal = np; c->pt = c->pp = 0; c->pn = c->page = 0; c->fl = fl; };
			if (!c->tile && edge && ((t == SOLID && isBlack(pcol[p])) || run)) continue;      // 端の黒は，まだ描いていないだけのことが多い．動いている向きの端は，色が未確定（あとで内側で見る）
			if (!c->tile && T->moved && t == SOLID && isBlack(pcol[p])) { if (c->pt != SOLID) { c->pt = SOLID; c->pn = 0; } if (++c->pn < 6) continue; }      // 動いて見えた黒は，少し待って確かめる
			if (!c->tile) { c->row = (uint8_t)row; c->col = (uint8_t)i; put(talias[t], palias[p], edge ? EDGE : 0); continue; }
			if (!(c->fl & MOVED) && (std::abs(c->row - row) > 1 || std::abs(c->col - i) > 1)) c->fl |= MOVED;
			if ((c->fl & EDGE) && !edge) { put(talias[t], palias[p], c->fl & MOVED); continue; }
			bool st_ = canon(c->tile) == canon(t), sp = c->pal == p || pcanon(c->pal) == pcanon(p);
			if (st_ && sp) {
				if (c->pt) {                                             // もとに戻った．短い周期の行き来を何度も見たら「動く絵」として同じ物とみなす
					{ uint16_t w = c->pt ^ (uint16_t)(c->pp << 5); if (c->page >= 24) c->cyc = 0; else if (c->back != w) { c->back = w; c->cyc = 1; } else if (c->cyc < 255) c->cyc++; }
					if (c->cyc >= 3) {                                        // 同じマスで3回くり返した組だけを数える（描き直しの途中を取りちがえない）
						if (canon(c->pt) != canon(c->tile)) { if (c->pt != SOLID && c->tile != SOLID && ++tpair[(uint32_t)c->tile << 16 | c->pt] == 6) { alias(talias, c->pt, c->tile); } }
						else if (c->pp != c->pal && palMove.count((uint32_t)std::min(c->pal, c->pp) << 16 | std::max(c->pal, c->pp)) && ++ppair[(uint32_t)c->pal << 16 | c->pp] == 8) alias(palias, c->pp, c->pal);
					}
					c->pt = c->pp = 0; c->pn = c->page = 0;
				}
				continue;
			}
			if (edge && (!(c->fl & EDGE) || run)) continue;
			if (young) { put(t, p, c->fl); continue; }
			if (!st_ || t == SOLID) mism++;
			if (c->pt == t && c->pp == p) { if (c->pn < 255) c->pn++; } else { if (!c->pt) { c->ptravel = (uint16_t)W; c->page = 0; } c->pt = t; c->pp = p; c->pn = 1; }
			if (c->page < 255) c->page++;
			if (st_ && t != SOLID && !T->moved && T->dwell < 240) { if (c->pn >= 16) put(t, p, c->fl); }           // 始まってすぐの色だけの変化（だんだん明るくなった）
			else if (c->tile == SOLID && t != SOLID && c->pn >= 4 && isBlack(pcol[c->pal])) put(t, p, c->fl);               // 真っ黒 → 絵：描き終わる前の画面を写していた
			else if (c->pn >= 10 && (uint16_t)(W - c->ptravel) >= 24) put(t, p, c->fl);                      // 画面が動いても残っている＝地形が本当に変わった（会話の窓は動く前に消える）
		}
	}
	// 動かない画面での小さな変化（扉が開いた，宝箱が空になった など）は，十分長く続いたら受け入れる
	if (mism && mism <= 24) for (int r = 0; r < 30; r++) if (s.rv[r]) for (int i = 1; i < 31; i++) { Cell* c = T->at(s.cx0 + i, (py + s.ry[r]) >> 3, false); if (c && c->pt && c->pn >= 45) { c->tile = c->pt; c->pal = c->pp; c->pt = c->pp = 0; c->pn = 0; T->touch(s.cx0 + i, (py + s.ry[r]) >> 3); } }
}

void Map::newT() { T = fresh(); T->last = f; px = regX; py = regY; link = Link(); banned.clear(); job.on = false; jobCells = 0; triedFlip = flipSeen = false; }
void Map::merge(Paper* a, Paper* to, int ox, int oy) {
	for (auto& k : a->ch) { int cx = ((int)(k.first & 0xFFFF) - 0x8000) * 32, cy = ((int)(k.first >> 16) - 0x8000) * 32;
		for (int i = 0; i < 1024; i++) { Cell& c = k.second->c[i]; if (!c.tile) continue; int x = cx + (i & 31) + ox, y = cy + (i >> 5) + oy; Cell* d = to->at(x, y, true); if (!d) continue;
			if (!d->tile || ((d->fl & EDGE) && !(c.fl & EDGE))) { if (!d->tile) { to->cells++; to->x0 = std::min(to->x0, x); to->y0 = std::min(to->y0, y); to->x1 = std::max(to->x1, x); to->y1 = std::max(to->y1, y); } *d = c; d->pt = d->pp = 0; d->pn = 0; to->touch(x, y); } } }
	to->last = f; to->dwell += a->dwell; to->moved |= a->moved; to->tx = std::max(to->tx, a->tx); to->ty = std::max(to->ty, a->ty); if (a->kind == 1 && to->kind == 0) to->kind = 1;
	event(1, a->id, to->id, ox, oy); if (merged.size() >= 200) merged.erase(merged.begin()); merged.push_back({a->id, to->id, ox, oy});
}
// いまの紙を閉じる
void Map::close() {
	if (!T) return; Paper* o = T; T->last = f;
	bool ok = o->dwell >= 45 && o->cells >= 100;
	if (link.id) { Paper* a = find(link.id); if (a) {
		if (ok) { merge(o, a, link.ox, link.oy); for (Prev* v : {&prev, &calm, &home}) if (v->id == o->id) { v->id = a->id; v->x += link.ox * 8; v->y += link.oy * 8; v->link = Link(); } st.merges++; }
		link = Link(); drop(o, false); return; } }
	T = nullptr; link = Link();
	if (!ok) { if (prev.id == o->id) prev.id = 0; drop(o, true); }
	limit();
}
void Map::cut() {
	st.cuts++; if (T && T->dwell >= 45 && calm.id == T->id) { if (T->kind == 1) home = calm; prev = calm; }
	close(); bad = 0; newT();
}
// (x,y) の近くで，いまの画面とよく合う所を探して移る
bool Map::near(int x, int y, float need, bool strict) {
	x = align(x, regX & 7); y = align(y, regY & 7); Cmp best; int bx = 0, by = 0; float bs = 0;
	for (int d = 0; d <= 4; d++) for (int j = -d; j <= d; j++) for (int i = -d; i <= d; i++) if (std::max(std::abs(i), std::abs(j)) == d && (i == 0 || j == 0 || d <= 2)) {
		Cmp c = cmp(*T, x + i * 8, y + j * 8, 3); if (c.info() < 10) continue;      // まず3行に1行だけで比べる
		 float v = c.ratio() - d * .004f; if (v > bs) { bs = v; best = c; bx = x + i * 8; by = y + j * 8; }
	}
	if (bs < need) return false; best = cmp(*T, bx, by); if (best.info() < 30 || best.ratio() < need) return false; if (strict && (bx == px && by == py)) return false;
	px = bx; py = by; st.shifts++; return true;
}

// ---- 前の場所の照合：2x2 マスの組が同じ所に票を入れ，いちばん票の集まったずれを確かめる ----
inline uint32_t Map::sig(const Cell& c) const { return c.tile == SOLID ? 0xFF00u | (pcol[pcanon(c.pal)] & 63) : canon(c.tile); }      // 1色のマスは色も手がかりにする
uint32_t Map::block(Paper& p, int x, int y) {
	Cell *a = p.at(x, y, false), *c = p.at(x + 1, y, false), *d = p.at(x, y + 1, false), *e = p.at(x + 1, y + 1, false); if (!a || !c || !d || !e || !a->tile || !c->tile || !d->tile || !e->tile) return 0;
	uint32_t q = sig(*a), w = sig(*c), r = sig(*d), t = sig(*e); if (q == w && r == t && q == r) return 0;
	return mix(((uint64_t)q << 48 | (uint64_t)w << 32 | (uint64_t)r << 16 | t) * K1) | 1;
}
void Map::startJob() {
	job = Job(); jobCells = T->cells; job.hv.assign(2048, 0); job.hx.assign(2048, 0); job.hy.assign(2048, 0); int n = 0;
	int cx0 = cxOf(px);
	for (int r = 0; r < 29; r++) if (s.rv[r] && s.rv[r + 1]) for (int i = 1; i < 30; i++) {
		int x = cx0 + i, y = (py + s.ry[r]) >> 3; uint32_t v = block(*T, x, y); if (!v) continue;
		uint32_t h = v >> 8 & 2047; bool dup = false; while (job.hv[h]) { if (job.hv[h] == v) { job.hx[h] = 32767; dup = true; break; } h = (h + 1) & 2047; }      // 画面の中に2回出る模様は手がかりにしない
		if (!dup) { job.hv[h] = v; job.hx[h] = (int16_t)x; job.hy[h] = (int16_t)y; n++; }
	}
	if (n < 12) return;
	std::vector<std::pair<uint32_t, uint16_t>> o; for (auto& p : papers) if (p.get() != T && p->kind != 2) o.push_back({p->id == prev.id || p->id == prev.link.id ? ~0u : p->last, p->id});
	std::sort(o.rbegin(), o.rend()); for (auto& q : o) job.order.push_back(q.second); job.on = !o.empty();
}
void Map::stepJob() {
	int left = 3;
	while (left > 0) {
		if (job.ki >= job.keys.size()) {
			if (job.pi >= job.order.size()) { endJob(); return; }
			Paper* p = find(job.order[job.pi]); job.keys.clear(); job.ki = 0; job.pi++; if (p) for (auto& k : p->ch) job.keys.push_back(k.first); if (job.keys.empty()) continue;
		}
		Paper* p = find(job.order[job.pi - 1]); if (!p) { job.keys.clear(); continue; }
		uint32_t k = job.keys[job.ki++]; left--; int cx = ((int)(k & 0xFFFF) - 0x8000) * 32, cy = ((int)(k >> 16) - 0x8000) * 32; Chunk* c = p->chunk(cx >> 5, cy >> 5, false); if (!c) continue;
		for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++) {
			uint32_t v; const Cell* a = &c->c[y * 32 + x]; if (!a->tile) continue;
			if (x < 31 && y < 31) { if (!a[1].tile || !a[32].tile || !a[33].tile) continue; uint32_t q = sig(*a), w = sig(a[1]), r = sig(a[32]), t = sig(a[33]); if (q == w && r == t && q == r) continue; v = mix(((uint64_t)q << 48 | (uint64_t)w << 32 | (uint64_t)r << 16 | t) * K1) | 1; }
			else v = block(*p, cx + x, cy + y);
			if (!v) continue; uint32_t h = v >> 8 & 2047; while (job.hv[h] && job.hv[h] != v) h = (h + 1) & 2047;
			if (job.hv[h] && job.hx[h] != 32767 && job.votes.size() < 20000) job.votes[(uint64_t)p->id << 32 | (uint32_t)(uint16_t)(cx + x - job.hx[h]) << 16 | (uint16_t)(cy + y - job.hy[h])]++;
		}
	}
}
Map::Cmp Map::cmpAll(Paper& t, Paper& a, int ox, int oy, int lim) {
	Cmp c;
	for (auto& k : t.ch) { int cx = ((int)(k.first & 0xFFFF) - 0x8000) * 32, cy = ((int)(k.first >> 16) - 0x8000) * 32; if (--lim < 0) break;
		for (int i = 0; i < 1024; i++) { const Cell& q = k.second->c[i]; if (!q.tile || (q.fl & EDGE)) continue; const Cell* d = a.at(cx + (i & 31) + ox, cy + (i >> 5) + oy, false); if (!d || !d->tile || (d->fl & EDGE)) continue; c.known++; if (canon(q.tile) == canon(d->tile)) { if (q.tile != SOLID) { c.same++; c.ws++; if (pcanon(q.pal) == pcanon(d->pal)) c.pal++; } } else { c.mism++; c.wm++; } } }
	return c;
}
void Map::endJob() {
	job.on = false; std::vector<std::pair<int, uint64_t>> v; for (auto& q : job.votes) if (q.second >= 8) v.push_back({q.second, q.first});
	size_t n = std::min<size_t>(8, v.size()); std::partial_sort(v.begin(), v.begin() + n, v.end(), [](auto& x, auto& y) { return x.first > y.first; });
	double best = 0; Link l;
	for (size_t i = 0; i < n; i++) {
		if (std::find(banned.begin(), banned.end(), v[i].second) != banned.end()) continue;
		Paper* a = find((uint16_t)(v[i].second >> 32)); if (!a) continue; int ox = (int16_t)(v[i].second >> 16), oy = (int16_t)v[i].second; Cmp c = cmpAll(*T, *a, ox, oy, 24);
		if (c.info() < 60 || c.ratio() < .9f || c.pal < c.same * .6f) continue;
		double w = c.same * c.ratio() * c.ratio(); const Prev& h = a->id == prev.id || a->id == prev.link.id ? prev : home; bool was = a->id == h.id || a->id == h.link.id;
		if (was) { int hx = h.x, hy = h.y; if (a->id != h.id) hx += h.link.ox * 8, hy += h.link.oy * 8; int d = std::abs(px + ox * 8 - hx) + std::abs(py + oy * 8 - hy); w *= d < 300 ? 1.5 : 1.2; }
		if (w > best) { best = w; l.id = a->id; l.ox = ox; l.oy = oy; }
	}
	job.votes.clear(); if (best) { link = l; st.links++; }
}
void Map::check_link() {
	if (!link.id) return; Paper* a = find(link.id); if (!a) { link = Link(); return; }
	a->last = f; if (++link.n & 3) return;
	Cmp c;                                                   // 画面ではなく，紙に書いた物どうしを比べる（会話の窓に惑わされない）
	for (int r = 0; r < 30; r++) if (s.rv[r]) { int y = (py + s.ry[r]) >> 3; for (int i = 1; i < 31; i++) {
		const Cell *q = T->at(s.cx0 + i, y, false), *d = a->at(s.cx0 + i + link.ox, y + link.oy, false); if (!q || !d || !q->tile || !d->tile || ((q->fl | d->fl) & EDGE)) continue;
		if (canon(q->tile) != canon(d->tile)) { c.mism++; c.wm++; } else if (q->tile != SOLID) { c.same++; c.ws++; } } }
	if (c.info() >= 20 && c.mism >= 10 && c.ratio() < .72f) { if (++link.bad >= 4) { banned.push_back((uint64_t)link.id << 32 | (uint32_t)(uint16_t)link.ox << 16 | (uint16_t)link.oy); link = Link(); st.unlinks++; jobCells = 0; } } else if (link.bad) link.bad--;
}

// ---- 1画面ごとの切り替え：端にいた人物が反対の端に出てきたら，となりの画面 ----
// p（切り替わる前の控え）といまの人物の表を見比べ，となりの画面の位置 (nx,ny) を出す．-1＝切り替えではない 0＝その場所には別の絵がある 1＝よい
int Map::flipTo(const Prev& p, int& nx, int& ny) {
	Paper* o = find(p.id); if (!o || p.dwell < 30 || f - p.f > 150) return -1;
	int top = 240, bot = 0, rows = 0; for (int r = 0; r < 30; r++) if (s.rv[r]) { top = std::min(top, s.ry[r]); bot = std::max(bot, s.ry[r] + 8); rows++; }
	if (rows < 8 || s.info < 60) return -1;
	struct P { int x, y; uint8_t t, a, i; }; P A[64], B[64]; int na = 0, nb = 0;
	auto list = [](const uint8_t* m, P* v, int& n) { for (int i = 0; i < 64; i++) { int y = m[i * 4] + 1; if (y >= 4 && y < 238) v[n++] = {m[i * 4 + 3], y, m[i * 4 + 1], m[i * 4 + 2], (uint8_t)i}; } };
	list(p.oam, A, na); list(b->oam, B, nb);
	// 控えの直後の動きを見こした高さ（とび上がり・落下で，数コマのうちに端を越える）
	auto fy = [&](const P& a) { int best_ = 99, vy = 0; { const uint8_t* o = p.old + a.i * 4; if (o[2] == a.a && std::abs(o[3] - a.x) <= 16 && std::abs(o[0] + 1 - a.y) <= 48) return a.y + (p.gap > 0 && p.gap <= 8 ? (a.y - o[0] - 1) * 12 / p.gap : 0); } for (int i = 0; i < 64; i++) { int y = p.old[i * 4] + 1, x = p.old[i * 4 + 3], d = std::abs(x - a.x) + std::abs(y - a.y); if (p.old[i * 4 + 2] == a.a && std::abs(x - a.x) <= 16 && std::abs(y - a.y) <= 40 && d < best_) { best_ = d; vy = a.y - y; } } return a.y + (p.gap > 0 && p.gap <= 8 ? vy * 12 / p.gap : 0); }; int best = -1; double bs = 0;
	for (int d = 0; d < 4; d++) {                      // 0右 1左 2下 3上
		bool held = p.pad >> d & 1; double sc = 0;
		for (int i = 0; i < na; i++) { const P& a = A[i];
			bool e = d == 0 ? a.x >= 220 : d == 1 ? a.x <= 24 : d == 2 ? fy(a) >= bot - 40 : fy(a) <= top + 24; if (!e) continue;
			for (int k = 0; k < nb; k++) { const P& c = B[k]; bool g = d == 0 ? c.x <= 40 : d == 1 ? c.x >= 204 : d == 2 ? c.y <= top + 72 : c.y >= bot - 72; if (!g || (d > 1 && std::abs(c.y - a.y) < 60)) continue; int off = d < 2 ? std::abs(a.y - c.y) : std::abs(a.x - c.x); if (off > (d < 2 ? 40 : 16)) continue;
				bool still_ = false; for (int m = 0; m < na; m++) if (std::abs(A[m].x - c.x) < 4 && std::abs(A[m].y - c.y) < 4 && A[m].t == c.t) still_ = true; for (int m = 0; m < nb; m++) if (std::abs(B[m].x - a.x) < 6 && std::abs(B[m].y - a.y) < 6 && B[m].t == a.t) still_ = true; if (still_) continue;      // 前の所にまだいる人物は数えない
				double q = (a.t == c.t ? 2 : 1) * ((a.a & 3) == (c.a & 3) ? 1.5 : 1) * (1 - off / (d < 2 ? 64.0 : 32.0)); if (q > sc) sc = q; }
		}
		if (!held && (d < 2 || sc < 2)) sc = 0; if (sc > bs) { bs = sc; best = d; }
	}
	if (best < 0 || bs < 1.2) return -1;
	nx = align(p.x, regX & 7); ny = align(p.y, regY & 7); if (best < 2) nx += best ? -256 : 256; else ny += (best == 3 ? -1 : 1) * rows * 8;
	return 1;
}
// 移る先に，もう別の絵があるか
bool Map::roomFree(const Prev& p, int nx, int ny) {
	Paper* o = find(p.id); if (!o) return false; Cmp c = cmp(*o, nx, ny); if (c.info() >= 40 && c.ratio() < .6f) return false;
	if (p.link.id) if (Paper* a = find(p.link.id)) { Cmp e = cmp(*a, nx + p.link.ox * 8, ny + p.link.oy * 8); if (e.info() >= 40 && e.ratio() < .6f) return false; }
	return true;
}
// 閉じて新しい紙を始めた後に，となりの画面だったとわかったとき：前の紙につなぐ
bool Map::tryFlip() {
	int nx, ny; if (!flipSeen && flipTo(prev, nx, ny) == 1) { flipSeen = true; flipX = nx - px; flipY = ny - py; }      // となりの候補．前に来た場所との照合が済んでから決める
	if (!flipSeen || job.on || !jobCells) return false; nx = px + flipX; ny = py + flipY; if (!roomFree(prev, nx, ny)) { triedFlip = true; return false; }
	Paper *o = find(prev.id), *n = T; int ox = (nx - px) >> 3, oy = (ny - py) >> 3; Link keep = prev.link; flipHud(prev); T = nullptr; link = Link(); merge(n, o, ox, oy); drop(n, false);
	T = o; link = keep; px = nx; py = ny; if (T->kind == 0) T->kind = 1; T->dwell += 60; st.flips++; prev.id = 0; calm.id = 0; job.on = false; jobCells = T->cells; freshUntil = f + 40; return true;
}
// 画面が切り替わっても同じままの，字の多い行＝固定の表示欄
void Map::flipHud(const Prev& p) {
	if (!p.id || !snapOk) return;
	for (int r = 0; r < 30; r++) {
		if (!s.rv[r] || snapY[r] != s.ry[r]) { rowSame[r] = 0; continue; }
		int n = 0, eq = 0, kinds = 0; uint16_t seen[8]; for (int i = 1; i < 31; i++) { uint16_t t = s.t[r][i]; if (t == SOLID && snap[r][i] == SOLID) continue; n++; eq += t == snap[r][i]; if (kinds < 8) { bool h = false; for (int k = 0; k < kinds; k++) h |= seen[k] == t; if (!h) seen[kinds++] = t; } }
		if (n < 5 || kinds < 5) continue; if (eq * 100 >= n * 80) { if (rowSame[r] < 10) rowSame[r]++; } else rowSame[r] = 0;
	}
	int a = -1, e = -1; for (int r = 0; r < 9; r++) if (rowSame[r] >= 4) a = r; for (int r = 29; r > 20; r--) if (rowSame[r] >= 4) e = r;
	auto blank = [&](int r) { if (r < 0 || r > 29 || !s.rv[r]) return false; for (int i = 1; i < 31; i++) if (s.t[r][i] != SOLID || snap[r][i] != SOLID || !isBlack(pcol[s.p[r][i]])) return false; return true; };
	if (a >= 0) while (a < 10 && blank(a + 1)) a++;
	if (e >= 0) while (e > 20 && blank(e - 1)) e--;                     // 表示欄にくっついた黒い行も含める
	if (a >= 0) { int y1 = std::min(240, s.ry[a] + 8); if (hud[y1 - 1] < 12) { for (int y = 0; y < y1; y++) hud[y] = 200; learnHud(0, y1); } }
	if (e >= 0) { int y0 = s.ry[e]; if (hud[y0] < 12) { for (int y = y0; y < 240; y++) hud[y] = 200; learnHud(y0, 240); } }
}

// ---- 主人公らしい人物：押した向きに動く人物の集まり ----
void Map::player(uint32_t pad) {
	struct C { float x, y; int n; } cl[24]; int nc = 0; int8_t g[64]; int h = b->big ? 16 : 8;
	int xs[64], ys[64], n = 0; for (int i = 0; i < 64; i++) { int y = b->oam[i * 4] + 1; if (y < 236 && y > 4) { xs[n] = b->oam[i * 4 + 3]; ys[n] = y; g[n++] = -1; } }
	int stack[64]; for (int i = 0; i < n && nc < 24; i++) if (g[i] < 0) { int sp = 0, x0 = 999, x1 = -1, y0 = 999, y1 = -1, k = 0; stack[sp++] = i; g[i] = (int8_t)nc; while (sp) { int a = stack[--sp]; k++; x0 = std::min(x0, xs[a]); x1 = std::max(x1, xs[a] + 8); y0 = std::min(y0, ys[a]); y1 = std::max(y1, ys[a] + h); for (int j = 0; j < n; j++) if (g[j] < 0 && std::abs(xs[j] - xs[a]) <= 8 && std::abs(ys[j] - ys[a]) <= h) { g[j] = (int8_t)nc; stack[sp++] = j; } } cl[nc++] = {(x0 + x1) / 2.f, (y0 + y1) / 2.f, k}; }
	bool used[24] = {}; int dir = 0; static const uint32_t bit[4] = {1u << 7, 1u << 6, 1u << 5, 1u << 4}; for (int d = 0; d < 4; d++) { padF[d] = pad & bit[d] ? padF[d] + 1 : 0; if (padF[d] >= 3) dir |= 1 << d; }
	Track* bt = nullptr;
	for (auto& t : tr) if (t.on) {
		int bi = -1; float bd = 18; for (int i = 0; i < nc; i++) if (!used[i]) { float d = std::max(std::abs(cl[i].x - t.x), std::abs(cl[i].y - t.y)); if (d < bd) { bd = d; bi = i; } }
		if (bi < 0) { if (++t.miss > 8) t.on = false; continue; }
		used[bi] = true; t.miss = 0; float wx = px + cl[bi].x, wy = py + cl[bi].y, vx = wx - t.wx, vy = wy - t.wy; t.x = cl[bi].x; t.y = cl[bi].y; t.wx = wx; t.wy = wy;
		if (std::abs(vx) < 14 && std::abs(vy) < 14) {
			if (dir & 3) { float v = dir & 1 ? vx : -vx; t.score += v > .5f ? 2 : v < -.5f ? -3 : -.4f; } else if (dir & 12) { float v = dir & 4 ? vy : -vy; t.score += v > .5f ? 1.5f : v < -.5f ? -1 : -.2f; } else if (std::abs(vx) > 1) t.score -= 1;
			t.score = std::max(-20.f, std::min(60.f, t.score));
		}
	}
	for (int i = 0; i < nc; i++) if (!used[i]) for (auto& t : tr) if (!t.on) { t = Track(); t.on = true; t.x = cl[i].x; t.y = cl[i].y; t.wx = px + t.x; t.wy = py + t.y; if (pX >= 0 && std::abs(t.x - pX) < 24 && std::abs(t.y - pY) < 24) t.score = 9; break; }
	for (auto& t : tr) if (t.on && t.score >= 8 && (!bt || t.score > bt->score)) bt = &t;
	if (bt) { pX = (int)bt->x; pY = (int)bt->y; }
}

// ---- 1コマ ----
void Map::jumped() { haveReg = false; dark = 4; if (T && T->dwell >= 45) bad = 1; for (auto& t : tr) t.on = false; }
void Map::frame(const DsBg& bg, uint32_t pad) {
	b = &bg; f++; st.frames++; int X, Y; int oldX = regX, oldY = regY; for (int d = 0; d < 4; d++) if (pad >> (7 - d) & 1) padLast[d] = f;
	if (!analyze(X, Y)) { if (mainN < 0) { st.raster++; rasterF++; } else { dark++; st.dark++; } if (dark > 2) haveReg = false; return; }
	{ int y = 120; while (y < 239 && !inMain[y]) y++; bool blk = true; for (int i = 0; i < 16 && blk; i++) if (i % 4 || !i) blk = isBlack(b->line[y].pal[i]); if (blk) { dark++; st.dark++; if (dark > 2) haveReg = false; return; } }      // 色がぜんぶ黒＝暗転
	playF++; if (rasterF) rasterF -= f % 4 == 0;
	int dx = 0, dy = 0; bool jump = false, had = haveReg;
	if (haveReg) { dx = wrap(X - oldX, 256); dy = wrap(Y - oldY, 240); if (std::abs(dx) > 32 || std::abs(dy) > 32) jump = true; }
	regX = X; regY = Y; haveReg = true;
	if (!T) newT();
	int ox = px, oy = py;
	if (had && !jump) { px += dx; py += dy; } else { px = align(px, regX & 7); py = align(py, regY & 7); }
	int mv = std::abs(dx) + std::abs(dy); if (jump) mv = 0; travel += mv; if (T && !jump) { T->tx = std::min(9999, T->tx + std::abs(dx)); T->ty = std::min(9999, T->ty + std::abs(dy)); } if (mv) still = 0; else still++;
	bool cross = (px >> 3) != (ox >> 3) || (py >> 3) != (oy >> 3);
	T->dwell++; T->last = f; if (T->kind == 1) mapF++;
	bool bright = had && dark == 0;
	if (f & 1) player(pad);
	if (!(cross || f % 4 == 0 || bad || jump || !bright)) return;
	build();
	if (s.info < 12 && T->cells == 0) { T->dwell = 0; dark = 0; return; }      // ほとんど真っ黒な画面から紙を始めない
	Cmp c = cmp(*T, px, py); bool young = T->dwell < 60 && !T->moved;
	bool good = c.mism < 12 || c.ratio() >= .65f;
	if ((!good && bad % 3 == 0) || (good && c.mism != lastMism && mv == 0 && c.mism >= 12 && c.ratio() < .9f)) {
		if (near(px, py, good ? .97f : .85f, good) || (!good && (jump || !bright) && near(ox, oy, .85f, false))) { c = cmp(*T, px, py); good = true; }
	}
	lastMism = c.mism;
	// 1画面ごとの切り替え：絵がまとめて変わり，端にいた人物が反対の端に出た
	if (c.mism >= 40 && c.ratio() < .85f && calm.id == T->id && f - calm.f < 90 && still >= 4 && !link.bad) {
		int nx, ny; if (flipTo(calm, nx, ny) == 1) {
			bool others = false; for (auto& p : papers) others |= p.get() != T && p->kind == 1;      // ほかにも地図があるなら，そこへ出てきたのかもしれない．紙を閉じて，照合してから決める
			if (roomFree(calm, nx, ny) && !(others && T->dwell >= 45)) { flipHud(calm); if (T->kind == 0) T->kind = 1; px = nx; py = ny; st.flips++; calm.id = 0; bad = 0; dark = 0; job.on = false; freshUntil = f + 40; build(); write(); return; }
			bool go = roomFree(calm, nx, ny); prev = calm; int dx_ = nx - regX, dy_ = ny - regY; cut(); if (go && prev.id) { flipSeen = true; flipX = dx_; flipY = dy_; } else triedFlip = true; build(); write(); dark = 0; return;
		}
	}
	if (!good) {
		if (dark > 2) bad = std::max(bad, 5);
		if (young && !link.id) {                                             // まだ描いている途中の画面：はじめから書き直す
			uint16_t id = T->id; *T = Paper(); T->id = id; T->last = f; T->dwell = 1; event(3, id, 0, 0, 0); px = regX; py = regY; job.on = false; jobCells = 0; build(); write(); bad = 0; dark = 0; return;
		}
		if (++bad >= (jump ? 4 : 8)) { cut(); build(); if (s.info >= 12) write(); dark = 0; }
		return;
	}
	if (dark > 2 && T->kind != 2) freshUntil = 0;
	bad = 0; dark = 0;
	// 閉じた直後の画面が，前の紙の同じ所と合う（一時停止・道具の画面から戻った）なら，そのまま前の紙に戻る
	for (int k = 0; k < 2 && T->dwell <= 120 && !T->moved && !link.id && s.info >= 20; k++) { Prev v = k ? home : prev; Paper* o = v.id && v.id != T->id ? find(v.id) : nullptr; if (!o) continue;
		int nx = align(v.x, regX & 7), ny = align(v.y, regY & 7); Cmp q = cmp(*o, nx, ny);
		if (q.info() >= 60 && q.ratio() >= .92f && q.known >= 200) { Paper* n = T; T = nullptr; drop(n, true); T = o; px = nx; py = ny; link = v.link.id && find(v.link.id) ? v.link : Link(); prev.id = 0; st.resumes++; c = q; break; }
	}
	if (mv) { T->info += c.info(); T->bad += c.mism; }
	write();
	if (T->dwell >= 60 && travel && !T->moved) { if (T->cells > mainN / 8 * 33 + 90) T->moved = true; }
	if (T->moved && T->kind == 0) T->kind = 1;
	bool split = T->go > 90 && T->par * 2 > T->go;                // いくつもの帯が別々に動く場面は，1枚の地図にならない
	if (T->kind != 2 && (split || (T->info > 20000 && T->bad * 4 > T->info))) T->kind = 2; else if (T->kind == 2 && T->bad * 5 < T->info && !split) T->kind = T->moved ? 1 : 0;
	if (T->info > 400000) { T->info /= 2; T->bad /= 2; }
	if (c.mism < 20) {                                      // 切り替わる前の控え
		calm.id = T->id; calm.x = px; calm.y = py; calm.link = link; calm.f = f; calm.dwell = T->dwell; calm.gap = calm.f0 ? (int)(f - calm.f0) : 0; calm.f0 = f; memcpy(calm.old, calm.oam, 256); memcpy(calm.oam, b->oam, 256); calm.pad = 0; for (int d = 0; d < 4; d++) if (padLast[d] && f - padLast[d] < 20) calm.pad |= 1u << d;
		if (still) { memcpy(snap, s.t, sizeof snap); for (int r = 0; r < 30; r++) snapY[r] = (int16_t)(s.rv[r] ? s.ry[r] : -1); snapOk = true; }
	}
	check_link();
	if (!triedFlip && T->dwell >= 8 && T->dwell < 240 && prev.id && !link.id) { if (tryFlip()) return; if (T->dwell >= 50 && !flipSeen) triedFlip = true; }
	if (job.on) stepJob(); else if (!link.id && c.mism < 40 && T->dwell >= 12 && T->cells >= jobCells + 300) startJob();
}

int Map::verdict() const { if (playF < 3600) return mapF > 600 ? 1 : 0; if (rasterF > playF / 2) return 3; return mapF > 300 && mapF * 30 > playF ? 1 : 2; }
size_t Map::memory() const { size_t n = tdata.capacity() + thash.capacity() * 2 + talias.capacity() * 2 + pcol.capacity() * 4 + out.capacity(); for (auto& p : papers) n += p->ch.size() * (sizeof(Chunk) + 48); return n; }

bool Map::command(int op, int id) {
	if (op == 1) { Paper* p = find((uint16_t)id); if (!p) return false; drop(p, true); return true; }
	if (op == 2) { while (!papers.empty()) drop(papers.back().get(), true); return true; }
	return false;
}

// ---- 下画面へ：変わった所だけを詰めて渡す（形は README.md） ----
struct W { std::vector<uint8_t>& o; void u8(int v) { o.push_back((uint8_t)v); } void u16(int v) { u8(v); u8(v >> 8); } void u32(uint32_t v) { u16((int)(v & 0xFFFF)); u16((int)(v >> 16)); } };
const std::vector<uint8_t>& Map::poll(bool full) {
	out.clear(); W w{out};
	if (full) { sentTile = 0; sentPal = 0; events.clear(); nEvents = 0; for (auto& q : merged) event(1, q.a, q.b, q.x, q.y); for (auto& p : papers) { p->dirty = true; for (auto& k : p->ch) for (int y = 0; y < 32; y++) { uint32_t m = 0; for (int x = 0; x < 32; x++) if (k.second->c[y * 32 + x].tile) m |= 1u << x; k.second->dirty[y] = m; } } }
	w.u8('A'); w.u8(1); w.u8(full); w.u8(verdict()); w.u32(f);
	w.u16(T ? T->id : 0); w.u8(T ? T->kind : 0); w.u8(mainN < 0 ? 2 : dark > 2 ? 1 : 0); w.u32((uint32_t)px); w.u32((uint32_t)py); w.u16(pX); w.u16(pY);
	int a = 240, e = 0; for (int y = 0; y < 240; y++) if (inMain[y] && hud[y] < 12) { a = std::min(a, y); e = y + 1; } w.u8(a); w.u8(e);
	w.u16(link.id); w.u32((uint32_t)link.ox); w.u32((uint32_t)link.oy);
	{ const Prev& h = T && T->kind == 1 && calm.id == T->id ? calm : home; w.u16(h.id); w.u32((uint32_t)h.x); w.u32((uint32_t)h.y); }      // いまの紙がまだ地図でないとき（戦闘・道具の画面など）に見せておく所
	int nt = std::min(ntile - sentTile, 1500); w.u16(sentTile); w.u16(nt); out.insert(out.end(), tdata.begin() + sentTile * 16, tdata.begin() + (sentTile + nt) * 16); sentTile += nt;
	int np = std::min((int)pcol.size() - sentPal, 2000); w.u16(sentPal); w.u16(np); for (int i = 0; i < np; i++) w.u32(pcol[sentPal + i]); sentPal += np;
	w.u16(nEvents); out.insert(out.end(), events.begin(), events.end()); events.clear(); nEvents = 0;
	w.u16((int)papers.size()); for (auto& p : papers) { w.u16(p->id); w.u8(p->kind); w.u8(0); w.u32(p->cells); w.u32(p->last); w.u16(p->x0); w.u16(p->y0); w.u16(p->x1); w.u16(p->y1); }
	size_t cnt = out.size(); w.u16(0); int runs = 0, left = 6000; bool more = sentTile < ntile || sentPal < (int)pcol.size();
	if (!more) for (int pass = 0; pass < 2 && left > 0; pass++) for (auto& p : papers) if (p->dirty && (pass == 1 || p.get() == T || p->id == link.id)) {
		bool rest = false;
		for (auto& k : p->ch) { int cx = ((int)(k.first & 0xFFFF) - 0x8000) * 32, cy = ((int)(k.first >> 16) - 0x8000) * 32; Chunk& c = *k.second;
			for (int y = 0; y < 32; y++) while (c.dirty[y]) {
				if (left <= 0 || runs >= 60000) { rest = true; break; }
				int x = __builtin_ctz(c.dirty[y]), n = 0; while (x + n < 32 && (c.dirty[y] >> (x + n) & 1)) { c.dirty[y] &= ~(1u << (x + n)); n++; }
				w.u16(p->id); w.u16(cx + x); w.u16(cy + y); w.u8(n); for (int i = 0; i < n; i++) { w.u16(c.c[y * 32 + x + i].tile); w.u16(c.c[y * 32 + x + i].pal); } runs++; left -= n;
			} }
		p->dirty = rest; if (rest) more = true;
	}
	out[cnt] = (uint8_t)runs; out[cnt + 1] = (uint8_t)(runs >> 8); w.u8(more);
	return out;
}

// ---- 保存：使っている絵と色だけを番号をふり直して書く ----
std::vector<uint8_t> Map::save() {
	if (T && link.id && !link.bad) if (Paper* a = find(link.id)) { Cmp c = cmpAll(*T, *a, link.ox, link.oy, 64); if (c.info() >= 100 && c.ratio() >= .9f) {      // 前の紙の続きとわかっている分は，つないでから書く
		Paper* o = T; Link l = link; merge(o, a, l.ox, l.oy); for (Prev* v : {&prev, &calm, &home}) if (v->id == o->id) { v->id = a->id; v->x += l.ox * 8; v->y += l.oy * 8; v->link = Link(); }
		T = a; link = Link(); px += l.ox * 8; py += l.oy * 8; drop(o, false); jobCells = T->cells; st.merges++; } }
	std::vector<uint8_t> o; W w{o}; std::vector<uint16_t> tm(ntile, 0), pm(pcol.size(), 0), tl, pl;
	for (auto& p : papers) if (p->kind == 1) for (auto& k : p->ch) for (auto& c : k.second->c) if (c.tile) { if (c.tile > 1 && !tm[c.tile]) { tl.push_back(c.tile); tm[c.tile] = (uint16_t)(tl.size() + 1); } if (!pm[c.pal] && pl.size() < 0x3FFF) { pl.push_back(c.pal); pm[c.pal] = (uint16_t)pl.size(); } }
	tm[1] = 1; w.u32(0x31504D41); w.u16(nextId); w.u32(f); o.insert(o.end(), hud, hud + 240);
	w.u16((int)tl.size()); for (uint16_t t : tl) o.insert(o.end(), tdata.begin() + t * 16, tdata.begin() + t * 16 + 16);
	w.u16((int)pl.size()); for (uint16_t p : pl) w.u32(pcol[p]);
	int n = 0; for (auto& p : papers) n += p->kind == 1; w.u16(n);
	for (auto& p : papers) if (p->kind == 1) {
		w.u16(p->id); w.u32(p->last); w.u32(p->dwell); w.u16(p->tx); w.u16(p->ty); w.u16((int)p->ch.size());
		for (auto& k : p->ch) { w.u32(k.first); const Cell* c = k.second->c;
			for (int i = 0; i < 1024;) { int m = 1; while (i + m < 1024 && m < 255 && c[i + m].tile == c[i].tile && c[i + m].pal == c[i].pal && ((c[i + m].fl ^ c[i].fl) & 3) == 0) m++; w.u8(m); w.u16(c[i].tile ? tm[c[i].tile] : 0); if (c[i].tile) w.u16(pm[c[i].pal] | (c[i].fl & 3) << 14); i += m; } }
	}
	w.u16((int)merged.size()); for (auto& q : merged) { w.u16(q.a); w.u16(q.b); w.u32((uint32_t)q.x); w.u32((uint32_t)q.y); }
	w.u32(mapF); w.u32(playF); w.u32(0x444E4541); return o;
}
bool Map::load(const uint8_t* d, size_t n) {
	size_t p = 0; bool ok = true; auto u8 = [&]() -> uint32_t { if (p >= n) { ok = false; return 0; } return d[p++]; }; auto u16 = [&] { uint32_t v = u8(); return v | u8() << 8; }; auto u32 = [&] { uint32_t v = u16(); return v | u16() << 16; };
	if (n < 260 || u32() != 0x31504D41) return false;
	Map m; m.nextId = (uint16_t)u16(); m.f = u32(); if (p + 240 > n) return false; memcpy(m.hud, d + p, 240); p += 240;
	uint32_t nt = u16(); if (p + nt * 16 > n) return false; std::vector<uint16_t> tm(nt + 2, 0); tm[1] = 1; for (uint32_t i = 0; i < nt; i++, p += 16) tm[i + 2] = m.tile(d + p, d + p + 8, 1);
	uint32_t np = u16(); if (p + np * 4 > n) return false; std::vector<uint16_t> pm(np + 1, 0); for (uint32_t i = 0; i < np; i++) pm[i + 1] = m.palette(u32());
	uint32_t k = u16(), total = 0; std::unordered_set<uint16_t> ids; if (k > (uint32_t)MAX_PAPER + 1) return false;
	for (uint32_t i = 0; i < k && ok; i++) {
		m.papers.emplace_back(new Paper()); Paper& q = *m.papers.back(); q.id = (uint16_t)u16(); if (!q.id || !ids.insert(q.id).second) return false; q.kind = 1; q.moved = true; q.last = u32(); q.dwell = u32(); q.tx = (int)u16(); q.ty = (int)u16(); uint32_t c = u16(); if ((total += c) > (uint32_t)MAX_CHUNK + MAX_PAPER_CHUNK) return false;
		for (uint32_t j = 0; j < c && ok; j++) { uint32_t key = u32(); int cx = (int)(key & 0xFFFF) - 0x8000, cy = (int)(key >> 16) - 0x8000; Chunk* ch = q.chunk(cx, cy, true); if (!ch) return false;
			for (int x = 0; x < 1024 && ok;) { int r = (int)u8(); if (!r) return false; uint32_t t = u16(), pl = t ? u16() : 0; if (t >= tm.size() || (pl & 0x3FFF) >= pm.size()) return false;
				for (; r-- && x < 1024; x++) if (t) { Cell& e = ch->c[x]; e.tile = tm[t]; e.pal = pm[pl & 0x3FFF]; e.fl = (uint8_t)(pl >> 14); q.cells++; int X = cx * 32 + (x & 31), Y = cy * 32 + (x >> 5); q.x0 = std::min(q.x0, X); q.y0 = std::min(q.y0, Y); q.x1 = std::max(q.x1, X); q.y1 = std::max(q.y1, Y); } } }
	}
	for (uint32_t i = 0, c = u16(); i < c && ok && i < 200; i++) { Merged q; q.a = (uint16_t)u16(); q.b = (uint16_t)u16(); q.x = (int)u32(); q.y = (int)u32(); m.merged.push_back(q); }
	m.mapF = u32(); m.playF = u32(); if (!ok || u32() != 0x444E4541 || p != n) return false; for (uint16_t i : ids) if (i >= m.nextId) m.nextId = (uint16_t)(i + 1);
	*this = std::move(m); return true;
}
}  // namespace automap

using automap::Map;
extern "C" {
void* am_new() { return new Map(); }
void am_free(void* m) { delete (Map*)m; }
void am_frame(void* m, const DsBg* b, uint32_t pad) { ((Map*)m)->frame(*b, pad); }
void am_jumped(void* m) { ((Map*)m)->jumped(); }
const uint8_t* am_poll(void* m, int full, int* n) { auto& v = ((Map*)m)->poll(full); *n = (int)v.size(); return v.data(); }
int am_save(void* m, uint8_t* out, int cap) { auto v = ((Map*)m)->save(); if (out && (int)v.size() <= cap) memcpy(out, v.data(), v.size()); return (int)v.size(); }
int am_load(void* m, const uint8_t* d, int n) { return ((Map*)m)->load(d, (size_t)n); }
int am_command(void* m, int op, int id) { return ((Map*)m)->command(op, id); }
void am_stat(void* m, uint32_t* o) { Map* a = (Map*)m; memcpy(o, &a->st, sizeof a->st); o[12] = (uint32_t)a->memory(); o[13] = (uint32_t)a->verdict(); }
}
