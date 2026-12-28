/* 歩いた道の絵：いま見えている背景を，本物の絵のまま世界の位置につないで残す（自前アプリのとき．起動している間だけ覚える）
 *   STRIP.init({ bank: 背景の絵の表 0|1, top: HUD の高さ, h: 使う高さ, wrap: 画面の並びの横幅(512), key(V)→面の鍵 か null, x(V)→世界の X, row(V)→縦の段 }) */
window.STRIP = (function () {
  "use strict";
  var S = {}, C, map = {}, cur = null, n = 0, live = null, dark = {};
  S.init = function (c) { C = c; };
  S.reset = function () { map = {}; cur = null; n = 0; live = null; dark = {}; };
  S.ready = function (V) { return DS.ext && Array.isArray(V.extNT) && V.extNT.length === 2048 && Array.isArray(V.extCHR) && V.extCHR.length === 8192 && Array.isArray(V.extPal); };
  S.update = function (V) {
    if (!S.ready(V)) { cur = null; return; } n++; var k = C.key(V); if (k === null) { cur = null; return; }
    var chr = V.extCHR.slice(C.bank * 4096, C.bank * 4096 + 4096), nt = V.extNT, a = DK.snap(nt.slice(0, 1024), chr, V.extPal, 0, 0, 32, 30), b = DK.snap(nt.slice(1024, 2048), chr, V.extPal, 0, 0, 32, 30), X = C.x(V), r = C.row(V); live = a && b ? [a, b] : null;
    var lum = 0; for (var i = 0; i < 16; i++) lum += (V.extPal[i] & 15) > 12 ? 0 : (V.extPal[i] & 63) >> 4; if (!(k in dark) || lum > dark[k]) dark[k] = lum; if (lum < dark[k] - 4) { cur = null; return; }      // 暗転の途中（いつもより暗い）は写さない
    var m = map[k] || (map[k] = { p: {}, x0: 1e9, x1: -1, r0: 99, r1: -1 }); cur = { k: k, x: X, r: r };
    for (var x = 0; x < 256;) { var w = X + x, pg = Math.floor(w / 256), len = Math.min(256 - x, 256 - w % 256), id = pg + "," + r, c = m.p[id]; if (!c) { c = m.p[id] = DK.mk(256, C.h); } if (live) c.getContext("2d").drawImage(live[Math.floor(w % 512 / 256)], w % 256, C.top, len, C.h, w % 256, 0, len, C.h); m.x0 = Math.min(m.x0, w); m.x1 = Math.max(m.x1, w + len); m.r0 = Math.min(m.r0, r); m.r1 = Math.max(m.r1, r); x += len; }
  };
  S.map = function () { return cur ? map[cur.k] : null; }; S.cur = function () { return cur; };
  // 箱の中に描く．いまの画面が見えるように寄せる．mark(x, y, w, h) … いまの画面の枠を描く
  S.draw = function (x, y, w, h, mark, zoom) {
    var m = S.map(), g = DS.g; if (!m) return false; var W = m.x1 - m.x0, H = (m.r1 - m.r0 + 1) * C.h, z = zoom || Math.max(h / H * (H > C.h * 2 ? 1 : 0), Math.min(1, w / W, h / Math.min(H, C.h * 2))); z = Math.min(z, h / C.h); var cx = (cur.x - m.x0 + 128) * z, cy = ((cur.r - m.r0) * C.h + C.h / 2) * z;
    var ox = W * z <= w ? x + (w - W * z) / 2 : x + Math.min(0, Math.max(w - W * z, w / 2 - cx)), oy = H * z <= h ? y + (h - H * z) / 2 : y + Math.min(0, Math.max(h - H * z, h / 2 - cy)); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = true;
    Object.keys(m.p).forEach(function (id) { var q = id.split(","), px = Math.max(m.x0, q[0] * 256), pe = Math.min(m.x1, (+q[0] + 1) * 256); g.drawImage(m.p[id], px - q[0] * 256, 0, pe - px, C.h, ox + (px - m.x0) * z, oy + (q[1] - m.r0) * C.h * z, (pe - px) * z + 0.4, C.h * z + 0.4); });
    if (mark) mark(ox + (cur.x - m.x0) * z, oy + (cur.r - m.r0) * C.h * z, 256 * z, C.h * z); g.restore(); return true;
  };
  S.debug = function () { var m = S.map(); return { received: n, mapLanes: Object.keys(map).length, mapWidth: m ? m.x1 - m.x0 : 0, lane: cur ? cur.k + ":" + cur.r : "" }; };
  return S;
})();
