/* ゲームの画面（背景と人物）を，PPU から読んで canvas に描く部品
 *  N.read(cb)      … 画面の並び $2000 の 1KB・色 32・絵 8KB を読む（絵は場面が変わったときだけ：N.dirty()）→ N.bg（256×240 の canvas）を作る
 *  N.sprites(g, oam, 描く位置の変換, 絵の番号を見て除く関数)  … 人物の表（64×4）を描く
 */
window.N = (function () {
  "use strict";
  var N = { bg: null }, chr = null, pal = null, sig = 0, cache = {}, need = true;
  var RGB = ["666666", "002a88", "1412a7", "3b00a4", "5c007e", "6e0040", "670600", "561d00", "333500", "0b4800", "005200", "004f08", "00404d", "000000", "000000", "000000", "adadad", "155fd9", "4240ff", "7527fe", "a01acc", "b71e7b", "b53120", "994e00", "6b6d00", "388700", "0c9300", "008f32", "007c8d", "000000", "000000", "000000", "fffeff", "64b0ff", "9290ff", "c676ff", "f36aff", "fe6ecc", "fe8170", "ea9e22", "bcbe00", "88d800", "5ce430", "45e082", "48cdde", "4f4f4f", "000000", "000000", "fffeff", "c0dfff", "d3d2ff", "e8c8ff", "fbc2ff", "fec4ea", "feccc5", "f7d8a5", "e4e594", "cfef96", "bdf4ab", "b3f3cc", "b5ebf2", "b8b8b8", "000000", "000000"].map(function (h) { return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; });
  N.RGB = RGB; N.dirty = function () { need = true; };
  N.read = function (o) {                // o = {bgBank: 0x1000, nt: 0x2000, w: 256 か 512, mask: [[消す所の x, y, 幅, 高さ], …]}
    if (!DS.ext) return; if (need || !chr) { DS.read(0x10000, 0x2000, function (a) { if (a) { chr = a; cache = {}; sig = 0; need = false; } }); if (!chr) return; }
    DS.read(0x13F00, 32, function (p) { if (!p) return; pal = p; DS.read(0x10000 + (o.nt || 0x2000), o.w === 512 ? 2048 : 1024, function (a) { if (a) paint(a, o); }); });
  };
  function paint(nt, o) {
    var h = 7, i, W = o.w || 256; for (i = 0; i < nt.length; i++) h = (h * 31 + nt[i]) | 0; for (i = 0; i < 16; i++) h = (h * 31 + pal[i]) | 0; if (h === sig && N.bg) return; sig = h;
    if (!N.bg) { N.bg = document.createElement("canvas"); N.bg.width = W; N.bg.height = 240; } var g = N.bg.getContext("2d"), im = g.createImageData(W, 240), d = im.data; N.nt = nt;
    for (var r = 0; r < 30; r++) for (var c = 0; c < W / 8; c++) { var b = c >> 5 ? 1024 : 0, cc = c & 31, t = nt[b + r * 32 + cc], at = nt[b + 960 + (r >> 2) * 8 + (cc >> 2)] >> ((r & 2) * 2 + (cc & 2)) & 3, q = o.bgBank + t * 16; for (var y = 0; y < 8; y++) for (var x = 0, lo = chr[q + y], hi = chr[q + y + 8]; x < 8; x++) { var v = (lo >> (7 - x) & 1) | (hi >> (7 - x) & 1) << 1; if (!v) continue; var k = ((r * 8 + y) * W + c * 8 + x) * 4, z = RGB[pal[at * 4 + v] & 63]; d[k] = z[0]; d[k + 1] = z[1]; d[k + 2] = z[2]; d[k + 3] = 255; } }
    g.putImageData(im, 0, 0); (o.mask || []).forEach(function (m) { g.clearRect(m[0], m[1], m[2], m[3]); }); N.changed = true;
  }
  N.tile = function (t, p, bank) {       // 8×8 を1枚
    var k = t + "|" + p + "|" + bank + "|" + (pal ? pal[p * 4 + 17] + "," + pal[p * 4 + 18] + "," + pal[p * 4 + 19] : ""), c = cache[k]; if (c) return c; if (!chr || !pal) return null; c = document.createElement("canvas"); c.width = c.height = 8; var g = c.getContext("2d"), im = g.createImageData(8, 8), d = im.data, q = bank + t * 16;
    for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) { var v = (chr[q + y] >> (7 - x) & 1) | (chr[q + y + 8] >> (7 - x) & 1) << 1; if (!v) continue; var z = RGB[pal[16 + p * 4 + v] & 63], i = (y * 8 + x) * 4; d[i] = z[0]; d[i + 1] = z[1]; d[i + 2] = z[2]; d[i + 3] = 255; } g.putImageData(im, 0, 0); return (cache[k] = c);
  };
  N.sprites = function (g, oam, X, Y, S, bank, skip) {
    for (var i = 63; i >= 0; i--) { var y = oam[i * 4], t = oam[i * 4 + 1], a = oam[i * 4 + 2], x = oam[i * 4 + 3]; if (y >= 0xEF || skip && skip(i, t, x, y)) continue; var c = N.tile(t, a & 3, bank); if (!c) continue; g.save(); g.translate(X(x) + (a & 64 ? 8 * S : 0), Y(y + 1) + (a & 128 ? 8 * S : 0)); g.scale(a & 64 ? -S : S, a & 128 ? -S : S); g.drawImage(c, 0, 0, 8.05, 8.05); g.restore(); }
  };
  return N;
})();
