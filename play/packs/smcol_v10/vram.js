/* スーパーファミコン・ゲームボーイの絵の部品．ゲームの VRAM・色・画面の並びを DS.read で読み，本物の絵を下画面でその場で組み立てる（素材のファイルを作らなくてよい）．
 *   使うテーマは index.html で <script src="vram.js"></script> を ds.js の次に書く（build.py が写す）
 *   VR.VRAM / VR.PAL / VR.OAM / VR.CART / VR.X / VR.REG … DS.read に渡す番地の頭（docs/ADD_GAME.md の表）
 *   VR.rgb(バイト列)                      … 15 ビットの色 → 0xAABBGGRR の Uint32Array（描き込み用）
 *   VR.pic(幅, 高さ)                      … 描き込む紙．p.done() で canvas になる
 *   VR.sfc(p, 絵のバイト列, 位置, 並びの値, bpp, 色, x, y)   … 8×8 を1枚描く．並びの値＝vhopppcc cccccccc（BG の並びと同じ）
 *   VR.obj(p, 絵のバイト列, 位置, 番号, 色, 組, x, y, {flip, w})  … 人物の絵（4bpp）．w＝1辺のマス数
 *   VR.gb(p, 絵のバイト列, 位置, 色（4 つ）, x, y, 反転)         … ゲームボーイの 8×8 を1枚
 *   VR.sfcBg(cb, n)                       … いまの画面の背景 n（0〜3）の並び全体を canvas で渡す（cb(canvas, 設定)）
 *   VR.gbBg(cb, 窓か)                     … ゲームボーイの背景 256×256 を canvas で渡す
 *   VR.many([[番地, 長さ], …], cb)        … まとめて読み，全部そろってから cb([バイト列, …])．1つでも読めなければ cb(null) */
