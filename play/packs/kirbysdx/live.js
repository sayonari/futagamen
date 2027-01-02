/* 星のカービィ スーパーデラックス：部屋の全体図，能力のカード，ポーズ画面の技の説明を，遊んでいるゲームのメモリと VRAM からその場で写す（素材のファイルは無い）．番地は NOTES.md */
window.LV = (function () {
  "use strict";
  var L = { room: null }, busy = {}, age = 0, key = "", still = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  L.field = function (V) { return V.sc === 0x49 && V.sc2 === 0x58; };
  L.paused = function (V) { return V.sc === 0x3C && V.sc2 === 0x54 && V.sc3 === 0x2C; };
  L.dark = function (V) { return !!(V.bright & 0x80) || (V.bright & 15) < 3; };
  // ---- 部屋：24×24 のマス（8×8 が 9 枚）．番号は $7F0000 から横の並びで，組み立て表は $7F3000 から 9 面（1 面 720 マス） ----
  function bake(C, k) {
    var t = C.tiles[k]; if (t !== undefined) return t; if (k >= 720) return (C.tiles[k] = null); var p = { w: 24, h: 24, px: new Uint32Array(576) }, i, any = 0; for (i = 0; i < 9; i++) VR.sfc(p, C.vram, 0, u16(C.tab, i * 1440 + k * 2), 4, C.pal, i % 3 * 8, (i / 3 | 0) * 8);
    for (i = 0; i < 576; i++) if (p.px[i]) { any = 1; break; } return (C.tiles[k] = any ? p.px : null);
  }
  function put(C, i) { var x = i % C.w, y = i / C.w | 0, t = bake(C, C.ids[i]), im = C.im || (C.im = C.g.createImageData ? C.g.createImageData(24, 24) : null); if (!im || !im.data || !im.data.buffer) return; var b = C.buf || (C.buf = new Uint32Array(im.data.buffer)); if (t) b.set(t); else b.fill(0); C.g.putImageData(im, x * 24, y * 24); }
  function ids(b) { var o = new Uint16Array(b.length >> 1); for (var i = 0; i < o.length; i++) o[i] = u16(b, i * 2); return o; }
  function load(V) {
    var k = key, w = V.w, h = V.h; if (w < 4 || h < 4 || w * h > 6144) return; busy.r = true;
    VR.many([[0x7F0000, w * h * 2], [0x7F3000, 12960], [VR.VRAM, 0x8000], [0x7E0500, 256]], function (a) {
      busy.r = false; if (!a || k !== key || !L.field(DS.V)) return; var C = { w: w, h: h, ids: ids(a[0]), tab: a[1], vram: a[2], pal: VR.rgb(a[3]), tiles: {}, key: k }, x, y, used = 0; C.c = DK.mk(w * 24, h * 24); C.g = C.c.getContext("2d");
      for (x = 0; x < w; x++) for (y = 0; y < h; y++) if (bake(C, C.ids[y * w + x])) used = x + 1; C.uw = Math.max(11, Math.min(w, used + 3)); C.sum = 0; for (x = 0; x < 256; x++) C.sum += a[3][x]; for (x = 0; x < C.ids.length; x++) put(C, x); C.sky = a[3][2] | a[3][3] ? C.pal[1] : 0; L.room = C;
    });
  }
  function refresh() {      // こわしたブロックと，絵や色の変化
    var C = L.room; if (!C || busy.r) return; busy.r = true; VR.many([[0x7F0000, C.w * C.h * 2], [0x7E0500, 256]], function (a) { busy.r = false; if (!a || C !== L.room || !L.field(DS.V)) return; var n = ids(a[0]), i, s = 0; for (i = 0; i < 256; i++) s += a[1][i]; if (Math.abs(s - C.sum) > C.sum * 0.05 + 40) { L.room = null; return; } for (i = 0; i < n.length; i++) if (n[i] !== C.ids[i]) { C.ids[i] = n[i]; put(C, i); } });
  }
  // ---- 能力のカード（画面の下に出ている札） ----
  function card(V) {
    var ab = V.ab; if (busy.c) return; busy.c = true; VR.many([[VR.VRAM + 0xA000, 0x1800], [VR.PAL, 256]], function (a) { busy.c = false; if (!a || DS.V.ab !== ab || !L.field(DS.V) || L.dark(DS.V)) return; var m = -1, i; for (i = 0; i < 32 * 28; i++) if ((u16(a[0], 0x1000 + i * 2) & 1023) === 0x8E) { m = u16(a[0], 0x1000 + i * 2) >> 10 & 7; break; } if (m < 0) return; var p = VR.pic(32, 40), pal = VR.rgb(a[1]), n = {}; for (i = 0; i < 20; i++) VR.sfc(p, a[0], 0, 0x8E + i | m << 10, 4, pal, (i & 3) * 8, (i >> 2) * 8); for (i = 0; i < 1280; i += 3) n[p.px[i]] = 1; if (Object.keys(n).length < 4) return; if (L.oncard) L.oncard(ab, p.done()); });
  }
  // ---- ポーズ画面の説明（1枚目＝紹介，2枚目＝技） ----
  function sheet(V) {
    var ab = V.ab; if (busy.s) return; busy.s = true; VR.many([[VR.VRAM + 0x5800, 0x800], [VR.VRAM + 0x6000, 0x4000], [VR.PAL, 64]], function (a) { busy.s = false; if (!a || !L.paused(DS.V) || DS.V.ab !== ab || (DS.V.bright & 0x8F) !== 15) return; var p = VR.pic(192, 112), pal = VR.rgb(a[2]), x, y, h = 0, first = false; pal[0] = 0; for (y = 5; y < 19; y++) for (x = 4; x < 28; x++) { var e = u16(a[0], (y * 32 + x) * 2); h = (h * 31 + e) >>> 0; if (y === 6 && (e & 1023) === 0xAC) first = true; if ((e & 1023) === 0x3C || y > 17 && (e & 1023) === 0x91) continue; VR.sfc(p, a[1], 0, e, 2, pal, (x - 4) * 8, (y - 5) * 8); } if (L.onsheet) L.onsheet(ab, first ? 0 : 1, p.done(), h); });
  }
  L.tick = function (V, first) {
    age++; if (first) { key = ""; L.room = null; still = 0; }
    if (L.field(V)) { var k = V.w + ":" + V.h; if (L.dark(V)) { key = ""; L.room = null; still = 0; return; } if (k !== key) { key = k; L.room = null; still = 0; } still++; if (still > 4 && !L.room && !busy.r) load(V); if (age % 9 === 0) refresh(); if (still > 8 && age % 7 === 0) card(V); } else if (L.paused(V)) { if (age % 4 === 0) sheet(V); } else { key = ""; L.room = null; still = 0; }
  };
  return L;
})();
