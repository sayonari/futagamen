/* スーパーメトロイド：ROM と本体のメモリから，エリアの地図・部屋の本物の絵・道具の絵・アイテムの場所を，その場で作る（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready                 … 表を読み終えたか（部屋の絵は，あとから少しずつ）
 *   LV.rooms[番号]           … {area, x, y, w, h, tiles 絵の組, lv 面のデータ, items:[…], doors:[…]}
 *   LV.items                 … [{id, k 種類, area, x, y（地図のマス．小数）, room, bx, by}]
 *   LV.cell(area, x, y)      … その地図のマスの本物の絵 [canvas, 左, 上]（1マス 128 点．まだなら null）
 *   LV.tile(area, x, y)      … ゲームの地図の絵 8×8（線だけの canvas）
 *   LV.known(area, x, y)     … 2 行った／1 地図の部屋で分かった／0 知らない　（ゲームの地図と同じ）
 *   LV.icon(k)               … 道具の絵 16×16（種類は KIND の順）
 *   LV.live                  … いまの部屋 {c 全体の絵（1/2 の細かさ）, w, h, hid:[隠れたブロック]} */
window.LV = (function () {
  "use strict";
  var L = { ready: false, on: false, rooms: {}, items: [], grid: [], live: null, progress: 0 }, R = null, got = 0, fly = 0, order = [];
  function pc(a) { return (a >> 16 & 0x7F) << 15 | a & 0x7FFF; }
  function u16(o) { return R[o] | R[o + 1] << 8; }
  function u24(o) { return R[o] | R[o + 1] << 8 | R[o + 2] << 16; }
  function rgb(w) { var r = w & 31, g = w >> 5 & 31, b = w >> 10 & 31; return (0xFF000000 | (b << 3 | b >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; }
  function lz(a) {
    var i = pc(a), o = new Uint8Array(0x12000), n = 0, c, k, z, j, p, x; for (;;) {
      c = R[i++]; if (c === 255 || c === undefined || n > 0x11000) return o.subarray(0, n); k = c >> 5; if (k === 7) { k = c >> 2 & 7; z = ((c & 3) << 8 | R[i++]) + 1; } else z = (c & 31) + 1;
      if (k === 0) for (j = 0; j < z; j++) o[n++] = R[i++]; else if (k === 1) { for (j = 0; j < z; j++) o[n++] = R[i]; i++; } else if (k === 2) { for (j = 0; j < z; j++) o[n++] = R[i + (j & 1)]; i += 2; } else if (k === 3) { for (j = 0; j < z; j++) o[n++] = R[i] + j; i++; }
      else { if (k < 6) { p = R[i] | R[i + 1] << 8; i += 2; } else p = n - R[i++]; x = k & 1 ? 255 : 0; for (j = 0; j < z; j++) o[n++] = o[p + j] ^ x; }
    }
  }
  function px(d, o) { var t = new Uint8Array(64), y, x; for (y = 0; y < 8; y++) { var a = d[o + y * 2], b = d[o + y * 2 + 1], c = d[o + 16 + y * 2], e = d[o + 17 + y * 2]; for (x = 0; x < 8; x++) t[y * 8 + x] = (a >> (7 - x) & 1) | (b >> (7 - x) & 1) << 1 | (c >> (7 - x) & 1) << 2 | (e >> (7 - x) & 1) << 3; } return t; }
  // ---- 部屋をたどって全部見つける（扉の先を順に） ----
  var KIND = L.KIND = ["etank", "missile", "super", "power", "bomb", "charge", "ice", "hijump", "speed", "wave", "spazer", "spring", "varia", "gravity", "xray", "plasma", "grapple", "space", "screw", "morph", "reserve"];
  var CAP = {}; [[0xC842, "grey"], [0xC85A, "yellow"], [0xC872, "green"], [0xC88A, "red"]].forEach(function (c) { for (var i = 0; i < 4; i++) CAP[c[0] + i * 6] = [c[1], i]; });      // 向き 0 左むき（右の壁） 1 右むき 2 上むき 3 下むき
  function header(r) {
    var o = pc(0x8F0000 | r), q = { id: r, area: R[o + 1], x: R[o + 2], y: R[o + 3], w: R[o + 4], h: R[o + 5], items: [], caps: [], out: [] }, dp = u16(o + 9), p = o + 11, st = [], c, d, k; if (q.area > 6 || !q.w || !q.h || q.w > 16 || q.h > 16) return null;
    for (k = 0; k < 9; k++) { c = u16(p); if (c === 0xE5E6) { st.push(p + 2); break; } if (c === 0xE612 || c === 0xE629) { st.push(pc(0x8F0000 | u16(p + 3))); p += 5; } else if (c === 0xE5EB) { st.push(pc(0x8F0000 | u16(p + 4))); p += 6; } else { st.push(pc(0x8F0000 | u16(p + 2))); p += 4; } }
    q.st = st; var s = st[st.length - 1]; q.lv = u24(s); q.tiles = R[s + 3]; d = pc(0x8F0000 | dp); for (k = 0; k < 20; k++, d += 2) { var a = u16(d); if (a < 0x8000) break; var t = u16(pc(0x830000 | a)); if (t < 0x8000) continue; if (t < 0x91F8 || t > 0xDFFF) break; q.out.push(t); }
    var seen = {}; st.forEach(function (s) { var m = u16(s + 20), t; if (m < 0x8000) return; for (m = pc(0x8F0000 | m); (t = u16(m)); m += 6) { var bx = R[m + 2], by = R[m + 3], arg = u16(m + 4); if (t >= 0xEED7 && t <= 0xEFCF) { if (!seen[arg]) { seen[arg] = 1; q.items.push({ id: arg, k: (t - 0xEED7 >> 2) % 21, hid: t >= 0xEF7F, area: q.area, room: r, bx: bx, by: by, x: q.x + bx / 16, y: q.y + by / 16 }); } } else if (CAP[t] && s === st[st.length - 1]) q.caps.push({ c: CAP[t][0], d: CAP[t][1], bit: arg & 255, bx: bx, by: by }); } }); return q;
  }
  function setup() {
    var q = [0x91F8, 0xDF45], i, a; while (q.length) { var r = q.pop(); if (L.rooms[r]) continue; var h = header(r); if (!h) continue; L.rooms[r] = h; q = q.concat(h.out); }
    var seen = {}; for (i = 0; i < 7; i++) L.grid.push({}); for (r in L.rooms) { var m = L.rooms[r]; m.items.forEach(function (t) { if (!seen[t.id]) { seen[t.id] = 1; L.items.push(t); } }); for (var y = 0; y < m.h; y++) for (var x = 0; x < m.w; x++) { var k = (m.y + y) * 64 + m.x + x, g = L.grid[m.area]; (g[k] || (g[k] = [])).push(m); } }
    L.items.sort(function (a, b) { return a.id - b.id; }); for (i = 0; i < 7; i++) { a = pc(u24(pc(0x82964A) + i * 3)); L.maps.push(R.subarray(a, a + 0x1000)); a = pc(0x820000 | u16(pc(0x829717) + i * 2)); L.stn.push(R.subarray(a, a + 0x100)); }
    fonts(); L.ready = true;
  }
  L.maps = []; L.stn = [];
  // ---- 字と小さな絵 ----
  var PP = [], cre = null, cret = null;
  function fonts() {
    var i, b = pc(0xB68000), f = VR.pic(128, 24), one = new Uint32Array(16), ch = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.?!%"; one[1] = 0xFFFFFFFF; for (i = 0; i < 256; i++) PP.push(rgb(u16(pc(0xB6F000) + i * 2)));
    var at = function (c) { var n = "0123456789".indexOf(c); if (n >= 0) return 4 + n; n = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(c); if (n >= 0) return 0x30 + n; return { ".": 0x4A, "?": 0x4B, "!": 0x4C, "%": 2 }[c]; }, rows = ["", "", ""];
    for (i = 0; i < ch.length; i++) { var t = px(R, b + at(ch[i]) * 32), k; for (k = 0; k < 64; k++) if (t[k]) { var v = t[k]; if (v !== 0) f.px[((i >> 4) * 8 + (k >> 3)) * 128 + (i & 15) * 8 + (k & 7)] = 0xFF000000 | (PP[32 + v] & 0xFFFFFF); } rows[i >> 4] += ch[i]; }
    for (i = 0; i < f.px.length; i++) { var c = f.px[i]; f.px[i] = (c & 255) > 0xE0 && (c >> 8 & 255) > 0xE0 ? 0xFFFFFFFF : 0; } DS.font(f.done(), { rows: rows, daku: "none" });
  }
  var ic = {}; L.icon = function (k) {
    if (!L.ready) return null; if (typeof k === "string") k = KIND.indexOf(k); if (ic[k]) return ic[k]; var p = VR.pic(16, 16), pal, j, z; if (!cre) base(); var set = tset(6), row = { 6: 3, 9: 2, 15: 1, 14: 1 }[k] || 0;
    if (k < 4) { var b = set.block(0x4A + k * 2); for (j = 0; j < 256; j++) p.px[j] = b.full[j]; return (ic[k] = p.done()); }
    var o = pc(0x898000 + [0, 11, 12, 4, 10, 13, 15, 2, 3, 1, 9, 14, 8, 6, 5, 7, 16][k - 4] * 0x100); pal = set.pal; for (j = 0; j < 4; j++) { var t = px(R, o + j * 32); for (z = 0; z < 64; z++) if (t[z]) p.px[((j >> 1) * 8 + (z >> 3)) * 16 + (j & 1) * 8 + (z & 7)] = pal[row * 16 + t[z]]; } return (ic[k] = p.done());
  };
  var mt = {}; L.tile = function (area, x, y, col) {
    var o = ((x >> 5) * 0x800 + y * 64 + (x & 31) * 2), m = L.maps[area]; if (!m) return null; var e = m[o] | m[o + 1] << 8, n = e & 0x3FF, id = n + (e & 0xC000) + col; if (n === 0x1F) return null; if (mt[id] !== undefined) return mt[id];
    var t = px(R, pc(0xB68000) + n * 32), p = VR.pic(8, 8), i, any = false, C = { fill: [0, 0, 0xFFFFF0C0, 0xFF2020FF], know: [0, 0xFFA04828, 0xFFFFC890, 0xFF2020FF], pink: [0, 0xFF9030F0, 0xFFFFFFC8, 0xFF2020FF] }[col]; for (i = 0; i < 64; i++) { var v = t[(e & 0x8000 ? 56 - (i & 56) : i & 56) + (e & 0x4000 ? 7 - (i & 7) : i & 7)]; if (v) any = true; if (v && v < 4 && C[v]) p.px[i] = C[v]; } return (mt[id] = any ? p.done() : null);
  };
  L.has = function (area, x, y) { var o = ((x >> 5) * 0x800 + y * 64 + (x & 31) * 2), m = L.maps[area]; return !!m && ((m[o] | m[o + 1] << 8) & 0x3FF) !== 0x1F; };
  // ---- 部屋の絵 ----
  var sets = {}; function base() { cre = lz(0xB98000); cret = lz(0xB9A09D); }
  function tset(n) {
    if (sets[n]) return sets[n]; if (!cre) base(); var o = pc(0x8F0000 | u16(pc(0x8FE7A7) + n * 2)), tt = lz(u24(o)), tl = lz(u24(o + 3)), pl = lz(u24(o + 6)), pal = new Uint32Array(128), v = new Uint8Array(0x8000), i, bl = {}; v.set(cre.subarray(0, 0x3000), 0x5000); v.set(tl.subarray(0, 0x8000)); for (i = 0; i < 128; i++) pal[i] = rgb(pl[i * 2] | pl[i * 2 + 1] << 8);
    var tab = new Uint8Array(0x2000); tab.set(cret.subarray(0, 0x800)); tab.set(tt.subarray(0, 0x1800), 0x800);
    return (sets[n] = { pal: pal, plain: n > 16 && n < 21, block: function (b) {      // full＝16×16，half＝8×8（2×2 の平均．絵の無い点は 0）
      if (bl[b]) return bl[b]; var f = new Uint32Array(256), h = new Uint32Array(64), j, z, y, x; for (j = 0; j < 4; j++) { var e = tab[b * 8 + j * 2] | tab[b * 8 + j * 2 + 1] << 8, t = px(v, (e & 1023) * 32), q = (e >> 10 & 7) * 16; for (z = 0; z < 64; z++) { var c = t[(e & 0x8000 ? 56 - (z & 56) : z & 56) + (e & 0x4000 ? 7 - (z & 7) : z & 7)]; if (c) f[((j >> 1) * 8 + (z >> 3)) * 16 + (j & 1) * 8 + (z & 7)] = pal[q + c]; } }
      for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) { var r = 0, g = 0, u = 0, n = 0; for (j = 0; j < 4; j++) { var w = f[(y * 2 + (j >> 1)) * 16 + x * 2 + (j & 1)]; if (w) { n++; r += w & 255; g += w >> 8 & 255; u += w >> 16 & 255; } } if (n > 1) { var up = function (s) { return Math.min(255, 30 + s / n * 1.45 | 0); }; h[y * 8 + x] = (0xFF000000 | up(u) << 16 | up(g) << 8 | up(r)) >>> 0; } }
      return (bl[b] = { full: f, half: h }); } });
  }
  var AIR = L.AIR = [0xFF7A4E34, 0xFF54682C, 0xFF34348C, 0xFF5C5A34, 0xFF84542E, 0xFF5C5048, 0xFF6C5C4C];      // エリアごとの空気の色（ABGR）
  function paint(q, get) {      // get(i)＝マス i の値．全体を 1/2 の細かさで
    var W = q.w * 16, H = q.h * 16, p = VR.pic(W * 8, H * 8), s = tset(q.tiles), air = AIR[q.area], x, y, k, solid = 0xFF301C20; p.px.fill(air); for (y = 0; y < H; y++) for (x = 0; x < W; x++) one(p, s, get(y * W + x), x, y, W, air); return p;
  }
  function one(p, s, e, x, y, W, air) { if (s.plain) return flat(p, e, x, y, W, air); var t = s.block(e & 1023).half, k, o = y * 8 * W * 8 + x * 8, ty = e >> 12, bg = ty === 0 || ty === 1 || ty === 4 || ty === 2 || ty === 3 || ty === 5 || ty === 13 ? air : 0xFF38222C; for (k = 0; k < 64; k++) { var v = t[(e & 0x800 ? 56 - (k & 56) : k & 56) + (e & 0x400 ? 7 - (k & 7) : k & 7)]; p.px[o + (k >> 3) * W * 8 + (k & 7)] = v && (v & 0xFFFFFF) !== 0x1E1E1E ? v : bg; } }
  // 回る仕掛けのある部屋（コロニーの一部）は絵の持ち方が違うので，形だけを描く
  function flat(p, e, x, y, W, air) { var ty = e >> 12, sol = ty >= 8 && ty !== 13, o = y * 8 * W * 8 + x * 8, k; for (k = 0; k < 64; k++) p.px[o + (k >> 3) * W * 8 + (k & 7)] = !sol ? air : (k & 7) === 0 || k < 8 ? 0xFFE8B070 : (k & 7) === 7 || k > 55 ? 0xFF703818 : 0xFFB06834; }
  var pics = {}, lru = [];
  function make(q) { var d = lz(q.lv), n = q.w * q.h * 256, p; if (d.length < n * 2 + 2) return (pics[q.id] = { none: true, open: [] }); p = paint(q, function (i) { return d[2 + i * 2] | d[3 + i * 2] << 8; }); var open = [], x, y, k, j; for (y = 0; y < q.h; y++) for (x = 0; x < q.w; x++) { k = 0; for (j = 0; j < 256; j++) if (d[3 + ((y * 16 + (j >> 4)) * q.w * 16 + x * 16 + (j & 15)) * 2] >> 4 < 8) k++; open.push(k); } pics[q.id] = { c: p.done(), open: open }; lru.push(q.id); while (lru.length > 110) { var z = lru.shift(); if (L.rooms[z].area !== q.area) delete pics[z]; else lru.push(z); if (lru.length < 180) break; } return pics[q.id]; }
  var budget = 0; L.frame = function () { budget = 24; };
  L.cell = function (area, x, y) {
    var l = L.grid[area][y * 64 + x - 64], best = null, bo = -1, i; if (!l || got < 96) return null; for (i = 0; i < l.length; i++) { var q = l[i], p = pics[q.id]; if (!p) { if (budget <= 0) return null; var t = Date.now(); p = make(q); budget -= Date.now() - t + 1; L.ver++; } if (p.none) continue; var k = (y - 1 - q.y) * q.w + x - q.x; if (p.open[k] > bo) { bo = p.open[k]; best = [p.c, (x - q.x) * 128, (y - 1 - q.y) * 128]; } } return best;
  };
  L.ver = 0;
  // ---- 記録 ----
  var saved = null, busy = false, age = 0;
  L.known = function (a, x, y) { var V = DS.V, b = (x & 32 ? 128 : 0) + (y & 31) * 4 + ((x & 31) >> 3), m = 0x80 >> (x & 7), e = L.on && a === V.area ? V.expl && V.expl[b] : saved ? saved[a * 256 + b] : 0; if (e & m) return 2; var s = a === V.area ? V.stn : V.stns ? V.stns[a] : 0; return s && L.stn[a][b] & m ? 1 : 0; };
  L.gotItem = function (i) { var f = DS.V.flags; return !!(f && f[0x50 + (i >> 3)] >> (i & 7) & 1); };
  L.gotDoor = function (i) { var f = DS.V.flags; return !!(f && f[0x90 + (i >> 3)] >> (i & 7) & 1); };
  L.boss = function (a, bit) { var f = DS.V.flags; return !!(f && f[8 + a] & bit); };
  // ---- いまの部屋 ----
  var lp = null, lk = 0, lb = false, lage = 0, last = null; L.wantRoom = false;
  function liveRoom() {
    var V = DS.V, q = L.rooms[V.room]; if (lb || !q || !V.bw || V.bw !== q.w * 16 || got < 96) return; lb = true; var n = q.w * q.h * 256, key = V.room + ":" + V.rst;
    VR.many([[0x7F0002, n * 2], [0x7F6402, n]], function (a) {
      lb = false; if (!a || V.room !== q.id || V.state !== 8) return; var d = a[0], bts = a[1], s, i, ch = false; if (lk !== key || !lp) { var t = R[pc(0x8F0000 | V.rst) + 3], qq = Object.assign({}, q, { tiles: t < 29 ? t : q.tiles }); lp = paint(qq, function (i) { return d[i * 2] | d[i * 2 + 1] << 8; }); lp.q = qq; lk = key; last = d; ch = true; }
      else { s = tset(lp.q.tiles); for (i = 0; i < n; i++) { if (d[i * 2] !== last[i * 2] || d[i * 2 + 1] !== last[i * 2 + 1]) { one(lp, s, d[i * 2] | d[i * 2 + 1] << 8, i % (q.w * 16), i / (q.w * 16) | 0, q.w * 16, AIR[q.area]); ch = true; } } last = d; }
      var hid = [], W = q.w * 16; for (i = 0; i < n; i++) { var ty = d[i * 2 + 1] >> 4, b = bts[i], k = ""; if (ty === 15) k = "b"; else if (ty === 12 && b < 0x10) k = b === 8 || b === 9 ? "p" : b === 10 || b === 11 ? "s" : "x"; else if (ty === 11) k = b === 14 || b === 15 || b === 0x84 || b === 0x85 ? "d" : b < 8 ? "c" : ""; else if (ty === 14 && b < 3) k = "g"; if (k) hid.push([i % W, i / W | 0, k]); }
      L.live = { room: q.id, c: ch ? lp.done() : L.live ? L.live.c : lp.done(), w: q.w, h: q.h, hid: hid, q: q };
    });
  }
  // ---- 値が届くたび ----
  L.tick = function (V, first) {
    if (first) { saved = null; age = 0; L.live = null; lp = null; } if (!R) { R = new Uint8Array(0x300000); for (var i = 0; i < 96; i++) order.push(i); }
    for (var left = 8; left > 0 && order.length && fly < 8; left--) (function (n) { fly++; DS.read((n | 0x80) << 16 | 0x8000, 0x8000, function (b) { fly--; if (!b) { order.push(n); return; } R.set(b, n * 0x8000); L.progress = ++got / 96; if (got === 96) setup(); }); })(order.shift());
    var s = V.state; L.on = s >= 7 && s <= 0x1B; if (!L.on) { L.live = null; return; } if (!busy && age-- <= 0) { busy = true; age = 10; DS.read(0x7ECD52, 0x700, function (b) { busy = false; if (b) saved = b; }); }
    if (L.live && L.live.room !== V.room) L.live = null; if (L.ready && s === 8 && L.wantRoom && (!L.live || lage-- <= 0)) { lage = 5; liveRoom(); }
  };
  L.redrawLive = function () { lp = null; };
  return L;
})();
