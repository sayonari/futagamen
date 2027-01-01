/* ロックマンX2・X3 共通の部品：ROM から，全ステージの地図・取れる物の場所・武器が与える傷の表・圧縮された絵を読む（素材のファイルは無い）．ROM の番地は data.js の CF
 *   LV.ready / LV.b(番地) / LV.w(番地) … 用意ができたか／ROM の 1 バイト・2 バイト（SNES の番地）
 *   LV.pack(n)                         … 圧縮の番号 n をほどいたバイト列　　LV.pal(番地) → 16 色（0 番は透明）
 *   LV.spr(絵, 色, [[dx, dy, 番号, 左右反転]…], 幅, 高さ) → canvas
 *   LV.map(st)                         … ステージの地図 {w, h, x0, y0, x1, y1, used(x, y), at(x, y) → 128×128 の絵か null（作っている途中）}
 *   LV.items(st)                       … [{t, x, y, bit}]（ROM の置き場所の表）　　LV.hit(行, 弾の種類) → 傷（0 は きかない） */
window.LV = (function () {
  "use strict";
  var L = { ready: false, got: 0, pic: {} }, C = window.CF, B = {}, need = null, fly = 0, left = 0, packs = {}, maps = {}, its = {}, budget = 0;
  L.b = function (a) { var b = B[a >> 16 & 0x7F]; return b ? b[a & 0x7FFF] : 0; }; L.w = function (a) { return L.b(a) | L.b(a + 1) << 8; }; L.l = function (a) { return L.w(a) | L.b(a + 2) << 16; };
  function nx(a) { return (a & 0xFFFF) === 0xFFFF ? (a & 0xFF0000) + 0x18000 : a + 1; }
  function rgb(w) { var r = w & 31, g = w >> 5 & 31, b = w >> 10 & 31; return (0xFF000000 | (b << 3 | b >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; }
  // ゲームの圧縮：8 個ごとの印．0 は生の 1 バイト，1 は「前に出た所から写す」
  L.pack = function (n) {
    if (packs[n]) return packs[n]; var a = L.l(C.packs + n * 5), size = L.w(C.packs + n * 5 + 3), out = new Uint8Array(size), z = 0, f, k, h, d, len;
    while (z < size) { f = L.b(a); a = nx(a); for (k = 7; k >= 0 && z < size; k--) { if (!(f >> k & 1)) { out[z++] = L.b(a); a = nx(a); } else { h = L.b(a); a = nx(a); d = (h & 3) << 8 | L.b(a); a = nx(a); for (len = h >> 2; len > 0 && z < size; len--) { out[z] = out[z - d]; z++; } if (!d) return (packs[n] = out); } } } return (packs[n] = out);
  };
  L.pal = function (a) { var p = new Uint32Array(16), i; for (i = 1; i < 16; i++) p[i] = rgb(L.w(a + i * 2)); return p; };
  L.spr = function (d, pl, list, w, h) { var p = VR.pic(w, h); list.forEach(function (q) { VR.sfc(p, d, 0, q[2] & 1023 | (q[3] & 1 ? 0x4000 : 0) | (q[3] & 2 ? 0x8000 : 0), 4, pl, q[0], q[1]); }); return p.done(); };
  // 圧縮の番号×1000＋絵の番号 か，ROM の番地（圧縮なし）を混ぜた立ち絵
  L.fig = function (f) { var p = VR.pic(f[1], f[2]), pl = L.pal(f[0] - 2); f[3].forEach(function (q) { var d, n = 0, i; if (q[2] < 0x80000) { d = L.pack(q[2] / 1000 | 0); n = q[2] % 1000; } else { d = new Uint8Array(32); for (i = 0; i < 32; i++) d[i] = L.b(q[2] + i); } VR.sfc(p, d, 0, n | (q[3] & 1 ? 0x4000 : 0) | (q[3] & 2 ? 0x8000 : 0), 4, pl, q[0], q[1]); }); return p.done(); };
  // 並びの表（16 ビット）から切り出す．pals＝8 組の色，off＝絵の番号のずれ
  L.cut = function (d, map, mw, pals, cx, cy, cw, ch, off, trim) { var p = VR.pic(cw * 8 - 2 * (trim || 0), ch * 8 - 2 * (trim || 0)), x, y; for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) { var o = ((cy + y) * mw + cx + x) * 2, e = map[o] | map[o + 1] << 8; VR.sfc(p, d, 0, (e & 0xC000) | (e & 1023) - off, 4, pals[e >> 10 & 7], x * 8 - (trim || 0), y * 8 - (trim || 0)); } return p.done(); };
  // ---- 取れる物 ----
  function raw(st) { var at = L.w(C.spawn + st * 2), bk = C.spawn & 0xFF0000, col = -1, out = [], n, w, p; function g() { var v = L.b(bk | at); at = at + 1 & 0xFFFF; return v; } for (n = 0; n < 400; n++) { w = g(); if (w === col) break; col = w; do { p = [g(), g(), g(), g(), g(), g(), g()]; out.push({ k: p[0] & 15, t: p[3], p: p[4], x: p[5] | (p[6] & 31) << 8, y: p[1] | p[2] << 8 }); } while (!(p[6] & 0x80) && out.length < 600); } return out; }
  L.items = function (st) { if (its[st]) return its[st]; var out = [], K = C.kinds; raw(st).forEach(function (e) { for (var t in K) if (K[t][0] === e.k && K[t][1] === e.t && (K[t][2] === undefined || K[t][2] === e.p)) out.push({ t: t.split("_")[0], x: e.x, y: e.y, bit: t === "capsule" ? (C.capBit[st] || 0) : t === "ride_pod" ? 1 : e.p }); }); out.filter(function (i) { return i.t === "hunter"; }).forEach(function (i, n) { i.p2 = n > 0; }); return (its[st] = out); };
  L.hit = function (row, shot) { var v = L.b(C.damage + L.w(C.damage + row * 2) + shot); return v & 0x80 ? 0 : v; };
  // ---- 地図 ----
  function palset(n, P) { var a = 0x060000 | L.w(C.pals + n * 2), c, f, t, i; while ((c = L.b(a))) { f = C.colBank | L.w(a + 1); t = L.b(a + 3); a += 4; for (i = 0; i < c; i++) if (t + i < 128) P[t + i] = rgb(L.w(f + i * 2)); } }
  function secpal(st, s, P) { var q = C.secpal + L.w(C.secpal + L.w(C.secpal + st * 2) + s * 2), v, i, t, n = 0; while ((v = L.w(q)) !== 0xFFFF && n++ < 9) { t = L.b(q + 2); q += 3; for (i = 0; i < 16; i++) if (t + i < 128) P[t + i] = rgb(L.w((C.colBank | v) + i * 2)); } }
  // 背景の色の組は「線」をこえると替わる．画面 1 つごとに，いちばん近い線のどちら側かで決める
  function zones(st, w, h, used) { var D = {}, Q = [], n = 0; raw(st).forEach(function (e) { if (e.k !== 2 || e.t !== 0x17 && e.t !== 0x1A) return; var X = e.x >> 8, Y = e.y >> 8; if (e.t === 0x17) { Q.push([0, n++, e.x - 1 - 127 >> 8, Y, e.p >> 4], [0, n++, e.x + 127 >> 8, Y, e.p & 15]); } else { Q.push([0, n++, X, e.y - 1 - 127 >> 8, e.p >> 4], [0, n++, X, e.y + 127 >> 8, e.p & 15]); } }); if (!Q.length) return function () { return 0; };
    while (Q.length) { var b = 0, i; for (i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0] || Q[i][0] === Q[b][0] && Q[i][1] < Q[b][1]) b = i; var q = Q.splice(b, 1)[0], k = q[3] * 64 + q[2]; if (q[2] < 0 || q[3] < 0 || q[2] >= w || q[3] >= h || D[k] !== undefined) continue; D[k] = q[4]; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var x = q[2] + d[0], y = q[3] + d[1]; if (D[y * 64 + x] === undefined) Q.push([q[0] + (used(x, y) ? 1 : 6), n++, x, y, q[4]]); }); } return function (x, y) { return D[y * 64 + x] || 0; }; }
  L.map = function (st, alt) {
    var id = alt || st; if (maps[id]) return maps[id]; var a = L.l(C.layout + id * 3), w = L.b(a), h = L.b(a + 1), n = L.b(a + 2), c = [], r, v, i, sc = L.l(C.screens + id * 3), bb = L.l(C.big + id * 3), bl = L.l(C.blocks + id * 3), A = C.area[st], ex = C.skip[st] || [], pics = {}, emp = {}, tiles = null, P0 = new Uint32Array(128); a += 3;
    while ((r = L.b(a)) !== 255 && c.length < 1024) { v = L.b(a + 1); a += 2; for (i = 0; i < (r & 127); i++) c.push(v + (r & 128 ? 0 : i) & 255); }
    function far(b, o) { o += b & 0xFFFF; return o > 0xFFFF ? (b & 0xFF0000) + 0x10000 | (o & 0x7FFF) | 0x8000 : (b & 0xFF0000) | o; }
    function word(b, o) { return L.w(far(b, o)); }
    function empty(s) { if (emp[s] !== undefined) return emp[s]; if (s >= n) return (emp[s] = true); for (var i = 0; i < 64; i++) { var q = word(sc, s * 128 + i * 2); for (var j = 0; j < 4; j++) { var m = word(bb, q * 8 + j * 2); for (var k = 0; k < 4; k++) if (word(bl, m * 8 + k * 2) & 1023) return (emp[s] = false); } } return (emp[s] = true); }
    function load() { tiles = new Uint8Array(0x10000); C.sheets(st, alt).forEach(function (q) { var d = L.pack(q[0]); tiles.set(d.length + q[1] > 0xA000 ? d.subarray(0, 0xA000 - q[1]) : d, q[1]); }); palset(0x30 + (C.palOf && C.palOf[st] || st), P0); }
    var M = { st: st, w: w, h: h, x0: 99, y0: 99, x1: 0, y1: 0, used: function (x, y) { if (x < A[0] || y < A[1] || x >= Math.min(w, A[2]) || y >= Math.min(h, A[3])) return false; for (var i = 0; i < ex.length; i++) if (x >= ex[i][0] && x < ex[i][2] && y >= ex[i][1] && y < ex[i][3]) return false; return !empty(c[y * w + x]); } };
    for (i = 0; i < c.length; i++) if (M.used(i % w, i / w | 0)) { var X = i % w, Y = i / w | 0; M.x0 = Math.min(M.x0, X); M.x1 = Math.max(M.x1, X + 1); M.y0 = Math.min(M.y0, Y); M.y1 = Math.max(M.y1, Y + 1); } var zone = zones(st, w, h, M.used);
    M.at = function (x, y) {
      var s = c[y * w + x], z = zone(x, y), k = s + ":" + z; if (pics[k] !== undefined) return pics[k]; if (budget <= 0) return null; budget--; if (!tiles) load(); var P = P0.slice(), f = { w: 256, h: 256, px: new Uint32Array(65536) }, i, j, q, e; secpal(st, z, P); for (i = 0; i < 128; i += 16) P[i] = 0;
      for (i = 0; i < 64; i++) { var b = word(sc, s * 128 + i * 2); for (j = 0; j < 4; j++) { var m = word(bb, b * 8 + j * 2); for (q = 0; q < 4; q++) { e = word(bl, m * 8 + q * 2); if (e & 1023) VR.sfc(f, tiles, 0x2000, e, 4, P, (i & 7) * 32 + (j & 1) * 16 + (q & 1) * 8, (i >> 3) * 32 + (j >> 1) * 16 + (q >> 1) * 8); } } }
      var p = VR.pic(128, 128), R = f.px; for (j = 0; j < 128; j++) for (i = 0; i < 128; i++) { var o = j * 512 + i * 2, t = 0, rr = 0, g = 0, u = 0; for (q = 0; q < 4; q++) { var v = R[o + (q >> 1) * 256 + (q & 1)]; if (v) { t++; rr += v & 255; g += v >> 8 & 255; u += v >> 16 & 255; } } if (t > 1) p.px[j * 128 + i] = (0xFF000000 | (u / t | 0) << 16 | (g / t | 0) << 8 | rr / t | 0) >>> 0; } return (pics[k] = p.done());
    }; return (maps[id] = M);
  };
  L.frame = function () { budget = 4; };      // 描くたびに 4 画面ずつ作る
  // ---- ROM を読む ----
  function pump() { while (need.length && fly < 6) (function (n) { fly++; DS.read((n | 0x80) << 16 | 0x8000, 0x8000, function (b) { fly--; if (!b) { need.push(n); return; } B[n] = b; L.got = 1 - --left / C.banks; if (!left) { L.ready = true; if (L.setup) L.setup(); } else pump(); }); })(need.shift()); }
  L.tick = function () { if (L.ready) return; if (!need) { need = [6, 5]; for (var i = 0; i < C.banks; i++) if (need.indexOf(i) < 0) need.push(i); left = C.banks; } pump(); };
  return L;
})();
