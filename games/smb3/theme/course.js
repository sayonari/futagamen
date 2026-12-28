/* 本体のメモリ（$6000〜 の地形そのもの）から，コースとワールドマップを描く．DS.ext（全メモリが読める環境）のときだけ使う．
 *   Course.level(V) … いまのコース全体を描いた canvas を返す {cv, w, h, vert}（変わったマスだけ描き直す）
 *   Course.map(V)   … いまのワールドマップ {cv, w, h}（y はゲーム画面と同じ）
 * 絵の材料は ROM から作った assets/tiles.js（SMB3_CHR＝絵，SMB3_LAY＝1マスを 8×8 の絵 4 枚で組む表）． */
window.Course = (function () {
  "use strict";
  // ファミコンの 64 色（エミュレータの画面に出る色を1色ずつ測ったもの）
  var PAL = ("666666002a881412a73b00a45c007e6e00406c0600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d00388700" +
             "0c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8ff" +
             "fbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000");
  var RGB = []; for (var i = 0; i < 64; i++) RGB.push([parseInt(PAL.substr(i * 6, 2), 16), parseInt(PAL.substr(i * 6 + 2, 2), 16), parseInt(PAL.substr(i * 6 + 4, 2), 16)]);
  // 場面の種類（$070A）→ 組み立て表の番号（ROM のバンク）
  var PAGE = [12, 15, 21, 16, 17, 19, 18, 18, 18, 20, 23, 19, 17, 19, 13];
  var CHR = null, LAY = null;
  function bin(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function load() {
    if (CHR || !window.SMB3_CHR) return;
    CHR = bin(SMB3_CHR); LAY = {}; for (var k in SMB3_LAY) LAY[k] = bin(SMB3_LAY[k]);
  }
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  // 256 種のマスの絵を1枚に並べたものを作る
  function atlas(page, b0, b1, pal) {
    var cv = canvas(256, 256), x = cv.getContext("2d"), im = x.createImageData(256, 256), L = LAY[page];
    if (!im || !im.data || !L) return cv;
    var d = im.data;
    for (var t = 0; t < 256; t++) for (var q = 0; q < 4; q++) {
      var c = L[q * 256 + t], a = ((c < 128 ? b0 : b1) * 64 + (c & 127)) * 16, ox = (t & 15) * 16 + (q >> 1) * 8, oy = (t >> 4) * 16 + (q & 1) * 8;
      for (var y = 0; y < 8; y++) {
        var lo = CHR[a + y], hi = CHR[a + y + 8];
        for (var i = 0; i < 8; i++) {
          var v = (lo >> (7 - i) & 1) | (hi >> (7 - i) & 1) << 1, rgb = RGB[pal[v ? (t >> 6) * 4 + v : 0] & 63], p = ((oy + y) * 256 + ox + i) * 4;
          d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = 255;
        }
      }
    }
    x.putImageData(im, 0, 0); return cv;
  }
  function board() { return { key: "", atlas: null, cv: null, w: 0, h: 0, old: null, palS: "", palN: 0 }; }
  // b に cols×rows のマスを描く．at(列, 行) がマスの番号
  function paint(b, page, b0, b1, pal, cols, rows, at) {
    // 色は暗転の途中を拾わないよう，2 回続けて同じになってから使う
    var ps = pal.join(","); if (ps === b.palS) b.palN++; else { b.palS = ps; b.palN = 0; }
    var key = page + "|" + b0 + "|" + b1 + "|" + ps, all = false;
    if (key !== b.key && (b.palN >= 1 || !b.atlas)) { b.atlas = atlas(page, b0, b1, pal); b.key = key; all = true; }
    if (b.w !== cols * 16 || b.h !== rows * 16) { b.w = cols * 16; b.h = rows * 16; b.cv = canvas(b.w, b.h); b.x = b.cv.getContext("2d"); b.old = []; all = true; }
    for (var r = 0, k = 0; r < rows; r++) for (var c = 0; c < cols; c++, k++) {
      var t = at(c, r);
      if (!all && b.old[k] === t) continue;
      b.old[k] = t; b.x.drawImage(b.atlas, (t & 15) * 16, (t >> 4) * 16, 16, 16, c * 16, r * 16, 16, 16);
    }
    return b;
  }
  var L = board(), M = board(), mapW = 0;
  function ok(V) { load(); return !!(CHR && V.tiles && V.tiles.length >= 0x1950 && V.pal && V.pal.length >= 16); }
  return {
    level: function (V) {
      if (!ok(V) || !PAGE[V.tileset] || !V.tileset) return null;
      var t = V.tiles, n = Math.min(15, V.lw + 1), b1 = V.bk1 >= 0x60 && V.bk1 <= 0x66 ? 0x60 : V.bk1;      // 0x60〜0x66 は絵の動き（4 コマ）なので1枚に固定
      if (V.vert) { L.vert = true; return paint(L, PAGE[V.tileset], V.bk0, b1, V.pal, 16, Math.min(16, V.lw + 1) * 15, function (c, r) { return t[r * 16 + c]; }); }
      L.vert = false;
      return paint(L, PAGE[V.tileset], V.bk0, b1, V.pal, n * 16, 27, function (c, r) { return t[(c >> 4) * 0x1B0 + r * 16 + (c & 15)]; });
    },
    map: function (V) {
      if (!ok(V) || V.tileset) return M.cv && M.world === V.world ? M : null;
      var t = V.tiles, n = 1;
      if (M.world !== V.world) M.key = "";
      M.world = V.world;
      // 使われている画面の数（空きの画面は全部 2 番）
      for (var s = 1; s < 4; s++) { for (var k = 0x110; k < 0x1A0; k++) if (t[s * 0x1B0 + k] !== 2) { n = s + 1; break; } }
      var b0 = 0x14;      // 地図の絵の動き（4 コマ）のうち，全ワールドで使われるコマ（ワールド 5 はこれだけ）
      paint(M, 12, b0, V.bk1, V.pal, n * 16, 12, function (c, r) { return r < 1 ? 2 : t[(c >> 4) * 0x1B0 + (r + 15) * 16 + (c & 15)]; });
      return M;
    }
  };
})();
