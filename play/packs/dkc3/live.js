/* スーパードンキーコング3：コースの全体図を，本体 RAM に広げてある並び（$7F0000〜）と 32×32 のマスの表，いまの VRAM の絵と色から組み立てる（素材のファイルは無い）．番地は NOTES.md
 *   LV.course … {id, w, h, objs:[{t, x, y, n, k}], half:半分の大きさの全体図, ready}
 *   LV.draw(x, y, w, h, 倍率, ox, oy) … 図の (ox, oy) からを画面の枠に描く
 *   LV.worlds … [[コースの番号 …] × 8 つの世界]（ROM の世界の地図の表から）／LV.flags … $7E0638＋番号の印 */
window.LV = (function () {
  "use strict";
  var L = { course: null, names: {}, worlds: null, nodes: null, flags: null }, busy = false, age = 0, key = "", still = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  // ---- 置いてある物の表 ----  $FE0000 に番号ごとの場所．8 バイトずつ（分類，横，縦，品物の番号）．品物の番号 → $FF0040 の表 → はじめの設定 $FFxxxx
  var OB = null, IN = null, romBusy = false, list = {}, MAPS = DS.tag === "v11" ? 0xF4CF24 : 0xF4CF00, M0 = MAPS & 0xFFFF;      // 地図の表は，1.1版だけ $24 後ろ
  L.init = function () { if (OB || romBusy) return; romBusy = true; VR.many([[0xFE0000, 0x10000], [0xFF0000, 0x10000], [MAPS, 0x900]], function (a) { romBusy = false; if (!a) return; OB = a[0]; IN = a[1]; nodes(a[2]); }); };
  function nodes(m) {      // 世界の地図の止まる所：11 バイトずつ．2 バイトめがコースの番号，1 バイトめの上の印が立っていれば店など
    var w, k, at = function (p) { return u16(m, p - M0); }; L.nodes = []; L.worlds = [];
    for (w = 0; w < 9; w++) { var b = at(at(M0 + 0x1B + w * 2) + 6), q = [], c = []; for (k = 0; k < 24; k++) { var o = b - M0 + k * 11; if (o < 0 || o + 11 > m.length || m[o] === 255 && m[o + 1] === 255) break; q.push(m[o] & 0x80 ? -1 : m[o + 1]); if (w && L.isMain(m[o + 1]) && !(m[o] & 0x80)) c.push(m[o + 1]); } L.nodes.push(q); if (w) L.worlds.push(c); }
  }
  function setup(o, out, deep) {      // 1つめの字が命令，あとの 2 バイトが値．$F9・$F4 はほかの設定を読みこむ，$FF は種類，$EF・$F0 で終わり，$EF より小さければ人物の表のその場所へ
    for (var i = 0; i < 60 && o + 3 <= IN.length; i++) { var c = IN[o], v = u16(IN, o + 1); if (c === 0xEF || c === 0xF0) break; o += 3; if (c === 0xF9 || c === 0xF4) { if (c === 0xF4) o += 9; if (deep < 6) setup(v, out, deep + 1); } else if (c === 0xFF) out.k = v; else if (c < 0xEF) out[c] = v; } return out;
  }
  L.objects = function (id) {
    if (!OB || id >= 0xA1) return []; if (list[id]) return list[id]; var p = u16(OB, id * 2), out = [], i; for (i = 0; i < 500 && p + 8 <= OB.length && u16(OB, p); i++, p += 8) {
      var c = u16(OB, p) & 15, x = u16(OB, p + 2) - 256, y = u16(OB, p + 4) - 256, n = u16(OB, p + 6), t = null, k = 0; if (n > 0xBFE) continue; var s = setup(u16(IN, 0x40 + n), {}, 0), q = s.k;
      if (q === 0x294) { k = { 1: "K", 2: "O", 4: "N", 8: "G" }[s[0x66]]; t = k ? "letter" : null; } else if (q === 0x284) t = "coin"; else if (q === 0x298 && c === 1) t = "bunch"; else if (q === 0x29C) { t = "balloon"; k = s[0x5C]; } else if (q === 0x2BC) t = "star"; else if (q === 0x2CC || q === 0x2C4) t = "dk"; else if (q === 0x190) t = "koin"; else if (q === 0x124) t = "goal";
      else if (q === 0x2B4) { var cb = s[0x4A], z = s[0x4C]; if (cb === 0x2DA3 || cb === 0x2DDB) { t = "bonus"; k = z; } else if (cb === 0x2DEF && z === 0x84) t = "warp"; else if (cb >= 0x2DAD && cb <= 0x2DD1) t = "animal"; }
      if (t && x > -64 && y > -64) out.push({ t: t, x: x, y: y, n: k, i: i });
    } return (list[id] = out);
  };
  L.isMain = function (id) { return id >= 0x25 && id <= 0x4C; };
  // ---- 図 ----
  function bake(C, e) {      // 32×32 のマス1つ
    var t = C.tiles[e]; if (t !== undefined) return t; var p = { w: 32, h: 32, px: new Uint32Array(1024) }, o = (e & 0x3FFF) * 32, x, y; if (o + 32 > C.mt.length) return (C.tiles[e] = null);
    for (y = 0; y < 4; y++) for (x = 0; x < 4; x++) VR.sfc(p, C.vram, C.chr, u16(C.mt, o + ((e & 0x8000 ? 3 - y : y) * 4 + (e & 0x4000 ? 3 - x : x)) * 2) ^ (e & 0xC000), 4, C.pal, x * 8, y * 8);
    for (x = 0; x < 1024; x++) if (p.px[x]) return (C.tiles[e] = p.px); return (C.tiles[e] = null);
  }
  function cell(C, cx, cy) { var o = C.tall ? (cy * C.cols + cx) * 2 : (cx * C.rows + cy) * 2; return cx < C.cols && cy < C.rows && o + 1 < C.map.length ? u16(C.map, o) : 0; }
  function chunk(C, i, j) {      // 256×512 の原寸の一枚
    var k = i + "," + j, c = C.chunks[k]; if (c) { c.age = DS.tick; return c.c; } var p = VR.pic(256, 512), x, y, r, q;
    for (y = 0; y < 16; y++) for (x = 0; x < 8; x++) { var t = bake(C, cell(C, i * 8 + x, j * 16 + y)); if (t) for (r = 0; r < 32; r++) { q = (y * 32 + r) * 256 + x * 32; p.px.set(t.subarray(r * 32, r * 32 + 32), q); } }
    C.chunks[k] = { c: p.done(), age: DS.tick }; var ks = Object.keys(C.chunks); if (ks.length > 16) { ks.sort(function (a, b) { return C.chunks[a].age - C.chunks[b].age; }); delete C.chunks[ks[0]]; } return C.chunks[k].c;
  }
  function half(C) {      // 半分の大きさの全体図を少しずつ
    if (!C.half) { C.half = DK.mk(C.w / 2, C.h / 2); C.hg = C.half.getContext("2d"); C.im = C.hg.createImageData ? C.hg.createImageData(16, 16) : null; C.at = 0; }
    if (!C.im || !C.im.data || !C.im.data.buffer) { C.ready = true; return; } var buf = C.buf || (C.buf = new Uint32Array(C.im.data.buffer)), N = C.cols * C.rows, end = Math.min(N, C.at + 460), x, y;
    for (; C.at < end; C.at++) { var cx = C.at % C.cols, cy = C.at / C.cols | 0, t = bake(C, cell(C, cx, cy)); if (!t) { C.hg.clearRect(cx * 16, cy * 16, 16, 16); continue; } for (y = 0; y < 16; y++) for (x = 0; x < 16; x++) { var o = y * 64 + x * 2, a = t[o], b = t[o + 1], c = t[o + 32], d = t[o + 33], n = !!a + !!b + !!c + !!d; buf[y * 16 + x] = n < 2 ? 0 : (0xFF000000 | (((a >> 16 & 255) + (b >> 16 & 255) + (c >> 16 & 255) + (d >> 16 & 255)) / n | 0) << 16 | (((a >> 8 & 255) + (b >> 8 & 255) + (c >> 8 & 255) + (d >> 8 & 255)) / n | 0) << 8 | ((a & 255) + (b & 255) + (c & 255) + (d & 255)) / n | 0) >>> 0; } C.hg.putImageData(C.im, cx * 16, cy * 16); }
    if (C.at >= N) { C.ready = true; var m = 0, sum = 0; Object.keys(C.tiles).forEach(function (k) { var t = C.tiles[k]; if (t) for (var i = 5; i < 1024; i += 37) if (t[i]) { m++; sum += (t[i] & 255) + (t[i] >> 8 & 255) + (t[i] >> 16 & 255); } }); sum /= Math.max(1, m) * 3; C.lum = sum; C.dark = sum < 18 ? 1 : sum < 30 ? 0.8 : sum < 42 ? 0.45 : 0; }
  }
  L.step = function () { var C = L.course; if (C && !C.ready) half(C); };
  var LIVE = [[VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]];
  // コースの絵が乗っている背景：絵の置き場が $4000 の方（両方とも $4000 なら 1 枚め）
  function levelBg(r) { return (r[11] & 15) === 2 ? 0 : 1; }
  function back(C) {      // 遠景：いま画面に出ている 256×224 を切り出して，1枚おきに裏返して並べる
    var far = [2, C.bgn ? 0 : 1], left = 2, got = [], cv = DK.mk(256, 224), g = cv.getContext("2d"); far.forEach(function (b) { VR.sfcBg(function (c, i) { got[b] = c && i.mode === 1 ? [c, i] : null; if (--left) return; far.forEach(function (q) { var e = got[q]; if (!e || !(C.main & 1 << q) || q === 2 && !(C.main & 4)) return; var w = e[0].width, h = e[0].height, X, Y; for (X = -(e[1].x % w); X < 256; X += w) for (Y = -((e[1].y + 1) % h); Y < 224; Y += h) g.drawImage(e[0], X, Y); C.sky = e[1].back; }); C.bg = cv; }, b); });
  }
  var WIDE = { 4: 32, 5: 16, 6: 96, 7: 80, 9: 96 };
  function load(V) {
    var k = key; busy = true; VR.many(LIVE.concat([[0x7F0000, 0x10000]]), function (a) {
      if (!a || k !== key || (a[2][0] & 143) !== 15) { busy = false; return; } var ty = V.ty & 15, cols = WIDE[ty] || 0, tall = !!cols, C = { id: V.c0, key: k, tiles: {}, chunks: {}, vram: a[0], pal: VR.rgb(a[1]), chr: 0x4000, bgn: levelBg(a[2]), main: a[2][0x2C] | a[2][0x2D], objs: L.objects(V.c0), tall: tall }, n = V.tb >> 1;
      C.rows = tall ? n / cols | 0 : ty === 1 ? 32 : 16; C.cols = tall ? cols : n / C.rows | 0; if (!C.cols || !C.rows || C.cols > 900) { busy = false; return; } C.w = C.cols * 32; C.h = C.rows * 32; C.map = a[3].subarray(0, V.tb); C.mt = a[3].subarray(V.tb); busy = false; L.course = C; trimRows(C); back(C);
    });
  }
  function trimRows(C) {      // 図の下の，何も置かれていない行を落とす（空の並びが広く続くコースがある）
    if (!C.tall) return; var y, x, last = C.rows - 1; for (y = C.rows - 1; y > 0; y--) { var used = {}, n = 0; for (x = 0; x < C.cols; x++) { var e = cell(C, x, y) & 0x3FFF; if (!used[e]) { used[e] = 1; n++; } } if (n > 1) { last = y; break; } } C.rows = last + 1; C.h = C.rows * 32;
  }
  L.playing = function (V) { return V.tb > 0 && V.c0 >= 0x1D && V.c0 <= 0xA0 && V.k0 !== 0x304 && V.k0 !== 0x310; };
  L.boss = function (V) { return V.c0 >= 0x1D && V.c0 <= 0x24 && V.k0 !== 0x304 && V.k0 !== 0x310; };      // 雪玉合戦と最後の2戦は，並びを使わない部屋（tb が 0）
  L.onmap = function (V) { return V.k0 === 0x304 && V.tb === 0; };
  // 世界の地図で乗っているコースの番号（店や洞くつの上なら -1）
  L.under = function (V) { var q = L.nodes && L.onmap(V) && V.world > 0 && V.world < 9 && L.nodes[V.world]; return q && L.isMain(q[V.node & 0xFF]) ? q[V.node & 0xFF] : -1; };
  L.pos = function (V) { var d = V.lead === 0x8EC; return [(d ? V.x2 : V.x1) - 256, (d ? V.y2 : V.y1) - 256]; };
  L.draw = function (x, y, w, h, s, ox, oy, full) {
    var g = DS.g, C = L.course; if (!C) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); var v = C.sky || 0xFF000000; g.fillStyle = "rgb(" + (v & 255) + "," + (v >> 8 & 255) + "," + (v >> 16 & 255) + ")"; g.fillRect(x, y, w, h); g.imageSmoothingEnabled = true;
    if (C.bg) { var bw = 256 * s, bh = 224 * s, n = Math.floor(Math.max(0, ox) * s * 0.5 / bw), X = n * bw - ox * s * 0.5, r0 = C.tall ? Math.floor(oy * s * 0.5 / bh) : 0, Y0 = C.tall ? r0 * bh - oy * s * 0.5 : 0; if (!C.tall && bh < h) { bw *= h / bh; bh = h; n = Math.floor(ox * s * 0.5 / bw); X = n * bw - ox * s * 0.5; } for (; X < w; X += bw, n++) for (var yy = Y0, r = r0; yy < h; yy += bh, r++) { g.save(); g.translate(x + X, y + yy); if (n & 1) { g.translate(bw, 0); g.scale(-1, 1); } if (r & 1) { g.translate(0, bh); g.scale(1, -1); } g.drawImage(C.bg, 0, 0, bw + 0.4, bh + 0.4); g.restore(); } g.fillStyle = "rgba(4,8,24,.32)"; g.fillRect(x, y, w, h); }
    for (var pass = 0; pass < (C.dark ? 2 : 1); pass++) { if (pass) { g.globalCompositeOperation = "lighter"; g.globalAlpha = C.dark; }      // 暗いコースは，図だけ明るくする
    if (!full || s < 0.2) { if (C.half) g.drawImage(C.half, x - ox * s, y - oy * s, C.half.width * 2 * s, C.half.height * 2 * s); }
    else { var i0 = Math.max(0, Math.floor(ox / 256)), i1 = Math.min(Math.ceil(C.w / 256) - 1, Math.floor((ox + w / s) / 256)), j0 = Math.max(0, Math.floor(oy / 512)), j1 = Math.min(Math.ceil(C.h / 512) - 1, Math.floor((oy + h / s) / 512)); for (var i = i0; i <= i1; i++) for (var j = j0; j <= j1; j++) g.drawImage(chunk(C, i, j), x + (i * 256 - ox) * s, y + (j * 512 - oy) * s, 256 * s + 0.3, 512 * s + 0.3); } }
    g.restore();
  };
  // ---- 取った物：物ごとの印 $7E6180（人物の表の番地）．印があるのに，そこにもう居なければ取った後 ----
  function taken() { var C = L.course; if (!C || !C.objs.length) return; VR.many([[0x7E6180, 1024], [0x7E0878, 0x1000]], function (a) { if (!a || C !== L.course) return; C.objs.forEach(function (o) { if (o.i > 511) return; var f = u16(a[0], o.i * 2) & 0x1FFF, q = f - 0x878 + 8; o.gone = f >= 0x878 && q + 2 < 0x1000 && u16(a[1], q) !== o.i + 1; }); }); }
  // ---- コースの名前：世界の地図の下に出る字（16×16 の人物の絵）を写す ----
  var nameTry = "", stand = 0, stood = -1;
  function name(id) {
    VR.many([[VR.OAM, 512], [VR.VRAM, 0x4000], [VR.PAL + 256, 256]], function (a) {
      if (!a || L.under(DS.V) !== id) return; var i, o = a[0], q = [], x0 = 999, x1 = 0; for (i = 0; i < 128; i++) { var y = o[i * 4 + 1], at = o[i * 4 + 3]; if (y === 200 && (at & 0x31) === 0x30) { q.push([o[i * 4], o[i * 4 + 2], at >> 1 & 7]); x0 = Math.min(x0, o[i * 4]); x1 = Math.max(x1, o[i * 4] + 16); } }
      if (q.length < 1 || x1 - x0 > 240) return; var p = VR.pic(x1 - x0, 16), c = new Uint32Array(256), n = 0; c.set(VR.rgb(a[2]), 128); q.forEach(function (e) { VR.obj(p, a[1], 0, e[1], c, e[2], e[0] - x0, 0, { w: 2 }); }); for (i = 0; i < p.px.length; i++) if (p.px[i]) n++; var sig = (x1 - x0) + ":" + n; if (n < 60 || L.names[id] && L.names[id].sig === sig) return; if (nameTry !== id + sig) { nameTry = id + sig; return; } var cv = p.done(); cv.sig = sig; L.names[id] = cv; if (L.onname) L.onname(id, cv);
    });
  }
  L.tick = function (V, first) {
    age++; if (!OB) { if (age % 5 === 1) L.init(); return; } if (first) { key = ""; L.course = null; still = 0; }
    if (age % 5 === 2 && (L.playing(V) || L.onmap(V))) DS.read(0x7E0638, 0x50, function (b) { if (b) L.flags = b; });
    if (L.playing(V)) { var k = V.c0 + ":" + V.tb + ":" + V.ty; if (k !== key) { key = k; still = 0; L.course = null; } else still++; if (still >= 4 && L.isMain(V.c0) && !L.course && !busy && (still < 60 || still % 20 === 0)) load(V);
      var C = L.course; if (C && still === 30) VR.many(LIVE, function (a) { if (a && C === L.course && (a[2][0] & 143) === 15) { C.vram = a[0]; C.pal = VR.rgb(a[1]); C.tiles = {}; C.chunks = {}; C.at = 0; C.ready = false; back(C); } }); if (C && age % 5 === 0) taken(); }
    else { if (key) { key = ""; L.course = null; } still = 0; var id = L.under(V); stand = id === stood ? stand + 1 : 0; stood = id; if (id >= 0 && stand > 6 && age % 4 === 0) name(id); }
  };
  return L;
})();
