/* スーパードンキーコング：コースの全体図を，カートリッジの中の並び（32×32 のマス）と，いまの VRAM の絵・色から，その場で組み立てる（素材のファイルは無い）．番地は NOTES.md
 *   LV.course … {id, name, bonus, x0, y0, w, h, vert, objs:[{t, x, y, n}], half:半分の大きさの全体図, ready}
 *   LV.draw(x, y, w, h, 倍率, ox, oy) … 図の (ox, oy) からを画面の枠に描く
 *   LV.pos(V) … 先頭のコングの，図の中の位置 */
window.LV = (function () {
  "use strict";
  var L = { course: null, table: {}, flags: null, names: {} }, busy = false, age = 0, key = "", still = 0;
  L.MAIN = [0x16, 0x0C, 0x01, 0xBF, 0x17, 0x2E, 0x07, 0x31, 0x42, 0x22, 0xD0, 0xA5, 0xA4, 0x43, 0x0D, 0xCE, 0x40, 0x24, 0x3E, 0x6D, 0xA7, 0x41, 0x12, 0x2F, 0x18, 0x27, 0x36, 0xD9, 0x30, 0x2B, 0x0A, 0x14, 0xDE];
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  // ---- 置いてある物の表 ----  $FD8000 に，コース番号ごとの場所．8 バイトずつ（種類の組，横，縦，はじめの設定 $B5xxxx）
  var P = null, OB = null, IN = null, romBusy = false, list = {};
  L.init = function () {
    if (P || romBusy) return; romBusy = true;
    VR.many([[0xFD8000, 0x8000], [0xF58000, 0x8000]], function (a) { romBusy = false; if (!a) return; P = a[0]; IN = a[1]; });
  };
  function ptr(id) { return u16(P, id * 2); }
  function setup(p, out, deep) {      // はじめの設定＝(番地, 値) の並び．$8000 で終わり，$8200 はほかの設定を読みこむ
    var o = p - 0x8000, i; if (o < 0) return out; for (i = 0; i < 60 && o + 4 <= IN.length; i++) { var a = u16(IN, o), v = u16(IN, o + 2); o += 4; if (a === 0x8000) break; if (a === 0x8200) { if (deep < 5) setup(v, out, deep + 1); continue; } if (a >= 0x8000) { if (a === 0x8800) out.pal = v; if (a === 0x9700 || a === 0x8800 || a === 0x8100) continue; break; } out[a] = v; } return out;
  }
  var KIND = { 0x15: "bunch", 0x34: "balloon", 0x26: "dk", 0x4A: "star", 0x18: "crate", 0x45: "token", 0x6A: "exit", 0x6B: "exit" }, LET = { 0xA583: "K", 0xA58F: "O", 0xA59B: "N", 0xA5A7: "G" };
  L.objects = function (id) {
    if (!P) return []; if (list[id]) return list[id]; var p = ptr(id) - 0x8000, out = [], i; if (p < 0x1C0) return (list[id] = out);
    for (i = 0; i < 300 && p + 8 <= P.length && u16(P, p); i++, p += 8) { var x = u16(P, p + 2), y = u16(P, p + 4), n = u16(P, p + 6), s = u16(P, p) === 5 ? {} : setup(n, {}, 0), t = LET[n] ? "letter" : KIND[s[0x0D57]]; if (s[0x12EB]) out.push({ t: "bonus", x: x, y: y, n: s[0x12EB], barrel: s[0x0D57] === 0x38 }); else if (t) out.push({ t: t, x: x, y: y, n: LET[n] || (t === "balloon" ? (s.pal - 0x8878) / 30 : 0) }); }
    var seen = {}; return (list[id] = out.filter(function (o) { var k = o.t + o.x + "," + o.y; if (seen[k]) return false; seen[k] = 1; return true; }));
  };
  // 途中からの始まりやボーナスの番号でも，元のコースの番号を返す（置いてある物の表が同じ所を指す）
  L.main = function (id) { if (!P) return id; if (L.MAIN.indexOf(id) >= 0) return id; var p = ptr(id); for (var i = 0; i < L.MAIN.length; i++) if (ptr(L.MAIN[i]) === p) return L.MAIN[i]; return -1; };
  L.bonuses = function (id) { return L.objects(id).filter(function (o) { return o.t === "bonus"; }); };
  L.found = function (id, n) { return !!(L.flags && L.flags[id] >> n & 1); };
  L.cleared = function (id) { return !!(L.flags && L.flags[id] & 1); };
  // ---- 図 ----
  function bake(C, e) {      // 32×32 のマス1つ
    var t = C.tiles[e]; if (t !== undefined) return t; var p = { w: 32, h: 32, px: new Uint32Array(1024) }, o = (e & 0x3FFF) * 32, x, y; if (o + 32 > C.mt.length) return (C.tiles[e] = null);
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) VR.sfc(p, C.vram, C.chr, u16(C.mt, o + ((e & 0x8000 ? 3 - y : y) * 4 + (e & 0x4000 ? 3 - x : x)) * 2) ^ (e & 0xC000), 4, C.pal, x * 8, y * 8);
    for (x = 0; x < 1024; x++) if (p.px[x]) return (C.tiles[e] = p.px); return (C.tiles[e] = null);
  }
  function cell(C, cx, cy) { var o = C.vert ? (cy * 64 + cx) * 2 : (cx * 16 + cy) * 2; o -= C.off; return o >= 0 && o + 1 < C.map.length ? u16(C.map, o) : 0; }
  function chunk(C, i, j) {      // 256×512 の原寸の一枚
    var k = i + "," + j, c = C.chunks[k]; if (c) { c.age = DS.tick; return c.c; } var p = VR.pic(256, 512), x, y, r, q;
    for (y = 0; y < 16; y++) for (x = 0; x < 8; x++) { var cx = C.x0 / 32 + i * 8 + x, cy = C.y0 / 32 + j * 16 + y; if (!C.vert && cy > 15 || cx * 32 >= C.x0 + C.w || cy < C.y0 / 32 || cy * 32 >= C.y0 + C.h) continue; var t = bake(C, cell(C, cx, cy)); if (t) for (r = 0; r < 32; r++) { q = (y * 32 + r) * 256 + x * 32; p.px.set(t.subarray(r * 32, r * 32 + 32), q); } }
    C.chunks[k] = { c: p.done(), age: DS.tick }; var ks = Object.keys(C.chunks); if (ks.length > 14) { ks.sort(function (a, b) { return C.chunks[a].age - C.chunks[b].age; }); delete C.chunks[ks[0]]; } return C.chunks[k].c;
  }
  function half(C) {      // 半分の大きさの全体図を少しずつ
    if (!C.half) { C.half = DK.mk(Math.ceil(C.w / 2), Math.ceil(C.h / 2)); C.hg = C.half.getContext("2d"); C.im = C.hg.createImageData ? C.hg.createImageData(16, 16) : null; C.at = 0; C.cw = C.w >> 5; C.ch = C.h >> 5; }
    if (!C.im || !C.im.data || !C.im.data.buffer) { C.ready = true; return; } var buf = C.buf || (C.buf = new Uint32Array(C.im.data.buffer)), end = Math.min(C.cw * C.ch, C.at + 420), x, y;
    for (; C.at < end; C.at++) { var cx = C.vert ? C.at % C.cw : C.at / C.ch | 0, cy = C.vert ? C.at / C.cw | 0 : C.at % C.ch, t = bake(C, cell(C, cx + C.x0 / 32, cy + C.y0 / 32)); if (!t) continue; for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var o = y * 64 + x * 2, a = t[o], b = t[o + 1], c = t[o + 32], d = t[o + 33], n = !!a + !!b + !!c + !!d; buf[y * 16 + x] = n < 2 ? 0 : (0xFF000000 | (((a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255)) / n | 0) << 16 | (((a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255)) / n | 0) << 8 | ((a & 255) + (b & 255) + (c & 255) + (d & 255)) / n | 0) >>> 0; } C.hg.putImageData(C.im, cx * 16, cy * 16); }
    if (C.at >= C.cw * C.ch) { C.ready = true; var n = 0, sum = 0; Object.keys(C.tiles).forEach(function (k) { var t = C.tiles[k]; if (t) for (var i = 5; i < 1024; i += 37) if (t[i]) { n++; sum += (t[i] & 255) + (t[i] >> 8 & 255) + (t[i] >> 16 & 255); } }); sum /= Math.max(1, n) * 3; C.lum = sum; C.dark = sum < 26 ? 1 : sum < 36 ? 0.6 : 0; }
  }
  L.step = function () { var C = L.course; if (C && !C.ready) half(C); };
  function load(V) {
    var k = key, id = V.lv; busy = true;
    VR.many([[0x7E00D3, 3], [0x7E1B21, 0x18], [VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]], function (a) {
      if (!a || k !== key) { busy = false; return; } var rt = u16(a[1], 0), mp = a[0][0] | a[0][1] << 8 | a[0][2] << 16, vert = rt !== 0x800D, mt = rt === 0x8168 ? 0xD00000 : (mp & 0xFF0000) | u16(a[1], 2), lo = u16(a[1], 0x14), hi = u16(a[1], 0x16), main = L.main(id), O = main >= 0 ? L.objects(main) : L.objects(id);
      var C = { id: main, raw: id, vert: vert, key: k, tiles: {}, chunks: {}, vram: a[2], pal: VR.rgb(a[3]), chr: (a[4][11] & 15) << 13, objs: O.map(function (o) { return { t: o.t, n: o.n, barrel: o.barrel, x: o.x, y: (vert ? 0x7000 : 512) - o.y }; }), bank: mp >> 16 };
      if (vert) { var ys = O.filter(function (o) { return o.y; }).map(function (o) { return 0x7000 - o.y; }), a0 = Math.max(0, Math.min.apply(null, ys.concat([V.cy])) - 96) & ~31, a1 = Math.max.apply(null, ys.concat([V.cy + 224])) + 96 & ~31; C.x0 = 0; C.w = 2048; C.y0 = a0; C.h = a1 - a0; C.off = (a0 >> 5) * 128; }
      else { C.x0 = lo & ~31; C.w = ((hi + 256 + 31) & ~31) - C.x0; C.y0 = 0; C.h = 512; C.off = C.x0; if (hi < lo || C.w > 0x5000) { busy = false; return; } if (main < 0 && C.w <= 512) { C.small = true; C.y0 = Math.min(256, V.cy > 0x7FFF ? 0 : V.cy & ~31); C.h = 256; } }      // ボスの部屋など画面1〜2枚の所は，並びに関係のない絵も入っているので，カメラの映す所だけ
      var len = vert ? (C.h >> 5) * 128 : C.w;      // 横のコースは1列 16 マス＝32 バイト
      VR.many([[mp + C.off, len], [mt, Math.min(0x8000, 0x10000 - (mt & 0xFFFF))]], function (b) { busy = false; if (!b || k !== key) return; C.map = b[0]; C.mt = b[1]; L.course = C; if (id === 0x5C) { C.objs = []; C.h = 224; C.pic = DK.mk(8, 8); C.ready = true; VR.sfcBg(function (c) { if (c) C.pic = c; }, 0); return; }      // ドンキーの家は，マスの並びを使わない1枚の絵
        VR.sfcBg(function (c, i) { if (c && i.mode === 1) C.bg = c; }, 1); });
    });
  }
  L.playing = function (V) { return V.rt === 0x800D || V.rt === 0x8168 || V.rt === 0x831B; };
  L.onmap = function (V) { return V.rt === 0 && (V.sc & 0xFC) === 0x7C; };
  L.pos = function (V) { var C = L.course, d = V.act === 2, x = d ? V.x2 : V.x1, y = d ? V.y2 : V.y1; if (x > 0xF000) x -= 0x10000; if (y > 0xF000) y -= 0x10000; return C ? [x - C.x0, (C.vert ? 0x7000 : 512) - y - C.y0] : [0, 0]; };
  L.draw = function (x, y, w, h, s, ox, oy, full) {
    var g = DS.g, C = L.course; if (!C) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    var sky = { 0xD9: ["#28489c", "#8898c8", "#101c10"], 0xDA: ["#2c1408", "#0c0604"], 0xE0: ["#486cb0", "#b0a0c0"], 0xC3: ["#183818", "#0c1808"], 0xE9: ["#102878", "#081040"], 0xE1: ["#4858a8", "#182048"] }[C.bank] || ["#1c1c24", "#08080c"]; g.fillStyle = DK.grad(g, 0, y, 0, y + h, sky); g.fillRect(x, y, w, h); g.imageSmoothingEnabled = true;
    if (C.bg) { var bw = C.bg.width * s, bh = Math.max(h, C.bg.height * s), bx = -((ox * s / 2) % bw); for (; bx < w; bx += bw) g.drawImage(C.bg, x + bx, y, bw, bh); g.fillStyle = "rgba(6,10,26,.3)"; g.fillRect(x, y, w, h); }
    if (C.pic) { g.drawImage(C.pic, 0, 0, Math.min(256, C.pic.width), Math.min(224, C.pic.height), x - ox * s, y - oy * s, C.w * s, C.h * s); g.restore(); return; }
    for (var pass = 0; pass < (C.dark ? 2 : 1); pass++) { if (pass) { g.globalCompositeOperation = "lighter"; g.globalAlpha = C.dark; }      // 暗いコースは，図だけ明るくする
    if (!full || s < 0.2) { if (C.half) g.drawImage(C.half, x - ox * s, y - oy * s, C.half.width * 2 * s, C.half.height * 2 * s); }
    else { var i0 = Math.max(0, Math.floor(ox / 256)), i1 = Math.min(Math.ceil(C.w / 256) - 1, Math.floor((ox + w / s) / 256)), j0 = Math.max(0, Math.floor(oy / 512)), j1 = Math.min(Math.ceil(C.h / 512) - 1, Math.floor((oy + h / s) / 512)); for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) g.drawImage(chunk(C, i, j), x + (i * 256 - ox) * s, y + (j * 512 - oy) * s, 256 * s + 0.3, 512 * s + 0.3); } }
    g.restore();
  };
  // ---- コースの名前：世界の地図の上に出る字を写す ----
  function name(V) {
    var id = L.here(V); if (id < 0) return;
    VR.many([[VR.OAM, 512], [VR.VRAM + 0x1000, 0x400], [VR.PAL + 256, 256]], function (a) {
      if (!a || !L.onmap(DS.V) || DS.V.lv !== V.lv) return; var i, hit = 0, set = 2; for (i = 0; i < 128; i++) if (a[0][i * 4 + 2] >= 0x80 && a[0][i * 4 + 2] < 0xA0 && a[0][i * 4 + 1] === 16) { hit++; set = a[0][i * 4 + 3] >> 1 & 7; } if (hit < 10) return;
      var p = VR.pic(128, 16), c = new Uint32Array(256), n = 0; c.set(VR.rgb(a[2]), 128); for (i = 0; i < 32; i++) VR.obj(p, a[1], 0, i, c, set, (i >> 1) * 8, (i & 1) * 8); for (i = 0; i < 2048; i++) if (p.px[i] >>> 0 > 0xFF404040) n++; if (n < 60) return;
      var sig = Array.prototype.join.call(a[1]).length + ":" + n; if (L.names[id] && L.names[id].sig === sig) return; if (nameTry !== id + sig) { nameTry = id + sig; return; } var cv = p.done(); cv.sig = sig; L.names[id] = cv; if (L.onname) L.onname(id, cv);
    });
  }
  var nameTry = "", stand = 0, stood = -1;
  L.here = function (V) { return L.MAIN.indexOf(V.lv) >= 0 || V.lv >= 0xE0 && V.lv <= 0xE5 ? V.lv : -1; };      // 世界の地図で乗っているコース（道を歩く間は別の番号になる）
  L.tick = function (V, first) {
    age++; if (!P) { if (age % 5 === 1) L.init(); return; } if (first) { key = ""; L.course = null; still = 0; }
    if (age % 8 === 1) DS.read(0x7E0593, 0x100, function (b) { if (b) L.flags = b; });
    if (L.playing(V)) { var k = V.lv + ":" + V.lo + ":" + V.hi + ":" + V.rt; if (k !== key) { key = k; still = 0; L.course = null; } else still++; if (still >= 4 && !L.course && !busy && (still < 60 || still % 20 === 0)) load(V); if (L.course && still === 30) { L.course.fresh = true; key = k; var old = L.course; busy = true; VR.many([[VR.VRAM, 0x10000], [VR.PAL, 256]], function (a) { busy = false; if (a && old === L.course) { old.vram = a[0]; old.pal = VR.rgb(a[1]); old.tiles = {}; old.chunks = {}; old.at = 0; old.ready = false; } }); } }
    else { if (key) { key = ""; L.course = null; } still = 0; if (L.onmap(V)) { stand = V.lv === stood ? stand + 1 : 0; stood = V.lv; if (stand > 6 && age % 4 === 0) name(V); } }
  };
  return L;
})();
