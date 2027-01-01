/* スーパードンキーコング2：コースの全体図を，本体 RAM に広げてある並び（$7F0000〜）と 32×32 のマスの表，いまの VRAM の絵と色から組み立てる（素材のファイルは無い）．番地は NOTES.md
 *   LV.course … {id, w, h, objs:[{t, x, y, n}], half:半分の大きさの全体図, ready}
 *   LV.draw(x, y, w, h, 倍率, ox, oy) … 図の (ox, oy) からを画面の枠に描く */
window.LV = (function () {
  "use strict";
  var L = { course: null, names: {} }, busy = false, age = 0, key = "", still = 0;
  L.MAIN = [3, 4, 5, 0xC, 1, 0x15, 2, 0xB, 7, 8, 0xA, 0x14, 0x16, 0x17, 0x18, 0x19, 0x2C, 0x2D, 0x2E, 0x2F, 0x23, 0x24, 0x25, 0x28, 0x29, 0xE, 0xF, 0x10, 0x11, 0x13, 0x62, 0x6C, 0x6D, 0x6E, 0x80, 0x8F, 0x90, 0x96, 0x99, 0x9C, 0x9F];
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  // ---- 置いてある物の表 ----  $FE0000 に番号ごとの場所．8 バイトずつ（分類，横，縦，品物の番号）．品物の番号 → $FBE800 の表 → はじめの設定 $FFxxxx
  var OB = null, IX = null, IN = null, romBusy = false, list = {};
  L.init = function () { if (OB || romBusy) return; romBusy = true; VR.many([[0xFE0000, 0xA000], [0xFBE800, 0x1100], [0xFF0000, 0x10000]], function (a) { romBusy = false; if (!a) return; OB = a[0]; IX = a[1]; IN = a[2]; }); };
  function setup(o, out, deep) { for (var i = 0; i < 60 && o + 4 <= IN.length; i++) { var a = u16(IN, o), v = u16(IN, o + 2); o += 4; if (a === 0x8000) break; if (a === 0x8300) { if (deep < 6) setup(v, out, deep + 1); continue; } if (a === 0x8A00) { out.b = v; break; } if (a < 0x5E || a === 0x8100) out[a] = v; } return out; }
  L.objects = function (id) {
    if (!OB || id >= 0xC0) return []; if (list[id]) return list[id]; var p = u16(OB, id * 2), out = [], i, seen = {}; for (i = 0; i < 400 && p + 8 <= OB.length && u16(OB, p); i++, p += 8) {
      var c = u16(OB, p) & 15, x = u16(OB, p + 2) - 256, y = u16(OB, p + 4) - 256, n = u16(OB, p + 6), t = null, k = 0; if (c !== 1 && c !== 9 && c !== 14 || n > 0x10FE) continue; var s = setup(u16(IX, n), {}, 0), q = s[0];
      if (q === 0x174) { t = "letter"; k = { 1: "K", 2: "O", 4: "N", 8: "G" }[s[0x4C]]; if (!k) t = null; } else if (q === 0x15C) { k = s[0x8100]; t = k === 0x1C3 ? "dkcoin" : k === 0x1C2 ? "krem" : "coin"; } else if (q === 0x154) t = "star"; else if (q === 0x1A8) t = "dk"; else if (q === 0x170) t = "bunch"; else if (q === 0x160) t = "goal"; else if (q === 0x148 && c === 1) t = "crate"; else if (q === 0x140 && s.b & 0x2000) t = s.b & 8 ? "warp" : "bonus"; else if (q === 0x258) t = null;
      if (!t || seen[t + x + "," + y]) continue; seen[t + x + "," + y] = 1; out.push({ t: t, x: x, y: y, n: k });
    } return (list[id] = out);
  };
  // ボーナスの部屋などの番号は，もとのコースではない
  L.isMain = function (id) { return L.MAIN.indexOf(id) >= 0; };
  // ---- 図 ----
  function bake(C, e) {      // 32×32 のマス1つ
    var t = C.tiles[e]; if (t !== undefined) return t; var p = { w: 32, h: 32, px: new Uint32Array(1024) }, o = (e & 0x3FFF) * 32, x, y; if (o + 32 > C.mt.length) return (C.tiles[e] = null);
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) VR.sfc(p, C.vram, C.chr, u16(C.mt, o + ((e & 0x8000 ? 3 - y : y) * 4 + (e & 0x4000 ? 3 - x : x)) * 2) ^ (e & 0xC000), 4, C.pal, x * 8, y * 8);
    for (x = 0; x < 1024; x++) if (p.px[x]) return (C.tiles[e] = p.px); return (C.tiles[e] = null);
  }
  function cell(C, cx, cy) { var o = C.tall ? (cy * C.cols + cx) * 2 : (cx * 16 + cy) * 2; return cx < C.cols && cy < C.rows && o + 1 < C.map.length ? u16(C.map, o) : 0; }
  function chunk(C, i, j) {      // 256×512 の原寸の一枚
    var k = i + "," + j, c = C.chunks[k]; if (c) { c.age = DS.tick; return c.c; } var p = VR.pic(256, 512), x, y, r, q;
    for (y = 0; y < 16; y++) for (x = 0; x < 8; x++) { var t = bake(C, cell(C, i * 8 + x, j * 16 + y)); if (t) for (r = 0; r < 32; r++) { q = (y * 32 + r) * 256 + x * 32; p.px.set(t.subarray(r * 32, r * 32 + 32), q); } }
    C.chunks[k] = { c: p.done(), age: DS.tick }; var ks = Object.keys(C.chunks); if (ks.length > 16) { ks.sort(function (a, b) { return C.chunks[a].age - C.chunks[b].age; }); delete C.chunks[ks[0]]; } return C.chunks[k].c;
  }
  function half(C) {      // 半分の大きさの全体図を少しずつ
    if (!C.half) { C.half = DK.mk(C.w / 2, C.h / 2); C.hg = C.half.getContext("2d"); C.im = C.hg.createImageData ? C.hg.createImageData(16, 16) : null; C.at = 0; }
    if (!C.im || !C.im.data || !C.im.data.buffer) { C.ready = true; return; } var buf = C.buf || (C.buf = new Uint32Array(C.im.data.buffer)), N = C.cols * C.rows, end = Math.min(N, C.at + 460), x, y;
    for (; C.at < end; C.at++) { var cx = C.at % C.cols, cy = C.at / C.cols | 0, t = bake(C, cell(C, cx, cy)); if (!t) { C.hg.clearRect(cx * 16, cy * 16, 16, 16); continue; } for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var o = y * 64 + x * 2, a = t[o], b = t[o + 1], c = t[o + 32], d = t[o + 33], n = !!a + !!b + !!c + !!d; buf[y * 16 + x] = n < 2 ? 0 : (0xFF000000 | (((a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255)) / n | 0) << 16 | (((a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255)) / n | 0) << 8 | ((a & 255) + (b & 255) + (c & 255) + (d & 255)) / n | 0) >>> 0; } C.hg.putImageData(C.im, cx * 16, cy * 16); }
    if (C.at >= N) { C.ready = true; var m = 0, sum = 0; Object.keys(C.tiles).forEach(function (k) { var t = C.tiles[k]; if (t) for (var i = 5; i < 1024; i += 37) if (t[i]) { m++; sum += (t[i] & 255) + (t[i] >> 8 & 255) + (t[i] >> 16 & 255); } }); sum /= Math.max(1, m) * 3; C.lum = sum; C.dark = sum < 26 ? 1 : sum < 36 ? 0.6 : 0; }
  }
  L.step = function () { var C = L.course; if (C && !C.ready) half(C); };
  var LIVE = [[VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]];
  function back(C) {      // 遠景：いま画面に出ている 256×224 を切り出して，1枚おきに裏返して並べる
    var left = 2, got = [], cv = DK.mk(256, 224), g = cv.getContext("2d"); [2, 1].forEach(function (b) { VR.sfcBg(function (c, i) { got[b] = c && i.mode === 1 ? [c, i] : null; if (--left) return; [2, 1].forEach(function (q) { var e = got[q]; if (!e || q === 2 && !(C.main & 4)) return; var w = e[0].width, h = e[0].height, X, Y; for (X = -(e[1].x % w); X < 256; X += w) for (Y = -((e[1].y + 1) % h); Y < 224; Y += h) g.drawImage(e[0], X, Y); C.sky = e[1].back; }); C.bg = cv; }, b); });
  }
  function load(V) {
    var k = key; busy = true; VR.many(LIVE.concat([[0x7F0000, 0x10000]]), function (a) {
      if (!a || k !== key || a[2][0] & 0x80 || (a[2][0] & 15) !== 15 && still < 40) { busy = false; return; } var ty = V.ty & 15, cols = { 5: 16, 4: 32, 6: 96, 7: 80 }[ty] || 0, tall = !!cols, C = { id: V.lv, key: k, tiles: {}, chunks: {}, vram: a[0], pal: VR.rgb(a[1]), chr: (a[2][11] & 15) << 13, main: a[2][0x2C] | a[2][0x2D], objs: L.objects(V.lv), tall: tall };
      C.cols = cols || Math.min(V.tb >> 5, Math.ceil((V.lx + 32) / 32)); C.rows = tall ? Math.min(Math.floor(V.tb / (cols * 2)), Math.ceil((V.ly + 32) / 32)) : 16; if (!C.cols || !C.rows || C.cols > 900) { busy = false; return; } C.w = C.cols * 32; C.h = C.rows * 32; C.map = a[3].subarray(0, V.tb); C.mt = a[3].subarray(V.tb); busy = false; L.course = C; back(C);
    });
  }
  L.playing = function (V) { return (V.k0 === 0xE4 || V.k0 === 0xE8 || V.lead === 0xDE2 || V.lead === 0xE40) && V.tb > 0 && V.lx > 0 && V.k0 !== 8 && V.lv !== 0x61; };
  L.cabin = function (V) { return (V.k0 === 0xE4 || V.k0 === 0xE8) && V.lv > 0 && (V.tb === 0 || V.lv === 0x61); };      // 並びを使わない1枚絵の部屋（船長室のボーナスなど）
  L.onmap = function (V) { return V.k0 === 8 && V.tb === 0 && V.lx === 0; };
  L.pos = function (V) { var d = V.lead === 0xE40; return [(d ? V.x2 : V.x1) - 256, (d ? V.y2 : V.y1) - 256]; };
  L.draw = function (x, y, w, h, s, ox, oy, full) {
    var g = DS.g, C = L.course; if (!C) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); var v = C.sky || 0xFF000000; g.fillStyle = "rgb(" + (v & 255) + "," + (v >> 8 & 255) + "," + (v >> 16 & 255) + ")"; g.fillRect(x, y, w, h); g.imageSmoothingEnabled = true;
    if (C.bg) { var bw = 256 * s, bh = 224 * s, n = Math.floor(Math.max(0, ox) * s * 0.5 / bw), X = n * bw - ox * s * 0.5, r0 = C.tall ? Math.floor(oy * s * 0.5 / bh) : 0, Y0 = C.tall ? r0 * bh - oy * s * 0.5 : 0; if (!C.tall && bh < h) { bw *= h / bh; bh = h; n = Math.floor(ox * s * 0.5 / bw); X = n * bw - ox * s * 0.5; } for (; X < w; X += bw, n++) for (var yy = Y0, r = r0; yy < h; yy += bh, r++) { g.save(); g.translate(x + X, y + yy); if (n & 1) { g.translate(bw, 0); g.scale(-1, 1); } if (r & 1) { g.translate(0, bh); g.scale(1, -1); } g.drawImage(C.bg, 0, 0, bw + 0.4, bh + 0.4); g.restore(); } g.fillStyle = "rgba(4,8,24,.32)"; g.fillRect(x, y, w, h); }
    for (var pass = 0; pass < (C.dark ? 2 : 1); pass++) { if (pass) { g.globalCompositeOperation = "lighter"; g.globalAlpha = C.dark; }      // 暗いコースは，図だけ明るくする
    if (!full || s < 0.2) { if (C.half) g.drawImage(C.half, x - ox * s, y - oy * s, C.w * s, C.h * s); }
    else { var i0 = Math.max(0, Math.floor(ox / 256)), i1 = Math.min(Math.ceil(C.w / 256) - 1, Math.floor((ox + w / s) / 256)), j0 = Math.max(0, Math.floor(oy / 512)), j1 = Math.min(Math.ceil(C.h / 512) - 1, Math.floor((oy + h / s) / 512)); for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) g.drawImage(chunk(C, i, j), x + (i * 256 - ox) * s, y + (j * 512 - oy) * s, 256 * s + 0.3, 512 * s + 0.3); } }
    if (C.lum > 165) { g.globalAlpha = 1; g.globalCompositeOperation = "multiply"; g.fillStyle = "#58689c"; g.fillRect(x, y, w, h); }      // 画面の足し引きで暗くしているコース（水の中の倉など）は，色の表が白っぽいので落ち着かせる
    g.restore();
  };
  // ---- コースの名前：世界の地図の下に出る字（8×8 の人物の絵）を写す ----
  var nameTry = "", stand = 0, stood = -1;
  function name(V) {
    var id = V.lv; if (!L.isMain(id)) return; VR.many([[VR.OAM, 512], [VR.VRAM, 0x4000], [VR.PAL + 256, 256]], function (a) {
      if (!a || !L.onmap(DS.V) || DS.V.lv !== id) return; var i, o = a[0], q = [], x0 = 999, x1 = 0; for (i = 0; i < 64; i++) { var y = o[i * 4 + 1], at = o[i * 4 + 3]; if ((y === 200 || y === 208) && (at & 0xE) === 0xC) { q.push([o[i * 4], y - 200, o[i * 4 + 2] | (at & 1) << 8]); x0 = Math.min(x0, o[i * 4]); x1 = Math.max(x1, o[i * 4] + 8); } }
      if (q.length < 4 || x1 - x0 > 200) return; var p = VR.pic(x1 - x0, 16), c = new Uint32Array(256), n = 0; c.set(VR.rgb(a[2]), 128); q.forEach(function (e) { VR.obj(p, a[1], 0, e[2], c, 6, e[0] - x0, e[1]); }); for (i = 0; i < p.px.length; i++) if (p.px[i]) n++; var sig = (x1 - x0) + ":" + n; if (n < 60 || L.names[id] && L.names[id].sig === sig) return; if (nameTry !== id + sig) { nameTry = id + sig; return; } var cv = p.done(); cv.sig = sig; L.names[id] = cv; if (L.onname) L.onname(id, cv);
    });
  }
  L.tick = function (V, first) {
    age++; if (!OB) { if (age % 5 === 1) L.init(); return; } if (first) { key = ""; L.course = null; still = 0; }
    if (L.playing(V)) { var k = V.lv + ":" + V.tb + ":" + V.lx + ":" + V.ly; if (k !== key) { key = k; still = 0; L.course = null; } else still++; if (still >= 4 && !L.course && !busy && (still < 60 || still % 20 === 0)) load(V);
      var C = L.course; if (C && still === 30) VR.many(LIVE, function (a) { if (a && C === L.course && (a[2][0] & 143) === 15) { C.vram = a[0]; C.pal = VR.rgb(a[1]); C.tiles = {}; C.chunks = {}; C.at = 0; C.ready = false; back(C); } }); }
    else { if (key) { key = ""; L.course = null; } still = 0; if (L.onmap(V)) { stand = V.lv === stood ? stand + 1 : 0; stood = V.lv; if (stand > 6 && age % 4 === 0) name(V); } }
  };
  return L;
})();
