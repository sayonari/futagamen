/* スーパーマリオコレクション：収録4作のコースの全体図を，遊んでいるゲームのメモリとカートリッジから組み立てる（素材のファイルは無い）．番地は NOTES.md
 *   LV.g … いまの作品（0 選ぶ画面，1 スーパーマリオ，2 マリオ2，3 USA，4 マリオ3）
 *   LV.course … {g, key, w, h, cv:全体図の canvas, marks:[{x, y, t, h}], ready, map:世界の地図か}
 *   1 と 2 はコース全体をメモリに広げないので，ゲームの中の「コースを1列ずつ組み立てる手順」を，メモリの写しの上で動かして（cpu.js）全部の列を取り出す
 *   3 と 4 は本体 RAM に広げてある並びを読む（こわれたブロック，抜いた草もそのまま変わる） */
window.LV = (function () {
  "use strict";
  var L = { g: 0, course: null, icons: {} }, rom = {}, busy = false, age = 0, key = "", still = 0, tryN = 0;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  function rgb(b) { return VR.rgb(b); }
  // ---- 場面 ----
  L.scene = function (V) {
    var g = [0, 1, 2, 3, 4][V.sel >> 1] || 0; if (V.sel & 1) g = 0; var o = { g: g, on: false, map: false };
    if (g === 1 || g === 2) { o.on = V.oper === 1 && V.task === 3; o.key = g + ":" + V.world + ":" + V.fa + ":" + V.ty; o.name = (g === 2 ? "ABCD"[V.world - 9] || V.world + 1 : V.world + 1) + "-" + (V.lvl + 1); }
    else if (g === 3) { o.on = V.ulife > 0 && V.uv < 20; o.key = "3:" + V.uv + ":" + V.ua + ":" + V.uhor; o.name = (V.uv / 3 | 0) + 1 + "-" + (V.uv % 3 + 1); }
    else if (g === 4 && V.on3 && V.on3 < 3) { o.map = V.set3 === 0; o.on = V.set3 < 19 && V.w3 < 9; o.key = "4:" + V.w3 + ":" + V.set3 + ":" + V.wid3 + ":" + V.ver3; o.name = "WORLD " + (V.w3 + 1); }
    return o;
  };
  // マリオの足もと（図の中のドット）
  L.pos = function (V) {
    var C = L.course; if (!C) return [0, 0];
    if (C.g < 3) return [V.ph * 256 + V.px + 8, V.pyh === 1 ? V.py + 32 - C.top : -20]; if (C.g === 3) return [V.uxh * 256 + V.ux + 8, V.uyh * 256 + V.uy + 32];
    return C.map ? [V.mxh3 * 256 + V.mx3 + 8, V.xh3 - 32 + 14] : [V.xh3 * 256 + V.x3 + 8, V.yh3 * 256 + V.y3 + 32];
  };
  // ---- ブロックや草の中身 ----  P キノコかフラワー，X どくキノコ，C コイン，V つる，S スター，1 1UP，L このは，w P スイッチ．h は見えないブロック
  var IN = { 1: { 0xE8: "P", 0xE7: "C", 0x62: "hC", 0x63: "h1", 0x58: "P", 0x59: "V", 0x5A: "S", 0x5B: "C", 0x5C: "1", 0x5D: "P", 0x5E: "V", 0x5F: "S", 0x60: "C", 0x61: "1" },
    2: { 0xE8: "P", 0xE9: "X", 0xE7: "C", 0x5C: "hC", 0x5D: "h1", 0x5E: "hX", 0x5F: "hP", 0x50: "P", 0x51: "X", 0x52: "V", 0x53: "S", 0x54: "C", 0x55: "1", 0x56: "P", 0x57: "X", 0x58: "V", 0x59: "S", 0x5A: "C", 0x5B: "1" },
    3: { 0x43: "C", 0x44: "g", 0x45: "s", 0x46: "R", 0x47: "k", 0x48: "b", 0x49: "p", 0x4A: "1", 0x4B: "W", 0x4C: "B" },
    4: { 0x2F: "F", 0x60: "F", 0x68: "F", 0x30: "L", 0x61: "L", 0x69: "L", 0x31: "S", 0x62: "S", 0x6A: "S", 0x44: "hC", 0x45: "h1", 0x63: "C", 0x64: "C", 0x65: "C", 0x6B: "C", 0x6C: "C", 0x6D: "C", 0x6E: "1", 0x6F: "V", 0x70: "w" } };
  function remark(C) { C.marks = []; if (C.map) return; for (var i = 0; i < C.cells.length; i++) { var t = IN[C.g][C.cells[i]]; if (t) C.marks.push({ x: (i % C.cw) * 16 + 8, y: (i / C.cw | 0) * 16 + 8, t: t[t.length - 1], h: t.length > 1 }); } }
  // ---- 1マスの絵 ----
  function words(C, e) {
    var o, T = C.table; if (C.g < 3) { o = u16(T, (e >> 6) * 2) - C.tbase + (e & 63) * 8; if (o < 0 || o + 8 > C.tiles.length) return null; return [0, 4, 2, 6].map(function (k) { return u16(C.tiles, o + k); }); }
    if (C.g === 3) { o = (e & 255) * 8; if (e > 255) T = C.table2; return [0, 2, 4, 6].map(function (k) { return u16(T, o + k); }); }
    o = e * 8; return o + 8 > T.length ? null : [0, 4, 2, 6].map(function (k) { return u16(T, o + k); });
  }
  function bake(C, e) {
    if (e in C.pics) return C.pics[e]; if (C.g < 3 && !e) return (C.pics[e] = null); var w = words(C, e); if (!w) return (C.pics[e] = null); var p = { w: 16, h: 16, px: new Uint32Array(256) }, i;
    for (i = 0; i < 4; i++) VR.sfc(p, C.vram, C.chr, w[i], 4, C.pal, (i & 1) * 8, (i >> 1) * 8); for (i = 0; i < 256; i++) if (p.px[i]) return (C.pics[e] = p.px); return (C.pics[e] = null);
  }
  function paint(C) {
    if (!C.cv) { C.cv = DK.mk(C.w, C.h); C.cg = C.cv.getContext("2d"); C.im = C.cg.createImageData ? C.cg.createImageData(16, 16) : null; if (C.im && C.im.data) C.buf = new Uint32Array(C.im.data.buffer); } if (!C.buf) { C.ready = true; C.todo = []; return; }
    var n = 700; while (n-- && C.todo.length) { var i = C.todo.pop(), x = (i % C.cw) * 16, y = (i / C.cw | 0) * 16, px = bake(C, C.cells[i]); if (px) { C.buf.set(px); C.cg.putImageData(C.im, x, y); } else C.cg.clearRect(x, y, 16, 16); } if (!C.todo.length) C.ready = true;
  }
  function all(C) { C.todo = []; for (var i = C.cells.length - 1; i >= 0; i--) C.todo.push(i); }
  L.step = function () { var C = L.course; if (C && C.todo.length) paint(C); };
  // ---- カートリッジの頁（32KB）をためて読む ----
  function page(k, cb) { if (rom[k]) return cb(rom[k]); DS.read((k >> 15) << 16 | 0x8000, 0x8000, function (b) { if (b) rom[k] = b; cb(b); }); }
  function near(bank, a, n, cb) { page((bank & 127) << 15, function (b) { cb(b ? b.subarray(a - 0x8000, a - 0x8000 + n) : null); }); }
  var map = function (b, o) { return o < 0x8000 ? -1 : (b & 0x7F) << 15 | o & 0x7FFF; };
  // ---- 1・2：コースを組み立てる手順（ゲームの中の番地）
  var ENG = { 1: { load: 0x04C041, col: 0x03A462, inc: 0x03A341, db: 3, lo: 0x9460, hi: 0x9464 }, 2: { load: 0x0EC5BD, col: 0x0DA135, inc: 0x0DA0A4, db: 13 } };
  function area(g, V, cb) {
    var E = ENG[g], tries = 0; (function go() {
      var ram = new Uint8Array(0x20000), c = new CPU(ram, map), out = [], i, k; for (k in rom) c.page(+k, rom[k]); ram[0x770] = 1; ram[0x75F] = V.world; ram[0x760] = V.lvl; ram[0x7FC] = V.hard;
      try {
        var n, want = V.fa & 0xFFFF; for (n = 0; n < 32; n++) { ram.fill(0, 0x700, 0x750); ram[0x750] = V.ty << 5 | n; for (i = 0; i < 5; i++) ram[0x730 + i] = ram[0x1300 + i] = 255; c.call(E.load, { long: true }); if ((ram[0xFA] | ram[0xFB] << 8) === want) break; } if (n > 31) return cb(null); var FA = ram[0xFA] | ram[0xFB] << 8 | ram[0xFC] << 16, end = 1e9, flag = -1;
        for (i = 0; i < 512 && i < end; i++) { c.call(E.col, { db: E.db }); var q = Array.prototype.slice.call(ram, 0x6A1, 0x6AE); out.push(q); if (flag < 0 && ram[0x5C] < 3 && q[0] && q[0] !== q[1] && q[0] < 64 && q.slice(2, 10).every(function (t) { return t === q[1]; }) && q[10] && q[10] !== q[1]) { flag = i; end = Math.min(end, i + 14); } if (end > 1e8 && c.rd(FA + ram[0x72C]) === 0xFD) end = Math.max(i + 1, (Math.max(ram[0x72A], i >> 4) + 1) * 16); if (flag > 0) end = flag + 14; c.call(E.inc, { db: E.db }); }
        if (end > 1e8) { for (i = out.length - 1; i > 16 && !out[i].slice(2, 10).some(function (t) { return t; }); i--); out.length = Math.min(out.length, (i | 15) + 1); }
        cb({ cols: out, flag: flag, type: ram[0x5C], col: ram[0x744] });
      } catch (e) { if (e && e.miss !== undefined && tries++ < 12) page(e.miss, function (b) { if (b) go(); else cb(null); }); else { DS.err1 = String(e && e.message || e); cb(null); } }
    })();
  }
  function shell(o, a) { o.vram = a[0]; o.pal = rgb(a[1]); o.chr = (a[2][11] & 15) << 13; o.pics = {}; o.marks = []; o.bright = a[2][0] & 15; return o; }
  function done(C) { all(C); remark(C); L.course = C; busy = false; back(C); }
  function back(C) {      // 遠景は，いま画面に出ている 256×224 だけを切り出して，くり返す（並びの残りは，まだ書かれていないことがある）
    var n = C.g === 4 ? 1 : 2, got = [], cv = DK.mk(256, 224), g = cv.getContext("2d"), k = n; function one(b) { VR.sfcBg(function (c, i) { got[b] = c && i.mode === 1 ? [c, i] : null; if (--k) return; [2, 1].forEach(function (q) { var e = got[q]; if (!e) return; var w = e[0].width, h = e[0].height, x = -(e[1].x % w), y = -((e[1].y + 1) % h), X, Y, top = q === 2 && C.g < 3 ? 32 : 0; g.save(); g.beginPath(); g.rect(0, top, 256, 224 - top); g.clip(); for (X = x; X < 256; X += w) for (Y = y; Y < 224; Y += h) g.drawImage(e[0], X, Y); g.restore(); C.sky = e[1].back; }); C.bg = cv; try { var d = g.getImageData(8, C.g === 3 ? 120 : 3, 1, 1).data; C.over = d[3] ? 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')' : ''; } catch (e) {} }, b); }
    one(1); if (n > 1) one(2);
  }
  var LIVE = [[VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]];
  function load(V, S) {
    var k = key, stop = function () { busy = false; }; busy = true;
    VR.many(LIVE, function (a) {
      if (!a || k !== key || (a[2][0] & 15) < 15) return stop(); var C = shell({ g: S.g, key: k, map: S.map, name: S.name, top: 0 }, a);
      if (S.g < 3) area(S.g, V, function (A) {
        if (!A || k !== key) return stop(); var lo = S.g === 1 ? 0x9460 : 0, bank = S.g === 1 ? 3 : 13; C.type = A.type; C.night = A.col; C.flag = A.flag; C.cw = A.cols.length; C.ch = 13; C.w = C.cw * 16; C.h = 208; C.top = 32; C.cells = new Uint16Array(C.cw * 13);
        A.cols.slice(0, C.cw).forEach(function (c, x) { c.forEach(function (t, y) { C.cells[y * C.cw + x] = t; }); });
        page(bank << 15, function (b) { if (!b) return stop(); if (S.g === 2) lo = find2(b); if (!lo) return stop(); C.table = new Uint8Array(8); for (var i = 0; i < 4; i++) { C.table[i * 2] = b[lo - 0x8000 + i]; C.table[i * 2 + 1] = b[lo - 0x8000 + 4 + i]; } C.tbase = 0x8000; C.tiles = b; done(C); });
      });
      else if (S.g === 3) near(0x11, 0xAD6C, 2048, function (T) { near(0x15, 0xA4CE, 2048, function (T2) { VR.many([[0x7E2000 + V.ua * 0xB00, 0xA50], [0x7E9000 + V.ua * 0xB00, 0xA50]], function (bb) {
        var b = bb && bb[0]; if (!T || !T2 || !b || k !== key) return stop(); C.table = T; C.table2 = T2; var p, n = 1, i; for (p = 0; p < 11; p++) for (i = 1; i < 0xF0; i++) if (b[p * 0xF0 + i] !== b[p * 0xF0]) { n = p + 1; break; } n = Math.max(n, V.uhor ? V.uxh + 1 : Math.ceil((V.uyh * 256 + V.uy + 32) / 240)); n = Math.min(11, n); C.pages = n; C.hor = !!V.uhor; C.cw = C.hor ? n * 16 : 16; C.ch = C.hor ? 15 : n * 15; C.w = C.cw * 16; C.h = C.ch * 16; C.cells = grid(C, b, bb[1]); done(C); }); }); });
      else near(0x21, 0xCEF1, 0x60, function (T) {
        if (!T) return stop(); var bank = T[0xCF17 - 0xCEF1 + V.set3], ad = u16(T, V.set3 * 2); if (ad < 0x8000) return stop();
        near(bank, ad, Math.min(4096, 0x10000 - ad), function (t) { VR.many([[0x7E2000, 0x1950], [0x7E4000, 0x1950]], function (b) {
          if (!t || !b || k !== key) return stop(); C.table = t; var p, i, n = 1; C.hor = !V.ver3; if (S.map) { for (p = 0; p < 4; p++) for (i = 1; i < 0x90; i++) if (b[0][p * 0x1B0 + 0x110 + i] !== b[0][p * 0x1B0 + 0x110]) { n = p + 1; break; } } else n = Math.min(15, V.wid3 + 1); C.pages = n;
          C.cw = C.hor ? n * 16 : 16; C.ch = S.map ? 9 : C.hor ? 27 : n * 15; C.w = C.cw * 16; C.h = C.ch * 16; C.cells = grid(C, b[0], b[1]); done(C); }); });
      });
    });
  }
  function grid(C, b, at) {
    var o = new Uint16Array(C.cw * C.ch), x, y, k; for (y = 0; y < C.ch; y++) for (x = 0; x < C.cw; x++) { k = C.g === 3 ? (C.hor ? (x >> 4) * 0xF0 + y * 16 + (x & 15) : y * 16 + x) : C.map ? (x >> 4) * 0x1B0 + 0x110 + y * 16 + (x & 15) : C.hor ? (x >> 4) * 0x1B0 + y * 16 + (x & 15) : y * 16 + x; o[y * C.cw + x] = b[k] | (at && at[k] ? 256 : 0); } return o;
  }
  // マリオ2 の「マスの組み立て表」の番地：マリオ1 と同じ手順（$3F で切って8倍し，表の下位・上位を読む所）を探す
  function find2(b) { for (var i = 0; i < 0x7FF0; i++) if (b[i] === 0xB9 && b[i + 3] === 0x85 && b[i + 4] === 6 && b[i + 5] === 0xB9 && b[i + 8] === 0x85 && b[i + 9] === 7 && u16(b, i + 6) - u16(b, i + 1) === 4 && b[i + 10] === 0xC2) return u16(b, i + 1); return 0; }
  function reread(V) {      // 3・4：並びの変わった所だけ描き直す
    var C = L.course, k = key; if (!C || C.g < 3 || busy) return; var got = function (b, at) { if (!b || C !== L.course || k !== key) return; var g = grid(C, b, at), n = 0, i; for (i = 0; i < g.length; i++) if (g[i] !== C.cells[i]) { n++; C.cells[i] = g[i]; C.todo.push(i); } if (n) remark(C); };
    var ad = V.ua * 0xB00; VR.many(C.g === 3 ? [[0x7E2000 + ad, 0xA50], [0x7E9000 + ad, 0xA50]] : [[0x7E2000, 0x1950], [0x7E4000, 0x1950]], function (b) { if (b) got(b[0], b[1]); });
  }
  L.tick = function (V, first) {
    age++; var S = L.scene(V); L.g = S.g; L.S = S; if (first) { key = ""; L.course = null; }
    if (!S.on) { still = 0; if (S.g === 0 || S.g > 2 || V.oper !== 1) { key = ""; L.course = null; } return; }
    if (S.key !== key) { key = S.key; still = 0; L.course = null; tryN = 0; return; } still++;
    if (!L.course) { if (still >= 6 && !busy && (still - 6) % 6 === 0 && tryN < 40) { tryN++; load(V, S); } return; }
    if (still % 10 === 0) reread(V);
    var C = L.course; if (still === 40 || C.g === 3 && still === 90) VR.many(LIVE, function (a) { if (a && C === L.course && (a[2][0] & 15) === 15) { shell(C, a); remark(C); all(C); back(C); } });
    if (age % 40 === 0) pics(S.g, V);
  };
  // ---- 図の表示 ----
  L.draw = function (x, y, w, h, s, ox, oy) {
    var g = DS.g, C = L.course; if (!C) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); var v = C.sky || 0xFF000000; g.fillStyle = "rgb(" + (v & 255) + "," + (v >> 8 & 255) + "," + (v >> 16 & 255) + ")"; g.fillRect(x, y, w, h);
    if (C.g < 4 && !(v & 0xFFFFFF) && (C.g === 3 || C.type === 1)) { g.fillStyle = DK.grad(g, 0, y, 0, y + h, C.g < 3 && C.night >= 4 ? ["#201c40", "#403870", "#181430", "#080810"] : ["#528ca5", "#528ca5", "#84bdd6", "#b8f4ff"]); g.fillRect(x, y, w, h); }
    if ((C.g === 4 || C.g === 3 && !C.hor && C.over) && !C.map) { g.fillStyle = C.over || DK.grad(g, 0, y, 0, y + h * 0.6, ["#c4d4ff", "#70a0ff", "#94bdff"]); g.fillRect(x, y, w, h); } g.imageSmoothingEnabled = s < 1; if (C.bg && !C.map) { var bw = 256 * s, bh = 224 * s, n = Math.floor(Math.max(0, ox) * s * 0.5 / bw), X = n * bw - ox * s * 0.5, by = C.g < 3 ? -32 * s - oy * s : C.hor ? (C.h - 224 - (C.g === 4 ? -24 : 8)) * s - oy * s : -((oy * s * 0.5) % bh); for (; X < w; X += bw, n++) for (var yy = by; yy < h; yy += bh) { g.save(); g.translate(x + X, y + yy); if (n & 1) { g.translate(bw, 0); g.scale(-1, 1); } g.drawImage(C.bg, 0, 0, bw + 0.4, bh + 0.4); g.restore(); if (C.hor || C.g < 3) break; } }      // 1枚おきに裏返して，つぎ目を消す
    if (C.cv) g.drawImage(C.cv, x - ox * s, y - oy * s, C.w * s, C.h * s);
    if (C.g < 3 && C.type === 0) { g.globalCompositeOperation = "lighter"; g.fillStyle = DK.grad(g, 0, y - oy * s, 0, y - oy * s + C.h * s, ["#4870c8", "#1c40a8", "#0c2090", "#0a1470"]); g.fillRect(x, y, w, h); }      // 水の中は，ゲームも青い光を足している
    g.restore();
  };
  // ---- アイテムの絵：カートリッジの中の絵（SMB1・2＝$07:8000，3＝$38:E000）と色から．USA はコースの中の VRAM から ----
  var SRC = { P: [1, [0xE9, 0xEA, 0x78, 0x79], 6], F1: [1, [0xD6, 0x10D6, 0xD9, 0x10D9], 4], S1: [1, [0x8D, 0x108D, 0xE4, 0x10E4], 4], X: [1, [0x7E, 0x7F, 0x85, 0x86], 6], m1: [1, [0xE9, 0xEA, 0x78, 0x79], 5] };
  ["mush", "fire", "leaf", "frog", "tanu", "hammer", "cloud", "pwing", "star", "anchor", "tool", "flute", "music"].forEach(function (k, i) { SRC["3" + k] = [4, (i < 7 ? 0xC2 + i * 2 : 0xE0 + (i - 7) * 2), 1]; });
  var tried = {}; L.pal1 = null;
  function put(k, p) { var c = p.done(); L.icons[k] = c; }
  function icons(g) {      // g＝1 なら 1・2 の絵，4 なら 3 の持ち物の絵
    if (tried[g] > 6) return; tried[g] = (tried[g] || 0) + 1; var ad = g === 1 ? [[0x078000, 0x4000], [0x04AFD6, 0xE0]] : [[0x38E000, 0x2000], [0x3C8800, 0x100]];
    VR.many(ad, function (a) { if (!a) return; tried[g] = 99; var pal = new Uint32Array(256); pal.set(rgb(a[1]), 128); Object.keys(SRC).forEach(function (k) { var s = SRC[k]; if (s[0] !== g) return; var p = VR.pic(16, 16), i; if (g === 1) for (i = 0; i < 4; i++) VR.obj(p, a[0], 0, s[1][i] & 0xFFF, pal, i > 1 && s[3] !== undefined ? s[3] : s[2], (i & 1) * 8, (i >> 1) * 8, { flip: s[1][i] & 0x1000 }); else VR.obj(p, a[0], 0, s[1], pal, s[2], 0, 0, { w: 2 }); put(k, p); }); });
  }
  var USA = { g: [0x14E, 4], s: [0x14C, 4], k: [0x20, 1], b: [0xAE, 1], p: [0x08, 1], 1: [0xAC, 1], W: [0x06, 1], B: [0x166, 1], C: [0x68, 1], heart: [0x80, 1] }, usaN = 0;
  function pics(g, V) {
    if (g === 3 && usaN < 3) VR.many([[VR.VRAM + 0xC000, 0x4000], [VR.PAL, 512]], function (a) { if (!a) return; usaN++; var pal = rgb(a[1]); Object.keys(USA).forEach(function (k) { var p = VR.pic(16, 16); VR.obj(p, a[0], 0, USA[k][0], pal, USA[k][1], 0, 0, { w: 2 }); put("u" + k, p); }); });
  }
  L.want = function () { if (!DS.ext) return; if (!tried[1] || tried[1] < 6 && age % 20 === 0) icons(1); if (!tried[4] || tried[4] < 6 && age % 20 === 10) icons(4); };
  L.icon = function (k, x, y, s, a) { var c = L.icons[k], g = DS.g; if (!c) return false; g.save(); if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = false; g.drawImage(c, x - 8 * s, y - 8 * s, 16 * s, 16 * s); g.restore(); return true; };
  return L;
})();
