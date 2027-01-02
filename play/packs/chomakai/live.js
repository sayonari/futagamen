/* 超魔界村：遊んでいるゲームの ROM と VRAM から，面の全体図を本物の絵で組み立てる（素材のファイルは無い）．
 *   面の並び：$7EF700 に画面（256×256）ごとの番地 → 32×32 の部品 → 16×16 の部品 → 8×8 の絵 と，3段の表をたどる
 *   CM.tick(V)  … 値が届くたびに呼ぶ
 *   CM.stage    … {idx, w, h（画面の数）, t0, t1: 8×8 の並び, over: 古地図ふうの縮図, m7: まわる面か}
 *   CM.chunk(sx, sy) … 256×256 の1画面ぶんの絵（いま VRAM にある絵で描く）
 *   CM.objs     … いる物 [{s:席, t:種類, k:番号, x, y, c:動きの番地}]／CM.chests … かくれた宝箱 [{k, x, y（きっかけの所）, bx, by（出る所）}] */
window.CM = (function () {
  "use strict";
  var L = { stage: null, objs: [], chests: [], icon: {} }, busy = false, key = "", age = 0, steady = 0, vr = null, chunks = {}, ob = false, sb = false;
  function u16(b, o) { return b[o] | b[o + 1] << 8; } function s16(b, o) { var v = u16(b, o); return v > 32767 ? v - 65536 : v; }
  L.play = function (V) { return V.mode === 4 && V.live > 0 && V.sw < 32 && V.sh < 24; };
  function expand(P, off, w, h, A, B, C) {      // 画面の番地の表 → 8×8 の並び全体
    var T = new Uint16Array(w * 32 * h * 32), W = w * 32, sx, sy, k, j, q; for (sy = 0; sy < h; sy++) for (sx = 0; sx < w; sx++) { var s = u16(P, off + (sy * 32 + sx) * 2) - 0x8000; if (s < 0) s = 0; for (k = 0; k < 64; k++) { var d = u16(A, s + k * 2) - 0x8000, bx = sx * 32 + (k & 7) * 4, by = sy * 32 + (k >> 3) * 4; if (d < 0) continue; for (j = 0; j < 4; j++) { var e = u16(B, d + j * 2) - 0x8000, o = (by + (j >> 1) * 2) * W + bx + (j & 1) * 2; if (e < 0) continue; T[o] = u16(C, e); T[o + 1] = u16(C, e + 2); T[o + W] = u16(C, e + 4); T[o + W + 1] = u16(C, e + 6); } } } return T;
  }
  function load(V) {
    busy = true; var k = key, w = V.sw + 1, h = V.sh + 1, two = V.c0 < 0x40 && V.c1 < 0x40 && V.c2 < 0x40 && V.c0 > 0, list = [[0x7EF700, 0x600], [V.b0 << 16 | 0x8000, 0x8000], [V.b1 << 16 | 0x8000, 0x8000], [V.b2 << 16 | 0x8000, 0x8000], [0x00C2DD, 0x100], [0x048000, 0x1000]]; if (two) [V.c0, V.c1, V.c2].forEach(function (b) { list.push([b << 16 | 0x8000, 0x8000]); });
    VR.many(list, function (a) {
      busy = false; if (!a || k !== key) return; var S = { idx: V.idx, w: w, h: h, t0: null, t1: null, m7: V.b0 === 0, over: null }; if (!S.m7) { S.t0 = expand(a[0], 0, w, h, a[1], a[2], a[3]); if (two) S.t1 = expand(a[0], 0x300, w, h, a[6], a[7], a[8]); }
      var l = a[5], p = u16(l, V.idx * 2), n = l[p], i; L.chests = []; for (i = 0; i < n; i++) { var o = p + 1 + i * 6; if (l[o] === 0x3F) { var c = l[o + 1] & 127, x = u16(l, o + 2), y = u16(l, o + 4); L.chests.push({ k: c, x: x, y: y, bx: x + s16(a[4], c * 4), by: y + s16(a[4], c * 4 + 2) }); } }
      chunks = {}; L.stage = S; vram(true);
    });
  }
  var sig = "";
  function vram(first) {
    if (busy) return; busy = true; var k = key; VR.many([[VR.VRAM, 0x10000], [VR.PAL, 512], [VR.REG, 0x50]], function (a) {
      busy = false; if (!a || k !== key || !L.stage) return; var s = 0, i, v = a[0]; for (i = 0x4000; i < 0xC000; i += 37) s = (s * 31 + v[i]) >>> 0; for (i = 0; i < 256; i += 3) s = (s * 31 + (a[1][i] >> 2)) >>> 0; vr = { v: v, pal: VR.rgb(a[1]), r: a[2] }; icon(v); if (s !== sig || first) { sig = s; chunks = {}; if (first || !L.stage.over) over(); } screen();
    });
  }
  // 古地図ふうの縮図：1 マス（8×8）を 2×2 の点に．明るさだけを使い，どの所も同じ色あいにする
  function over() {
    var S = L.stage, W = S.w * 32, H = S.h * 32, p = VR.pic(W * 2, H * 2), i, j; if (S.m7) { m7(); return; }
    var c = new Uint8Array(1024 * 4 * 8), v = vr.v; function lum(t, pal) { var k = t * 32 + pal * 4; if (c[k + 4]) return k; for (var q = 0; q < 4; q++) { var a = 0, n = 0; for (var y = 0; y < 4; y++) for (var x = 0; x < 4; x++) { var o = 0x4000 + t * 32 + ((q >> 1) * 4 + y) * 2, b = 7 - ((q & 1) * 4 + x), e = (v[o] >> b & 1) | (v[o + 1] >> b & 1) << 1 | (v[o + 16] >> b & 1) << 2 | (v[o + 17] >> b & 1) << 3; if (e) { n++; var r = vr.pal[pal * 16 + e]; a += (r & 255) * 0.35 + (r >> 8 & 255) * 0.5 + (r >> 16 & 255) * 0.15; } } LUM[(t * 8 + pal) * 4 + q] = n > 5 ? 1 + Math.min(254, a / n) : 0; } } var LUM = new Float32Array(1024 * 8 * 4), done = new Uint8Array(1024 * 8);
    var V = DS.V, lay = [S.t0]; if (S.t1 && V.cx === V.cx1 && V.cy === V.cy1) lay.unshift(S.t1); lay.forEach(function (T, ln) { var dim = ln < lay.length - 1 ? 0.42 : 1;
    for (j = 0; j < H; j++) for (i = 0; i < W; i++) { var e = T[j * W + i], t = e & 1023, pl = e >> 10 & 7, id = t * 8 + pl; if (!done[id]) { done[id] = 1; lum(t, pl); } for (var q = 0; q < 4; q++) { var sq = q ^ (e & 0x4000 ? 1 : 0) ^ (e & 0x8000 ? 2 : 0), m = LUM[id * 4 + sq]; if (!m) continue; var f = (0.3 + m / 255 * 0.9) * dim; p.px[(j * 2 + (q >> 1)) * W * 2 + i * 2 + (q & 1)] = (0xFF000000 | Math.min(255, 70 * f + 20) << 16 | Math.min(255, 150 * f + 24) << 8 | Math.min(255, 236 * f + 18)) >>> 0; } } }); S.over = p.done();
  }
  function m7() { var p = VR.pic(1024, 1024), v = vr.v, x, y, i, j; for (y = 0; y < 128; y++) for (x = 0; x < 128; x++) { var t = v[(y * 128 + x) * 2]; for (j = 0; j < 8; j++) for (i = 0; i < 8; i++) { var c = v[(t * 64 + j * 8 + i) * 2 + 1]; if (c) p.px[(y * 8 + j) * 1024 + x * 8 + i] = vr.pal[c]; } } L.stage.over = p.done(); }
  L.chunk = function (sx, sy, both) {
    var S = L.stage, k = sx + ":" + sy + (both ? "b" : ""); if (!S || !vr || S.m7 || sx < 0 || sy < 0 || sx >= S.w || sy >= S.h) return null; if (chunks[k]) return chunks[k]; var p = VR.pic(256, 256), W = S.w * 32, x, y; [both ? S.t1 : null, S.t0].forEach(function (T) { if (T) for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) { var e = T[(sy * 32 + y) * W + sx * 32 + x]; if (e) VR.sfc(p, vr.v, 0x4000, e, 4, vr.pal, x * 8, y * 8); } }); return (chunks[k] = p.done());
  };
  // いま上に見えている所：地形が動いたあとの，本物の並びから
  function screen() {
    var S = L.stage, r = vr.r, v = vr.v; if (!S || S.m7 || (r[5] & 7) !== 1) { L.now = null; return; } var p = VR.pic(272, 240), n, x, y; for (n = 1; n >= 0; n--) { if (n && r[5] & 0x20) continue; var sc = r[7 + n], map = (sc >> 2 & 63) << 11, w = sc & 1 ? 64 : 32, h = sc & 2 ? 64 : 32, bx = r[0x40 + n * 4] | r[0x41 + n * 4] << 8, by = r[0x42 + n * 4] | r[0x43 + n * 4] << 8, tx = bx >> 3, ty = by >> 3; for (y = 0; y < 29; y++) for (x = 0; x < 33; x++) { var X = tx + x & w - 1, Y = ty + y & h - 1, m = map + ((X & 31) + (Y & 31) * 32 + (X > 31 ? 1024 : 0) + (Y > 31 ? (w === 64 ? 2048 : 1024) : 0)) * 2, e = v[m] | v[m + 1] << 8; VR.sfc(p, v, 0x4000, e, 4, vr.pal, x * 8 - (bx & 7), y * 8 - (by & 7)); } } var V = DS.V; L.now = { c: p.done(), x: V.cx, y: V.cy };
  }
  // 上の画面の武器の枠の絵（背景3の 4 枚）を写しておく
  var iw = -1, ia = 0;
  function icon(v) { var w = DS.V.wep; if (w !== iw) { iw = w; ia = age; return; } if (L.icon[w] || w > 15 || age - ia < 5) return; var p = VR.pic(16, 16), n = 0, i; for (i = 0; i < 4; i++) VR.sfc(p, v, 0xBC70, i | 3 << 10, 2, vr.pal, (i & 1) * 8, (i >> 1) * 8); for (i = 0; i < 256; i++) if (p.px[i]) n++; if (n < 30 || n > 250) return; L.icon[w] = p.done(); if (L.gotIcon) L.gotIcon(w, p.c); }
  // 人物：上に出ている絵をそのまま写す（アーサーの絵だけは毎回読みなおす）
  function sprites(o, t) { if (!vr) return; var v = vr.v; v.set(t, 0xC000); var p = VR.pic(256, 224), q = VR.pic(48, 48), V = DS.V, i, hx = V.x - V.cx - 24, hy = V.y - V.cy - 30; for (i = 127; i >= 0; i--) { var y = o[i * 4 + 1]; if (y >= 224) continue; var h = o[512 + (i >> 2)] >> (i & 3) * 2 & 3, x = o[i * 4] - (h & 1 ? 256 : 0), at = o[i * 4 + 3], n = o[i * 4 + 2] | (at & 1) << 8, op = { flip: at & 64, vflip: at & 128, w: h & 2 ? 2 : 1 }; VR.obj(p, v, 0xC000, n, vr.pal, at >> 1 & 7, x, y + 1, op); if ((at >> 1 & 7) === 0 && n < 32) VR.obj(q, v, 0xC000, n, vr.pal, 0, x - hx, y + 1 - hy, op); } var m = 0; for (i = 0; i < 2304; i += 3) if (q.px[i]) m++; if (m > 40) L.hero = q.done(); L.spr = { c: p.done(), x: V.cx, y: V.cy }; }
  function table(b) { var o = []; for (var s = 0; s < 34; s++) { var a = s * 0x41; if (!b[a]) continue; o.push({ s: s, t: b[a + 6], k: b[a + 7], x: u16(b, a + 0x1F), y: s16(b, a + 0x22), c: b[a + 3] | b[a + 4] << 8 | b[a + 5] << 16 }); } L.objs = o; }
  L.tick = function (V) {
    age++; if (!L.play(V)) { steady = 0; L.objs = []; if (V.mode !== 4) { key = ""; L.now = L.spr = null; } return; } if (steady < 3) { steady++; return; } var k = V.idx + ":" + V.b0 + ":" + V.sw + ":" + V.sh; if (k !== key && !busy) { key = k; L.stage = null; L.now = null; load(V); } else if (age % 8 === 0) vram();
    if (!sb && vr) { sb = true; VR.many([[VR.OAM, 544], [VR.VRAM + 0xC000, 0x400]], function (a) { sb = false; if (a && L.play(DS.V)) sprites(a[0], a[1]); }); }
    if (!ob) { ob = true; DS.read(0x7E043C, 0x41 * 34, function (b) { ob = false; if (b) { table(b); if (L.each) L.each(); } }); }
  };
  return L;
})();