window.VR = (function () {
  "use strict";
  var V = { VRAM: 0x1000000, PAL: 0x2000000, OAM: 0x3000000, CART: 0x4000000, X: 0x5000000, REG: 0x6000000, APU: 0x7000000 };
  V.rgb = function (b) {
    var n = b.length >> 1, o = new Uint32Array(n);
    for (var i = 0; i < n; i++) { var v = b[i * 2] | b[i * 2 + 1] << 8, r = v & 31, g = v >> 5 & 31, u = v >> 10 & 31; o[i] = (0xFF000000 | (u << 3 | u >> 2) << 16 | (g << 3 | g >> 2) << 8 | (r << 3 | r >> 2)) >>> 0; }
    return o;
  };
  V.pic = function (w, h) {
    var c = document.createElement("canvas"); c.width = w; c.height = h; var g = c.getContext("2d"), im = g.createImageData ? g.createImageData(w, h) : null, ok = im && im.data && im.data.buffer;
    return { w: w, h: h, c: c, px: ok ? new Uint32Array(im.data.buffer) : new Uint32Array(w * h), done: function () { if (ok) g.putImageData(im, 0, 0); return c; } };
  };
  function tile(p, d, o, bpp, pal, base, x, y, hf, vf) {
    for (var r = 0; r < 8; r++) {
      var yy = y + (vf ? 7 - r : r); if (yy < 0 || yy >= p.h) continue;
      var a = d[o + r * 2], b = d[o + r * 2 + 1], c = 0, e = 0, q = yy * p.w; if (bpp > 2) { c = d[o + 16 + r * 2]; e = d[o + 17 + r * 2]; }
      if (!(a | b | c | e) && bpp < 8) continue;
      for (var k = 0; k < 8; k++) {
        var s = hf ? k : 7 - k, v = (a >> s & 1) | (b >> s & 1) << 1 | (c >> s & 1) << 2 | (e >> s & 1) << 3, xx = x + k;
        if (bpp === 8) for (var j = 0; j < 4; j++) v |= (d[o + 32 + (j >> 1) * 16 + r * 2 + (j & 1)] >> s & 1) << (4 + j);
        if (v && xx >= 0 && xx < p.w) p.px[q + xx] = pal[base + v];
      }
    }
  }
  V.sfc = function (p, d, o, e, bpp, pal, x, y, zero) { var n = (o + (e & 1023) * 8 * bpp) & 0xFFFF; tile(p, d, n, bpp, pal, (zero || 0) + (bpp < 8 ? (e >> 10 & 7) << bpp : 0), x, y, e & 0x4000, e & 0x8000); };
  V.obj = function (p, d, o, n, pal, set, x, y, op) {
    op = op || {}; var w = op.w || 1, i, j;
    for (j = 0; j < w; j++) for (i = 0; i < w; i++) tile(p, d, (o + ((n & 0x1F0) + (j << 4) + ((n + i) & 15)) * 32) & 0xFFFF, 4, pal, 128 + set * 16, x + (op.flip ? w - 1 - i : i) * 8, y + (op.vflip ? w - 1 - j : j) * 8, op.flip, op.vflip);
  };
  V.gb = function (p, d, o, pal, x, y, hf, vf, clear) {
    for (var r = 0; r < 8; r++) { var a = d[o + r * 2], b = d[o + r * 2 + 1], yy = y + (vf ? 7 - r : r); if (yy < 0 || yy >= p.h) continue;
      for (var k = 0; k < 8; k++) { var s = hf ? k : 7 - k, v = (a >> s & 1) | (b >> s & 1) << 1, xx = x + k; if (xx >= 0 && xx < p.w && (v || !clear)) p.px[yy * p.w + xx] = pal[v]; } }
  };
  V.many = function (list, cb) { var out = [], left = list.length, bad = false; list.forEach(function (q, i) { DS.read(q[0], q[1], function (b) { out[i] = b; if (!b) bad = true; if (--left === 0) cb(bad ? null : out); }); }); };
  var BPP = [[2, 2, 2, 2], [4, 4, 2], [4, 4], [8, 4], [8, 2], [4, 2], [4], []];
  V.sfcBg = function (cb, n) {
    V.many([[V.VRAM, 0x10000], [V.PAL, 512], [V.REG, 0x50]], function (a) {
      if (!a) return cb(null); var r = a[2], mode = r[5] & 7, bpp = BPP[mode][n]; if (!bpp) return cb(null);
      var sc = r[7 + n], map = (sc >> 2 & 63) << 11, chr = (r[11 + (n >> 1)] >> (4 * (n & 1)) & 15) << 13, w = sc & 1 ? 64 : 32, h = sc & 2 ? 64 : 32, z = r[5] >> (4 + n) & 1 ? 2 : 1, p = V.pic(w * 8 * z, h * 8 * z), pal = V.rgb(a[1]), v = a[0];
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var m = (map + ((x & 31) + (y & 31) * 32 + (x > 31 ? 1024 : 0) + (y > 31 ? (w === 64 ? 2048 : 1024) : 0)) * 2) & 0xFFFF, e = v[m] | v[m + 1] << 8;
        for (var j = 0; j < z; j++) for (var i = 0; i < z; i++) V.sfc(p, v, chr, (e & 0xFC00) | (e + (e & 0x4000 ? z - 1 - i : i) + 16 * (e & 0x8000 ? z - 1 - j : j)) & 1023, bpp, pal, (x * z + i) * 8, (y * z + j) * 8, mode === 0 ? n * 32 : 0);
      }
      cb(p.done(), { x: r[0x40 + n * 4] | r[0x41 + n * 4] << 8, y: r[0x42 + n * 4] | r[0x43 + n * 4] << 8, back: pal[0], mode: mode });
    });
  };
  V.GREY = [0xFFFFFFFF, 0xFFAAAAAA, 0xFF555555, 0xFF000000];
  // 白黒の色の並び（$FF47〜$FF49 の値）→ 4 色．tone＝使う 4 色（明るい順．省くと灰色）
  V.shade = function (v, tone) { tone = tone || V.GREY; return [0, 2, 4, 6].map(function (s) { return tone[v >> s & 3]; }); };
  V.gbBg = function (cb, win, tone) {
    V.many([[V.VRAM, 0x4000], [V.PAL, 128], [0xFF40, 12], [0x0143, 1]], function (a) {
      if (!a) return cb(null); var v = a[0], lc = a[2][0], cgb = a[3][0] & 0x80, pal = cgb ? V.rgb(a[1]) : V.shade(a[2][7], tone), base = lc & (win ? 0x40 : 8) ? 0x1C00 : 0x1800, p = V.pic(256, 256);
      for (var k = 0; k < 1024; k++) { var n = v[base + k], at = cgb ? v[0x2000 + base + k] : 0, o = (lc & 16 ? n : n < 128 ? n + 256 : n) * 16 + (at & 8 ? 0x2000 : 0); V.gb(p, v, o, cgb ? pal.subarray((at & 7) * 4, (at & 7) * 4 + 4) : pal, (k & 31) * 8, (k >> 5) * 8, at & 32, at & 64); }
      cb(p.done(), { x: a[2][3], y: a[2][2] });
    });
  };
  return V;
})();
