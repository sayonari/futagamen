/* 町・城・洞窟の中の本物の地図を，本体のメモリから描く（全メモリが読める環境＝DS.ext のときだけ）．
 *   $7400〜 地形（1 マス 1 バイト．下位 5 ビット＝マスの種類，上位 3 ビット＝屋根の番号）．$88×$89 マス
 *   $7200〜 種類ごとの 8×8 の絵 4 枚の番号，$7300〜 種類ごとの色の組，PPU $1000〜 絵，$3F00〜 色
 * 屋根は描かないので，建物の中も見える． */
window.Live = (function () {
  "use strict";
  // ファミコンの 64 色（エミュレータの画面に出る色を1色ずつ測ったもの）
  var PAL = ("666666002a881412a73b00a45c007e6e00406c0600561d003335000b4800005200004f0800404d000000000000000000adadad155fd94240ff7527fea01accb71e7bb53120994e006b6d00388700" +
             "0c9300008f32007c8d000000000000000000fffeff64b0ff9290ffc676fff36afffe6eccfe8170ea9e22bcbe0088d8005ce43045e08248cdde4f4f4f000000000000fffeffc0dfffd3d2ffe8c8ff" +
             "fbc2fffec4eafeccc5f7d8a5e4e594cfef96bdf4abb3f3ccb5ebf2b8b8b8000000000000");
  var RGB = []; for (var i = 0; i < 64; i++) RGB.push([parseInt(PAL.substr(i * 6, 2), 16), parseInt(PAL.substr(i * 6 + 2, 2), 16), parseInt(PAL.substr(i * 6 + 4, 2), 16)]);
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  var M = { cv: null, key: "", tiles: null, tkey: "", old: [], w: 0, h: 0 }, cand = "", candN = 0, lastV = null, idle = 0;
  function atlas(V) {
    var cv = canvas(32 * 16, 16), x = cv.getContext("2d"), im = x.createImageData(32 * 16, 16); if (!im || !im.data) return cv;
    var d = im.data;
    for (var t = 0; t < 32; t++) for (var q = 0; q < 4; q++) {
      var a = V.mch[t * 4 + q] * 16, at = V.mat[t] & 3, ox = t * 16 + (q & 1) * 8, oy = (q >> 1) * 8;
      for (var y = 0; y < 8; y++) for (var i = 0; i < 8; i++) {
        var v = (V.chr[a + y] >> (7 - i) & 1) | (V.chr[a + y + 8] >> (7 - i) & 1) << 1, c = RGB[V.pal[v ? at * 4 + v : 0] & 63], p = ((oy + y) * 512 + ox + i) * 4;
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0); return cv;
  }
  function sum(a) { var h = 7; for (var i = 0; i < a.length; i++) h = (h * 31 + a[i]) | 0; return h; }
  return {
    clear: function () { lastV = null; M.cv = null; M.key = ""; M.tkey = ""; },
    // 値が変わらない間は update が呼ばれない（町に入って立ち止まったとき，暗転の色のまま黒く残っていた）ので，描くときにも確かめる
    get: function () { if (lastV && cand !== M.tkey && ++idle > 4) { idle = 0; this.update(lastV); } return M.cv ? M : null; },
    // 値が届くたびに呼ぶ（中にいて，戦闘でないとき）
    update: function (V) {
      var w = V.mw, h = V.mh; if (!V.mt || !w || !h || w * h > 3072) return; lastV = V;
      var ck = sum(V.chr) + "|" + sum(V.mch) + "|" + sum(V.mat) + "|" + V.pal.join(",");
      if (ck === cand) candN++; else { cand = ck; candN = 0; }                     // 暗転の途中を拾わないよう，2 回続けて同じになってから
      var all = false;
      if (ck !== M.tkey && (candN >= 1 || !M.tiles)) { M.tiles = atlas(V); M.tkey = ck; all = true; }
      if (M.w !== w || M.h !== h || !M.cv) { M.w = w; M.h = h; M.cv = canvas(w * 16, h * 16); M.x = M.cv.getContext("2d"); M.old = []; all = true; }
      for (var i = 0; i < w * h; i++) { var t = V.mt[i] & 31; if (all || M.old[i] !== t) { M.old[i] = t; M.x.drawImage(M.tiles, t * 16, 0, 16, 16, (i % w) * 16, ((i / w) | 0) * 16, 16, 16); } }
    }
  };
})();
