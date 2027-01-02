/* ROM の表・字・似顔絵と，いまのメモリを読む．LIVE.ready になるまでは何も計算しない
 *   LIVE.tick()        … 描くたびに呼ぶ．盤面を読み直し，変わっていれば LIVE.B を作り直して LIVE.ver を増やす
 *   LIVE.text(字の並び, x, y, 色)  … ゲームの字（8×16）で描く．返りは右端
 *   LIVE.face(番号)    … 似顔絵（48×64）の canvas か null（あとで届く）
 *   LIVE.icon(兵種, 敵か, 名前)  … 地図の人物（16×16）の canvas か null */
window.LIVE = (function () {
  "use strict";
  var L = { ready: false, ver: 0, B: null, map: null, fonts: {}, faces: {} }, R = {}, font = null, want = false, wait = 0, cols = null, facePtr = null;
  // ---- ROM：はじめに1回だけ ----
  function rom() {
    if (want) return; want = true;
    VR.many([[0x888000, 0x8000], [0x8A8000, 0x6400], [0x8B8000, 0x8000], [0x8C8000, 0x4000], [0x83849F, 32], [0x83BDCC, 96], [0x848C15, 0x30], [0x948000, 0x2000], [0xD7E800, 0x1200], [0xDAC800, 0x400]], function (a) {
      if (!a || a[1][0x261] === undefined || a[0][0x26E9 + 0] !== 1) { want = false; wait = 30; return; }
      R[0x88] = a[0]; R[0x8A] = a[1]; R[0x8B] = a[2]; R[0x8C] = a[3]; R[0x83] = new Uint8Array(0x500); R[0x83].set(a[4], 0x49F); R[0x84] = new Uint8Array(0xC50); R[0x84].set(a[6], 0xC15); FE.SHARD = a[5]; FE.rom(R);
      font = a[7]; cols = a[8]; L.iconTab = a[9]; L.ready = true; L.ver++;
    });
  }
  // ---- 字 ----
  function sheet(c) {
    if (L.fonts[c]) return L.fonts[c]; var n = parseInt(c.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = function (v, d) { return (v * 3 + d * 2) / 5 | 0; }, hi = (0xFF000000 | b << 16 | g << 8 | r) >>> 0, lo = (0xFF000000 | m(b, 107) << 16 | m(g, 24) << 8 | m(r, 0)) >>> 0;
    var p = VR.pic(128, 256); for (var t = 0; t < 512; t++) for (var y = 0; y < 8; y++) { var u = font[t * 16 + y * 2], v = font[t * 16 + y * 2 + 1]; for (var x = 0; x < 8; x++) { var k = (u >> 7 - x & 1) | (v >> 7 - x & 1) << 1; if (k === 1 || k === 2) p.px[((t >> 4) * 8 + y) * 128 + (t & 15) * 8 + x] = k === 2 ? hi : lo; } }
    return (L.fonts[c] = p.done());
  }
  L.text = function (gs, x, y, c) { if (!font) return x; var im = sheet(c || "#ffffff"), g = DS.g; gs.forEach(function (k) { if (k >= 0 && k !== 0xC2) { var t = FE.tile(k); g.drawImage(im, (t[0] & 15) * 8, (t[0] >> 4) * 8, 8, 8, x, y, 8, 8); if (t[1] >= 0) g.drawImage(im, (t[1] & 15) * 8, (t[1] >> 4) * 8, 8, 8, x, y + 8, 8, 8); } x += 8; }); return x; };
  // ---- 似顔絵（$808F18 のほどき方） ----
  function lz(d) { var o = [], p = 0; while (p < d.length) { var b = d[p++], c, n, i, v, w; if (b === 255) return o; c = b >> 5; n = (b & 31) + 1; if (c === 7) { c = b >> 2 & 7; n = ((b & 3) << 8 | d[p++]) + 1; }
    if (c === 0) { for (i = 0; i < n; i++) o.push(d[p++]); } else if (c === 1) { v = d[p++]; for (i = 0; i < n; i++) o.push(v); } else if (c === 2) { v = d[p++]; w = d[p++]; for (i = 0; i < n; i++) o.push(i & 1 ? w : v); } else if (c === 3) { v = d[p++]; for (i = 0; i < n; i++) o.push(v + i & 255); }
    else { v = c < 6 ? d[p] | d[p + 1] << 8 : o.length - d[p]; p += c < 6 ? 2 : 1; w = c & 1 ? 255 : 0; for (i = 0; i < n; i++) o.push(o[v + i] ^ w); } } return null; }
  L.face = function (i) {
    if (!L.ready || i === undefined || i > 0x8D) return null; var f = L.faces[i]; if (f !== undefined) return f || null; L.faces[i] = 0;
    var r = R[0x88], a = r[0xEB0 + i * 3] | r[0xEB1 + i * 3] << 8 | r[0xEB2 + i * 3] << 16, n = 0x900, first = Math.min(n, 0x10000 - (a & 0xFFFF)), list = [[a, first]]; if (first < n) list.push([((a >> 16) + 1) * 65536 + 0x8000, n - first]);
    VR.many(list, function (b) { if (!b) { delete L.faces[i]; return; } var d = new Uint8Array(n); d.set(b[0]); if (b[1]) d.set(b[1], first); var o = lz(d); if (!o || o.length < 0x600) return; o = Uint8Array.from(o); var pal = VR.rgb(cols.subarray(i * 32, i * 32 + 32)), p = VR.pic(48, 64);
      for (var k = 0; k < 64; k++) { var c = k & 15, y = k >> 4; if (c < 12) VR.sfc(p, o, 0, k, 4, pal, c % 6 * 8, (y + (c > 5 ? 4 : 0)) * 8); } for (k = 0; k < p.px.length; k++) if (!p.px[k]) p.px[k] = pal[0]; L.faces[i] = p.done(); });
    return null;
  };
  // ---- 地図と人物の絵 ----
  var shot = null, icons = {}, odd = [], asking = false, lastKey = "", tries = 0;
  L.icon = function (c, foe, name) {
    if (!shot) return null; var i = c; if (c >= 0x1C && name !== 0x30) { i = odd.indexOf(c); if (i < 0 || i > 2) i = 1; else i += 0x1D; } else if (name === 0x30) i = 0x1C; i &= 31; var k = i + (foe ? 32 : 0); if (icons[k]) return icons[k];
    var p = VR.pic(16, 16), t = L.iconTab; for (var j = 0; j < 4; j++) { var o = k * 8 + j * 2; VR.sfc(p, shot.v, 0x8000, t[o] | t[o + 1] << 8, 4, shot.pal, (j & 1) * 8, (j >> 1) * 8); } return (icons[k] = p.done());
  };
  // いまの画面が地図か：背景の置き場所と，並びの中身で見分ける
  L.isMap = function (V) { return (V.m5 & 7) === 1 && V.m7 === 41; };
  function paint(B, V, cb) {
    VR.many([[VR.VRAM, 0xA000], [VR.PAL, 512], [0x7F6BDC, 0x2000], [0x7E0860, 2]], function (a) {
      if (!a || !B) return cb(null); var v = a[0], t = a[2], cx = a[3][0], cy = a[3][1], ok = 0, all = 0;
      for (var y = 3; y < 11; y += 2) for (var x = 1; x < 15; x += 2) { var X = cx + x, Y = cy + y; if (X > 31 || Y > 31) continue; var w = B.tile[Y * 32 + X] * 8, m = 0x5000 + ((X * 2 & 31) + (Y * 2 & 31) * 32 + (X * 2 & 32 ? 1024 : 0)) * 2; all++; if (v[m] === t[w] && v[m + 1] === t[w + 1]) ok++; }
      if (all && ok < all * 0.7) return cb(null);
      var pal = VR.rgb(a[1]), lum = 0; for (x = 0; x < 128; x++) lum += pal[x] & 0xFFFFFF; if (!lum) return cb(null);
      var p = VR.pic(512, 512); for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) for (var j = 0; j < 4; j++) { var e = B.tile[y * 32 + x] * 8 + j * 2; VR.sfc(p, v, 0, t[e] | t[e + 1] << 8, 4, pal, x * 16 + (j & 1) * 8, y * 16 + (j >> 1) * 8); }
      for (x = 0; x < p.px.length; x++) if (!p.px[x]) p.px[x] = pal[0];
      shot = { v: v, pal: pal }; icons = {}; cb(p.done());
    });
  }
  // ---- 盤面 ----
  var busy = false, past = [], t = 0, sig = "", picKey = "", picWait = 0, oddKey = "";
  function hash(b, n) { var h = 7; for (var i = 0; i < n; i++) h = (h * 31 + b[i]) | 0; return h; }
  L.active = function (V) { return L.ready && V.ch >= 1 && V.ch <= 0x2C && V.map === FE.mapOf(V.ch) && V.mw >= 10 && V.mw <= 31 && V.mh >= 10 && V.mh <= 31 && V.turn < 999; };
  L.tick = function (V) {
    if (!L.ready) { if (wait > 0) wait--; else rom(); return; } t++;
    if (!L.active(V)) { if (L.B) { L.B = null; L.ver++; sig = ""; past = []; L.hold = false; } return; }
    if (busy || t % 4) return; busy = true;
    // 戦いの画面：部隊の表には もう結果が入っているので，戦う前の盤面で止めておく（結果を先に見せない）
    if (L.B && (V.m5 & 7) === 0 && V.m7 === 28) { DS.read(0x7E075D, 0x50, function (f) { busy = false; if (!f) return; L.fight = f; if (L.hold) return; L.hold = true; for (var i = past.length - 1; i >= 0; i--) { var b = past[i].B, p = b.u.some(function (u) { return u && !u.foe && u.name === f[6] && u.hp === f[0x12]; }), e = b.u.some(function (u) { return u && u.foe && u.name === f[7] && u.hp === f[0x13]; }); if (p && e) { if (b !== L.B) { L.B = b; L.ver++; } sig = ""; return; } } }); return; }
    if (L.hold && !L.isMap(V)) { busy = false; return; } if (L.hold) { L.hold = false; past = []; sig = ""; }
    VR.many([[0x7F4430, 0xD00], [0x7F2800, 0x800], [0x7E07E1, 16], [0x7F5CD0, 50], [0x7E0A9C, 4], [0x7E075D, 0x50], [0x7F5330, 0x5A0], [0x7F58D0, 0x2D0], [0x7F679C, 0x40]], function (a) {
      busy = false; if (!a) return; L.fight = a[5]; odd = [].slice.call(a[4]); var k = hash(a[0], 0xD00) + "/" + hash(a[1], 0x800) + "/" + hash(a[2], 16) + "/" + hash(a[3], 50) + "/" + V.ch + "/" + V.set + "/" + hash(a[6], 0x5A0) + hash(a[7], 0x2D0); if (odd.join() !== oddKey) { oddKey = odd.join(); icons = {}; }
      if (k !== sig) { sig = k; FE.chapter = V.ch; var B = FE.load(a[0], a[1], V.set, V.mw, V.mh); B.ch = V.ch; B.map = V.map; L.flags = a[2]; L.ups = a[8]; L.B = B; L.spawn = []; for (var i = 0; i < 10; i++) if (a[3][i * 5] && a[3][i * 5] < 200 && a[3][i * 5 + 2] < 32 && a[3][i * 5 + 3] < 32) L.spawn.push({ n: a[3][i * 5], pct: a[3][i * 5 + 1], x: a[3][i * 5 + 2], y: a[3][i * 5 + 3], type: a[3][i * 5 + 4] });
        L.bag = {}; for (i = 0; i < 128; i++) { var id = a[0][0xC00 + i * 2]; if (id < 0x7F) L.bag[id] = (L.bag[id] || 0) + 1; } L.crew = []; for (i = 0; i < 45; i++) { var u = new Uint8Array(0x810), c = a[6].subarray(i * 32, i * 32 + 32); u.set(c); u.set(a[7].subarray(i * 16, i * 16 + 16), 0x800); var q = c[1] < 0x2D && c[22] < 0x8E && c[3] ? FE.unit(u, 0) : null; if (q) L.crew.push(q); } L.ver++; past.push({ B: B }); if (past.length > 6) past.shift(); }
      // 地図の絵：並びが変わったとき，地図の画面に居るときだけ作り直す
      var key = V.ch + "/" + hash(L.B.tile, 1024); if (key !== picKey && L.isMap(V) && (V.br & 15) === 15 && !(V.br & 128)) { if (picWait-- > 0) return; picWait = 2; busy = true; paint(L.B, V, function (c) { busy = false; if (c) { L.map = c; L.mapCh = V.ch; picKey = key; L.pic = (L.pic || 0) + 1; } }); }
    });
  };
  L.reset = function () { sig = ""; picKey = ""; };
  return L;
})();
