/* スーパーボンバーマン5：遊んでいるゲームの VRAM から，盤の絵・人物・アイテムの絵をその場で作る（素材のファイルは無い）
 *   BM.on(V)     … 盤の上にいるか／BM.at(段, 列) … 盤の表の中の場所（13×11 マス．表は 横16 ずつ）
 *   BM.view      … 上の画面と同じ盤の絵（256×224）／BM.icon[番号] … アイテムの絵（16×16） */
window.BM = (function () {
  "use strict";
  var L = { view: null, icon: {} }, busy = false, age = 0;
  L.at = function (r, c) { return (r + 1) * 16 + c + 1; };
  L.on = function (V) { return V.map && V.map[1] >= 0x80 && V.map[L.at(1, 1)] >= 0x80 && V.me === 0x10; };
  L.tick = function (V) {
    age++; if (!L.on(V)) { L.view = null; return; } if (busy || age % 2) return; busy = true;
    VR.many([[VR.VRAM, 0x8000], [VR.PAL, 512], [VR.REG, 0x50], [VR.OAM, 544], [VR.VRAM + 0xC000, 0x4000]], function (a) {
      busy = false; if (!a) return; var v = a[0], pal = VR.rgb(a[1]), r = a[2], o = a[3], p = VR.pic(256, 224), n, x, y, i, sc = r[8], map = (sc >> 2 & 63) << 11, chr = (r[11] >> 4 & 15) << 13, w = sc & 1 ? 64 : 32, h = sc & 2 ? 64 : 32, bx = r[0x44] | r[0x45] << 8, by = r[0x46] | r[0x47] << 8;
      if (map > 0x7000 || chr > 0x4000) return; for (y = 0; y < 29; y++) for (x = 0; x < 33; x++) { var X = (bx >> 3) + x & w - 1, Y = (by >> 3) + y & h - 1, m = map + ((X & 31) + (Y & 31) * 32 + (X > 31 ? 1024 : 0) + (Y > 31 ? (w === 64 ? 2048 : 1024) : 0)) * 2; VR.sfc(p, v, chr, v[m] | v[m + 1] << 8, 4, pal, x * 8 - (bx & 7), y * 8 - (by & 7)); }
      if (!L.icon[1]) for (n = 1; n <= 20; n++) { var q = VR.pic(16, 16); for (i = 0; i < 4; i++) VR.sfc(q, v, chr, 0x80 + (n - 1) * 4 + i | 1 << 10, 4, pal, (L.tb ? i >> 1 : i & 1) * 8, (L.tb ? i & 1 : i >> 1) * 8); L.icon[n] = q.done(); if (L.got) L.got(n, q.c); }
      var base = (r[1] & 7) << 14; for (i = 127; i >= 0; i--) { var sy = o[i * 4 + 1], at = o[i * 4 + 3]; if (sy >= 224) continue; var hb = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, sx = o[i * 4] - (hb & 1 ? 256 : 0), t = base === 0xC000 ? a[4] : v; VR.obj(p, t, 0, o[i * 4 + 2] | (at & 1) << 8, pal, at >> 1 & 7, sx, sy + 1, { flip: at & 64, vflip: at & 128, w: hb & 2 ? 2 : 1 }); } L.view = p.done(); L.reg = base;
    });
  };
  return L;
})();
