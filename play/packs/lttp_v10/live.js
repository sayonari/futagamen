/* 神々のトライフォース：遊んでいる ROM と本体のメモリから，地図・絵・表をその場で作る（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready             … ROM を読み終え，表と小さな絵ができたか
 *   LV.icon(k, v)        … 道具の絵 16×16（k＝ゲームの道具の表の番号，v＝段階）
 *   LV.pic.xxx           … link fairy heart chest key bigkey map compass crystal pend0〜2 rupee
 *   LV.world(w)          … 世界の地図 {c 2048 の絵, s 小さい絵, n できた区画の数(64)}　w＝0 光，1 闇
 *   LV.shape(room)       … 迷宮の部屋の形 16×16（まわりが透明の絵）
 *   LV.floors(d)         … 迷宮 d の階の並び [{f 階, rooms:[25 個．0x0F＝なし]}]（上の階から）
 *   LV.chests(room)      … その部屋の宝箱 [{big, item, bit}]
 *   LV.flags(room)       … 部屋の記録（いまいる部屋は最新の値）　LV.ow(区画) … 地上の記録
 *   LV.photo(room)       … 部屋の写真 96×96（入った部屋だけ） */
window.LV = (function () {
  "use strict";
  var L = { ready: false, pic: {}, on: false, hud: null }, R = null, got = 0, fly = 0, order0 = [], worlds = [null, null], job = null;
  function u16(o) { return R[o] | R[o + 1] << 8; }
  function pc(l) { return (l >> 16 & 0x7F) << 15 | l & 0x7FFF; }
  function u24(o) { return R[o] | R[o + 1] << 8 | R[o + 2] << 16; }
  function rgb(w) { var r = w & 31, g = w >> 5 & 31, b = w >> 10 & 31; return (0xFF000000 | (b << 3 | b >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; }
  // ゲームの圧縮をほどく．be＝写す場所が上の桁から（地図），そうでなければ下の桁から（絵）
  function dec(i, be) {
    var o = new Uint8Array(0x4000), n = 0; for (;;) {
      var c = R[i++], k, z, j, p; if (c === 255 || c === undefined || n > 0x3800) return o.subarray(0, n); k = c >> 5;
      if (k === 7) { k = c >> 2 & 7; z = ((c & 3) << 8 | R[i++]) + 1; } else z = (c & 31) + 1;
      if (k === 0) for (j = 0; j < z; j++) o[n++] = R[i++]; else if (k === 1) { for (j = 0; j < z; j++) o[n++] = R[i]; i++; } else if (k === 2) { for (j = 0; j < z; j++) o[n++] = R[i + (j & 1)]; i += 2; }
      else if (k === 3) { for (j = 0; j < z; j++) o[n++] = R[i] + j; i++; } else { p = be ? R[i] << 8 | R[i + 1] : R[i] | R[i + 1] << 8; i += 2; for (j = 0; j < z; j++) o[n++] = o[p + j]; }
    }
  }
  function gfx(n) { return dec(pc(R[0x4FC0 + n] << 16 | R[0x509F + n] << 8 | R[0x517E + n])); }
  var sheets = {};      // 絵 64 枚（1点1バイトの色番号）
  function sheet(n) {
    if (sheets[n]) return sheets[n]; var q = gfx(n), t = new Uint8Array(4096), i, y, x; for (i = 0; i < 64; i++) for (y = 0; y < 8; y++) { var a = q[i * 24 + y * 2], b = q[i * 24 + y * 2 + 1], c = q[i * 24 + 16 + y]; for (x = 0; x < 8; x++) t[i * 64 + y * 8 + x] = (a >> (7 - x) & 1) | (b >> (7 - x) & 1) << 1 | (c >> (7 - x) & 1) << 2; }
    return (sheets[n] = t);
  }
  // 人物の絵：sheet n の i 番から w×h マス，色は ROM の o から 7 色
  function spr(n, i, w, h, o, flip) {
    var t = sheet(n), p = VR.pic(w * 8, h * 8), x, y; for (y = 0; y < h * 8; y++) for (x = 0; x < w * 8; x++) { var v = t[(i + (x >> 3) + (y >> 3) * 16) * 64 + (y & 7) * 8 + (x & 7)]; if (v) p.px[y * p.w + (flip ? p.w - 1 - x : x)] = typeof o === "number" ? rgb(u16(o + (v - 1) * 2)) : o[v]; }
    return p.done();
  }
  var h2 = null, hp = null;
  function hudTile(p, e, x, y) { VR.gb(p, h2, (e & 255) * 16, hp.subarray((e >> 10 & 7) * 4, (e >> 10 & 7) * 4 + 4), x, y, e & 0x4000, e & 0x8000, true); }
  // 道具の絵は黒い地ごと描かれているので，色のある点のまわり1点の黒だけを残して，ほかを透明にする
  function cut(p) { var a = p.px.slice(), x, y, i, j; for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) if (!(a[y * 16 + x] & 0xF8F8F8)) { var ok = false; for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) { var X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < 16 && Y < 16 && a[Y * 16 + X] & 0xF8F8F8) ok = true; } p.px[y * 16 + x] = ok ? 0xFF181008 : 0; } return p.done(); }
  var icons = {};
  L.icon = function (k, v) {      // k 0〜19 道具（弓…鏡），20 腕輪，21 くつ，22 水かき，23 真珠，25 剣，26 盾，27 服，28 びん，32 かけら
    if (!L.ready) return null; var id = k * 16 + v; if (icons[id]) return icons[id]; var a = 0x68000 | u16(0x6FAB3 + k * 2) & 0x7FFF, p = VR.pic(16, 16), j; for (j = 0; j < 4; j++) hudTile(p, u16(a + v * 8 + j * 2), (j & 1) * 8, (j >> 1) * 8); return (icons[id] = cut(p));
  };
  function raw(a) { var p = VR.pic(16, 16), j; for (j = 0; j < 4; j++) hudTile(p, u16(a + j * 2), (j & 1) * 8, (j >> 1) * 8); return cut(p); }
  function setup() {
    var a = gfx(113), b = gfx(114), i, f = VR.pic(128, 8), one = [0, 0, 0xFFFFFFFF, 0]; h2 = new Uint8Array(0x1000); h2.set(a.subarray(0, 0x800)); h2.set(b.subarray(0, 0x800), 0x800); hp = new Uint32Array(32); for (i = 0; i < 32; i++) hp[i] = rgb(u16(0xDD660 + i * 2));
    for (i = 0; i < 10; i++) VR.gb(f, h2, (0x90 + i) * 16, one, i * 8, 0, 0, 0, true); DS.font(f.done(), { rows: ["0123456789"], daku: "none" });
    var pal = [0]; for (i = 0; i < 15; i++) pal.push(rgb(u16(0xDD308 + i * 2))); L.pic.link = head(2, pal); L.pic.linkR = head(0, pal);
    var P = L.pic; P.heart = spr(207, 32, 2, 2, 0xDD228); P.crystal = spr(207, 5, 2, 2, 0xDD236); P.fairy = fairy(); P.chest = spr(208, 32, 2, 2, 0xDD308); P.key = spr(205, 46, 1, 2, 0xDD308); P.rupee = spr(207, 0, 1, 2, 0xDD218); P.compass = raw(0x6F8C1); P.bigkey = raw(0x6F8D1); P.map = raw(0x6F8D9);
    P.pend = [spr(208, 4, 2, 2, 0xDD228), spr(208, 4, 2, 2, 0xDD236), spr(208, 4, 2, 2, 0xDD218)];
    chestTab();
  }
  function head(t, pal) { var p = VR.pic(16, 16), d = R.subarray(0x80000, 0x81000), c = Uint32Array.from(pal), i; for (i = 0; i < 4; i++) VR.sfc(p, d, 0, t + (i & 1) + (i >> 1) * 16, 4, c, (i & 1) * 8, (i >> 1) * 8); return p.done(); }
  function fairy() { var a = spr(172, 14, 2, 4, 0xDD50A), b = spr(172, 14, 2, 4, 0xDD50A, true), c = DK.mk(24, 32), g = c.getContext("2d"); g.drawImage(a, 0, 0); g.drawImage(b, 8, 0); return c; }
  // ---- 持ち替え：ゲームが持ち替えたときに書く所を，同じコマにまとめて書く（左上の枠の絵も） ----
  L.equip = function (i, v, bottle) {
    var a = 0x68000 | u16(0x6FAB3 + i * 2) & 0x7FFF, w = [], k; if (bottle) w.push([0x7EF34F, bottle]); w.push([0x7E0202, i + 1], [0x7E0303, R[0x6FA35 + i + 1]]);
    [0x7EC74A, 0x7EC74B, 0x7EC74C, 0x7EC74D, 0x7EC78A, 0x7EC78B, 0x7EC78C, 0x7EC78D].forEach(function (d, n) { w.push([d, R[a + v * 8 + n]]); }); w.push([0x7E0016, 1]); DS.writes(w);
  };
  // ---- 宝箱の表 ----
  var chest = {}; function chestTab() { var b = R[0xE96E] === 0x32 && R[0xE970] === 0x24 ? 0xE96E : 0xE96C; for (var i = 0; i < 168; i++) { var o = b + i * 3, w = u16(o), r = w & 0x7FFF, l = chest[r] || (chest[r] = []); l.push({ big: !!(w & 0x8000), item: R[o + 2], bit: 0x10 << l.length }); } }
  L.chests = function (r) { return chest[r] || []; };
  // 部屋 → 地上の入口の場所 [区画, 横, 縦]（途中から始めたときの現在地に使う）
  L.door = function (room) { if (!L.ready) return null; for (var i = 0; i < 129; i++) if (u16(0x14577 + R[0xDBB73 + i] * 2) === room) { var a = u16(0xDB96F + i * 2), p = u16(0xDBA71 + i * 2); return [a, (p & 0x7F) >> 1, p >> 7]; } return null; };
  // ---- 迷宮の地図 ----
  L.floors = function (d, raw1) {
    var i = d >> 1, n = R[0x575E9 + d] >> 4, base = R[0x575E9 + d] & 15, p = 0x50000 | u16(0x57615 + d) & 0x7FFF, out = [], f, k; if (i > 13) return out; n = n + base;
    for (f = 0; f < n; f++) { var a = []; for (k = 0; k < 25; k++) a.push(R[p + f * 25 + k]); if (raw1 || a.some(function (r) { return r !== 15; })) out.unshift({ f: f - base, rooms: a }); } return out;
  };
  L.rooms = function (d) { var o = []; L.floors(d).forEach(function (f) { f.rooms.forEach(function (r) { if (r !== 15) o.push(r); }); }); return o; };
  function order1(d) { var o = [], f = L.floors(d), i; for (i = f.length - 1; i >= 0; i--) f[i].rooms.forEach(function (r) { if (r !== 15) o.push(r); }); return o; }
  var shapes = {}, SH = [212, 213, 214, 195];
  L.shape = function (d, room) {      // 部屋の床の形．四すみごとの 8×8 の絵から
    var key = d + ":" + room; if (shapes[key] !== undefined) return shapes[key]; var k = order1(d).indexOf(room); if (k < 0) return (shapes[key] = null);
    var t = R[(0x50000 | u16(0x57BF4 + d) & 0x7FFF) + k], q = [], i, x, y; for (i = 0; i < 4; i++) { var e = u16(0x57019 + t * 8 + i * 2), n = e & 0x3FF, p = VR.pic(8, 8), any = false; if (n > 0x300) { var s = sheet(SH[(n - 0x300) >> 6]); for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) { var v = s[(n & 63) * 64 + (e & 0x8000 ? 7 - y : y) * 8 + (e & 0x4000 ? 7 - x : x)]; if (v) { p.px[y * 8 + x] = 0xFFFFFFFF; any = true; } } } q.push(any ? p.done() : null); }
    return (shapes[key] = q);
  };
  // ---- 世界の地図：区画（512×512 点）を半分の細かさで描いて並べる ----
  var BIG = [0, 3, 5, 24, 27, 30, 48, 53], M32 = DS.tag === "v10" ? [0x18000, 0x1B3C0, 0x20000, 0x233C0] : [0x18000, 0x1B400, 0x20000, 0x23400];      // 1.0版だけ，あとの2つが $40 前
  function headOf(i) { var a = i & 63, k; for (k = 0; k < 8; k++) if (a === BIG[k] || a === BIG[k] + 1 || a === BIG[k] + 8 || a === BIG[k] + 9) return i & 64 | BIG[k]; return i; }
  function area(i, dst) {
    var h = headOf(i), dm = /^(3|5|7)$/.test(h & 63), mode = (dm ? 2 : 0) + (h >> 6 & 1), P = new Uint32Array(128), r, k, x, y, j; function put(d, s, n) { for (var z = 0; z < n; z++) P[d + z] = rgb(u16(s + z * 2)); }
    for (r = 0; r < 5; r++) put((2 + r) * 16 + 1, 0xDE6C8 + mode * 70 + r * 14, 7); var ps = 0x67E74 + R[0x7D1C + h] * 4, a = [R[ps], R[ps + 1], R[ps + 2]].map(function (v) { return v > 127 ? 0 : v; }); for (r = 0; r < 3; r++) { put((2 + r) * 16 + 9, 0xDE86C + a[0] * 42 + r * 14, 7); put((5 + r) * 16 + 9, 0xDE86C + a[1] * 42 + r * 14, 7); } put(113, 0xDE604 + a[2] * 14, 7);
    var back = rgb(h & 64 ? 0x2A32 : 0x2669), g = [], ax = 0x5DD7 + R[0x7C9C + h] * 4; for (k = 0; k < 8; k++) g.push(R[0x6073 + (32 + (h >> 6 & 1)) * 8 + k]); for (k = 0; k < 4; k++) if (R[ax + k]) g[3 + k] = R[ax + k]; g[7] = dm ? 0x5A : 0x5B; var S = g.map(sheet), hi = [8, 0, 0, 8, 8, 8, 0, 0];
    var lo = dec(pc(u24(0x17891 + i * 3)), true), up = dec(pc(u24(0x176B1 + i * 3)), true), cache = {}, W = 2048, ox = (i & 7) * 256, oy = (i >> 3 & 7) * 256;
    function tile16(n) {      // 16×16 を 8×8 に（2×2 点の平均）
      if (cache[n]) return cache[n]; var big = new Uint32Array(256), o = new Uint32Array(64), q, e, s, v, c, z, yy, xx; for (q = 0; q < 4; q++) { e = u16(0x78000 + n * 8 + q * 2); s = S[e >> 6 & 7]; c = (e & 63) * 64; for (yy = 0; yy < 8; yy++) for (xx = 0; xx < 8; xx++) { v = s[c + (e & 0x8000 ? 7 - yy : yy) * 8 + (e & 0x4000 ? 7 - xx : xx)]; big[((q >> 1) * 8 + yy) * 16 + (q & 1) * 8 + xx] = v ? P[(e >> 10 & 7) * 16 + v + hi[e >> 6 & 7]] : back; } }
      for (yy = 0; yy < 8; yy++) for (xx = 0; xx < 8; xx++) { z = yy * 32 + xx * 2; var A = big[z], B = big[z + 1], C = big[z + 16], D = big[z + 17]; o[yy * 8 + xx] = (0xFF000000 | ((A & 0xFF00FF) + (B & 0xFF00FF) + (C & 0xFF00FF) + (D & 0xFF00FF) >>> 2 & 0xFF00FF) | ((A >> 8 & 255) + (B >> 8 & 255) + (C >> 8 & 255) + (D >> 8 & 255) >> 2) << 8) >>> 0; } return (cache[n] = o);
    }
    var p = VR.pic(256, 256); for (k = 0; k < 256; k++) { var m = lo[k] | up[k] << 8, w = (m >> 2) * 6, s3 = m & 3; for (j = 0; j < 4; j++) { var b0 = M32[j] + w, hb = R[b0 + 4 + (s3 >> 1)], t = tile16(R[b0 + s3] | (s3 & 1 ? hb & 15 : hb >> 4) << 8), px = (k & 15) * 16 + (j & 1) * 8, py = (k >> 4) * 16 + (j >> 1) * 8; for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) p.px[(py + y) * 256 + px + x] = t[y * 8 + x]; } }
    dst.drawImage(p.done(), ox, oy);
  }
  // ゲームの地図（X ボタンの絵）を先に出しておく
  function quick(w) {
    var p = VR.pic(256, 256), pal = [], i, x, y; for (i = 0; i < 128; i++) pal.push(rgb(u16(0x55B39 + w * 256 + i * 2))); for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) { var t; if (w) t = R[0x55739 + y * 32 + x]; else { var X = x + 16, Y = y + 16; t = R[0x54739 + (Y > 31 ? 2048 : 0) + (X > 31 ? 1024 : 0) + (Y & 31) * 32 + (X & 31)]; } for (i = 0; i < 64; i++) p.px[(y * 8 + (i >> 3)) * 256 + x * 8 + (i & 7)] = pal[R[0xC4000 + t * 64 + i]]; }
    return p.done();
  }
  L.world = function (w) {
    if (!L.ready) return null; var o = worlds[w]; if (o) return o; o = worlds[w] = { n: 0, c: DK.mk(2048, 2048), s: DK.mk(1024, 1024), id: w }; var q = quick(w), g = o.c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(q, 0, 0, 2048, 2048); g = o.s.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(q, 0, 0, 1024, 1024); return o;
  };
  L.work = function (want) {      // 描くたびに少しずつ．want＝先に作る世界
    if (!L.ready) return; var o = worlds[want]; if (!o || o.n >= 64) { o = worlds[want ^ 1]; if (!o || o.n >= 64) return; } var t0 = Date.now(), first = true; while (o.n < 64 && (first || Date.now() - t0 < 24)) { first = false; var i = o.n; area(o.id * 64 + i, o.c.getContext("2d")); var g = o.s.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(o.c, (i & 7) * 256, (i >> 3) * 256, 256, 256, (i & 7) * 128, (i >> 3) * 128, 128, 128); o.n++; } o.v = (o.v || 0) + 1; L.ms = (L.ms || 0) + Date.now() - t0;
  };
  // ---- 記録 ----
  var sram = null, busy = false, age = 0;
  L.flags = function (r) { var V = DS.V; if (L.on && V.indoor && V.room === r) return (sram ? sram[r * 2] | sram[r * 2 + 1] << 8 : 0) | V.rflag >> 4 | V.quad & 15; return sram ? sram[r * 2] | sram[r * 2 + 1] << 8 : 0; };
  var walk = 0;      // この部屋に入ってから立った四すみ
  L.seen = function (r, cave) { var V = DS.V, here = L.on && V.indoor && V.room === r; return (cave ? 0 : L.flags(r) & 15) | (here ? walk : 0); };
  L.ow = function (a) { return sram ? sram[0x280 + a] : 0; };
  // ---- 部屋の写真 ----
  var photos = {}, order = [], stay = 0, last = -1, ph = false; L.live = null;
  L.photo = function (r) { return photos[r] ? photos[r].im : null; };
  L.loadPhotos = function () { var s = DS.load("lttp_room", []); s.forEach(function (q) { var im = new Image(); im.onload = function () { if (!photos[q[0]]) { photos[q[0]] = { im: im, u: q[1] }; order.push(q[0]); } }; im.src = q[1]; }); };
  function shoot(room, keep) {
    if (ph) return; ph = true; VR.many([[0x7E2000, 0x4000], [VR.VRAM + 0x4000, 0x8000], [0x7EC300, 256], [0x7E06E0, 12]], function (a) {
      ph = false; var V = DS.V; if (!a || V.room !== room || !V.indoor || V.mod !== 7 || V.sub) return; var pal = VR.rgb(a[2]), p = VR.pic(512, 512), b, k; p.px.fill(0xFF000000); for (k = 0; k < 128; k += 16) pal[k] = 0;
      for (b = 0; b < 2; b++) for (k = 0; k < 4096; k++) { var o = b * 0x2000 + k * 2, e = a[0][o] | a[0][o + 1] << 8; if ((e & 1023) * 32 + 32 <= 0x8000) VR.sfc(p, a[1], 0, e, 4, pal, (k & 63) * 8, (k >> 6) * 8); }
      var ch = []; for (k = 0; k < 6; k++) { var w = a[3][k * 2] | a[3][k * 2 + 1] << 8; if (!w) break; ch.push({ big: !!(w & 0x8000), x: (w & 0x7FFF) / 2 % 64 * 8, y: ((w & 0x7FFF) / 2 >> 6) * 8 }); }
      var c = p.done(); L.live = { room: room, c: c, chests: ch };
      if (keep) { var s = DK.mk(96, 96), g = s.getContext("2d"), m = DK.mk(192, 192), mg = m.getContext("2d"); mg.imageSmoothingEnabled = true; mg.drawImage(c, 0, 0, 192, 192); g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, 96, 96); var had = photos[room]; photos[room] = { im: s, u: "" }; try { photos[room].u = s.toDataURL("image/jpeg", 0.72); } catch (x) {} if (order.indexOf(room) < 0) order.push(room); if (!had) L.dirty = 30; }
    });
  }
  L.save = function () { try { DS.save("lttp_room", order.filter(function (r) { return photos[r] && photos[r].u; }).slice(-230).map(function (r) { return [r, photos[r].u]; })); } catch (e) {} };
  // ---- 値が届くたび ----
  L.tick = function (V, first) {
    if (first) { sram = null; age = 0; last = -1; L.live = null; }
    if (!R) { R = new Uint8Array(0x100000); for (var z = 0; z < 32; z++) order0.push(z); }
    for (var left = 4; left > 0 && order0.length && fly < 4; left--) (function (n) { fly++; DS.read(n << 16 | 0x8000, 0x8000, function (b) { fly--; if (!b) { order0.push(n); return; } R.set(b, n * 0x8000); if (++got === 32) { setup(); L.ready = true; } }); })(order0.shift());
    var m = V.mod; L.on = m >= 6 && m <= 0x13 || m === 0x15 || m === 0x16 || m === 0x18; if (!L.on) { L.live = null; last = -1; return; }
    if (!busy && age-- <= 0) { busy = true; age = 5; DS.read(0x7EF000, 0x300, function (b) { busy = false; if (b) sram = b; }); }
    if (V.indoor && V.mod === 7 && !V.sub) { if (V.room !== last) { last = V.room; stay = 0; walk = 0; L.live = null; } walk |= 8 >> ((V.lx >> 8 & 1) + (V.ly >> 8 & 1) * 2); if (++stay === 5 || stay > 5 && stay % 12 === 0) shoot(V.room, V.dung !== 255 && V.room < 256 && (stay === 5 || stay % 36 === 0)); } else if (!V.indoor) { last = -1; L.live = null; }
    if (L.dirty && --L.dirty === 0) L.save();
  };
  return L;
})();
