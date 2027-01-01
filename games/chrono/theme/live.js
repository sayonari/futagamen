/* クロノ・トリガー：遊んでいるゲームのメモリ・VRAM・ROM から，字，似顔絵，場所の全体図，敵の姿と数字を読む（素材のファイルは無い）．番地の確かめ方は NOTES.md
 *   LV.ready            … 字や表を読み終えたか
 *   LV.t(バイト列, x, y, 色, {s 倍率, a 位置, max 幅})  … ゲームの字（12×12，漢字つき）で描く．バイト列は LV.place(番号)，LV.item(番号)，LV.enemy(番号)，LV.tech(番号)，LV.who(番号)
 *   LV.face(番号)        … 仲間の似顔絵 48×48
 *   LV.map              … {c 全体図, w, h（点）, x0, y0（左上のマス）, world}
 *   LV.party, LV.foes   … 仲間と，戦っている敵 */
window.LV = (function () {
  "use strict";
  var L = { ready: false, map: null, chests: [], foes: [], party: [], all: [], me: null, mons: [], exits: [], pic: {}, sign: {} }, R = {}, age = 0, busy = {}, C0 = 0xC00000;
  function u16(b, o) { return b[o] | b[o + 1] << 8; }
  // ---- 起動時に1回：ROM の表と字 ----
  var ROMS = { fontA: [0x3F2060, 0x4800], fontB: [0x3F6860, 0x2400], small: [0x3F8C60, 0x1000], face: [0x3F0000, 0x1F80], fpal: [0x3F1F80, 0xE0], place: [0x06F000, 0x500], dict: [0x36A600, 0x900], item: [0x0C0B5E, 0x880], ename: [0x0C6700, 0x7E0], estat: [0x0C4800, 0x16A4], egain: [0x0C6000, 0x6E4], tech: [0x0C13E0, 0x3A8], group: [0x0C215C, 0x6F], combo: [0x0C2598, 0x87], box: [0x35F000, 0xC00], locs: [0x360000, 0x1C00] };
  var romBusy = false;
  L.init = function () {
    if (romBusy || L.ready) return; romBusy = true; var ks = Object.keys(ROMS);
    VR.many(ks.map(function (k) { return [C0 + ROMS[k][0], ROMS[k][1]]; }), function (a) {
      romBusy = false; if (!a) return; ks.forEach(function (k, i) { R[k] = a[i]; });
      var f = VR.pic(128, 16), one = [0, 0, 0, 0xFFFFFFFF], i, digits = "0123456789"; for (i = 0; i < 10; i++) VR.gb(f, R.small, (0x73 + i) * 16, one, i * 8, 0, 0, 0, true); [[0xF1, 10], [0xF2, 11], [0xF3, 12], [0xF4, 13], [0xF5, 14], [0xF6, 15]].forEach(function (q) { VR.gb(f, R.small, q[0] * 16, one, q[1] * 8, 0, 0, 0, true); }); [[0xF7, 0], [0xF8, 1], [0x3F, 2], [0xED, 3], [0xEB, 4], [0xE5, 5]].forEach(function (q) { VR.gb(f, R.small, q[0] * 16, one, q[1] * 8, 8, 0, 0, true); });
      DS.font(f.done(), { rows: [digits + "ABYLRH", "MP:/?ー"], daku: "none" });
      var p = [], s = 0; for (i = 0; i < R.place.length; i++) if (R.place[i] === 9) { p.push(R.place.subarray(s, i)); s = i + 1; } L.places = p; L.ready = true;
    });
  };
  // ---- 字 ----
  var gly = {};
  function glyph(c, col) {
    var k = c + col; if (gly[k]) return gly[k]; var p = VR.pic(12, 12), n = parseInt(col.slice(1), 16), ink = (0xFF000000 | (n & 255) << 16 | (n & 0xFF00) | n >> 16) >>> 0, x, y;
    for (y = 0; y < 12; y++) { var a = c * 24 + y * 2, b = (c >> 1) * 24 + y * 2, sh = c & 1 ? 0 : 4; for (x = 0; x < 12; x++) { var o = x < 8 ? 7 - x : 3 - (x - 8) + sh, d = x < 8 ? R.fontA : R.fontB, at = x < 8 ? a : b, v = (d[at] >> o & 1) | (d[at + 1] >> o & 1) << 1; if (v) p.px[y * 12 + x] = v === 3 ? ink : v === 2 ? 0x99000000 : 0xCC000000; } }
    return (gly[k] = p.done());
  }
  // 文字の番号の並びにほどく（漢字は2バイト，言葉の表，仲間の名前）
  function codes(b, out, deep) {
    out = out || []; for (var i = 0; i < b.length; i++) { var c = b[i];
      if (c === 1 || c === 2) { out.push((c << 8) | b[++i]); } else if (c === 0x12) word(31 + b[++i], out, deep); else if (c >= 0x13 && c <= 0x19) codes(L.who(c - 0x13), out, 1); else if (c >= 0x21 && c <= 0x3F && !deep) word(c - 0x19, out, deep); else if (c >= 0x40 || c === 0x2F) out.push(c); }
    return out;
  }
  function word(n, out, deep) { if (deep > 3 || !R.dict) return; var p = u16(R.dict, n * 2) - 0xA600, k; if (p < 0 || p >= R.dict.length) return; k = R.dict[p++]; while (k-- > 0) { if (R.dict[p] === 1 || R.dict[p] === 2) { out.push(R.dict[p] << 8 | R.dict[p + 1]); p += 2; } else out.push(R.dict[p++]); } }
  function trim(a) { while (a.length && (a[a.length - 1] === 0xFF || a[a.length - 1] === 0)) a.pop(); return a; }
  L.codes = function (b, plain) { return trim(plain ? Array.prototype.slice.call(b).filter(function (c) { return c >= 0x2F; }) : codes(b)); };
  L.t = function (c, x, y, col, o) {
    o = o || {}; if (!L.ready || !c) return 0; if (col.length === 4) col = "#" + col[1] + col[1] + col[2] + col[2] + col[3] + col[3]; var g = DS.g, s = o.s || 1, w = c.length * 12 * s, i; if (o.max && w > o.max) { s *= o.max / w; y += (12 * (o.s || 1) - 12 * s) / 2; w = o.max; } if (o.a === "center") x -= w / 2; else if (o.a === "right") x -= w;
    x = Math.round(x * 3) / 3; y = Math.round(y * 3) / 3; g.save(); g.imageSmoothingEnabled = s !== 1; for (i = 0; i < c.length; i++) if (c[i] === 0x2F) DK.star(x + i * 12 * s + 5.5 * s, y + 6.5 * s, 4.5 * s, col); else if (c[i] !== 0xFF) g.drawImage(glyph(c[i], col), x + i * 12 * s, y, 12 * s, 12 * s); g.restore(); return w;
  };
  var ck = {}; function memo(k, f) { return ck[k] || (ck[k] = f()); }
  L.place = function (n) { return !L.ready || !L.places[n] ? [] : L.codes(L.places[n]); };
  L.item = function (n) { return L.ready && n ? memo("i" + n, function () { return L.codes(R.item.subarray(n * 9 + 1, n * 9 + 9), true); }) : []; };
  L.enemy = function (n) { return L.ready ? memo("e" + n, function () { return L.codes(R.ename.subarray(n * 8, n * 8 + 8), true); }) : []; };
  L.tech = function (n) { return L.ready ? memo("t" + n, function () { return L.codes(R.tech.subarray(n * 8, n * 8 + 8), true); }) : []; };
  L.who = function (c) { return L.names ? trim(Array.prototype.slice.call(L.names, c * 5, c * 5 + 5)) : []; };
  // ---- 似顔絵 ----
  var FP = [3, 6, 5, 1, 2, 4, 0], faces = {};
  L.face = function (c) {
    if (!L.ready || c > 6) return null; if (faces[c]) return faces[c]; var p = VR.pic(48, 48), pal = VR.rgb(R.fpal).slice(FP[c] * 16, FP[c] * 16 + 16), i; pal[0] = 0xFF402820;
    for (i = 0; i < 36; i++) VR.sfc(p, R.face, c * 0x480, i, 4, pal, i % 6 * 8, (i / 6 | 0) * 8); return (faces[c] = p.done());
  };
  // ---- 敵の表 ----
  L.info = function (id) { if (!L.ready) return null; var s = id * 23, g = id * 7, e = R.estat; return { hp: u16(e, s), lv: e[s + 2], el: [e[s + 16], e[s + 17], e[s + 18], e[s + 19]], xp: u16(R.egain, g), gold: u16(R.egain, g + 2), drop: R.egain[g + 4], charm: R.egain[g + 5], tp: R.egain[g + 6] }; };
  // ---- 連携技：組ごとに {who:[…], bit, tech, need:[技の番号…]} ----
  L.combos = function (who) {
    if (!L.ready) return []; var out = [], g, k, i, t = 57;
    for (g = 7; g < 37; g++) { var m = [R.group[g * 3], R.group[g * 3 + 1], R.group[g * 3 + 2]].filter(function (c) { return c < 7; }), n = g < 22 ? 3 : 1, ok = m.every(function (c) { return who.indexOf(c) >= 0; }); for (k = 0; k < n; k++, t++) if (ok) { var a = g < 22 ? (t - 57) * 2 : 90 + (t - 102) * 3, need = []; for (i = 0; i < m.length; i++) need.push(R.combo[a + i]); out.push({ who: m, tech: t, group: g, bit: k, need: need, got: !!(L.flags && L.flags[g] >> (7 - k) & 1) }); } }
    return out;
  };
  // ---- 場所の全体図 ----
  function bake(M, T, v, chr, pal) {      // 16×16 のマスを作る係．T＝8 バイトずつの組み立て表
    var cache = {}; return function (i) { if (cache[i] !== undefined) return cache[i]; var p = { w: 16, h: 16, px: new Uint32Array(256) }, o = i * 8, any = 0; if (o + 8 > T.length) return (cache[i] = null); for (var k = 0; k < 4; k++) VR.sfc(p, v, chr, u16(T, o + k * 2), 4, pal, (k & 1) * 8, (k >> 1) * 8); for (k = 0; k < 256; k++) if (p.px[k]) { any = 1; break; } return (cache[i] = any ? p.px : null); };
  }
  function stamp(p, t, x, y) { if (!t) return; for (var r = 0; r < 16; r++) for (var c = 0, q = (y + r) * p.w + x, s = r * 16; c < 16; c++) if (t[s + c]) p.px[q + c] = t[s + c]; }
  // 組み立て表（$7EB000）は，戦いやメニューのあとは別の物に使われている．画面の並びと合うときだけ信じて，場所の種類ごとに覚えておく
  var tabs = {}, order = [];
  function b64(b) { var s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  L.loadTabs = function () { var s = DS.load("chrono_tab", []); s.forEach(function (q) { try { var t = atob(q[1]), b = new Uint8Array(t.length); for (var i = 0; i < b.length; i++) b[i] = t.charCodeAt(i); tabs[q[0]] = b; order.push(q[0]); } catch (e) {} }); };
  function fits(m, T, v) {      // 先頭の人物のまわりの 9×9 マスが，画面の並びのどこかと合うか（並びの始まりは場所の入り方で変わる）
    var me = L.me, best = me ? fitAt(m, T, v, me.x >> 4, me.y >> 4) : 0, x, y; if (best > 0.6) return best;
    for (y = 4; y < 62; y += 5) for (x = 4; x < 62; x += 5) if ((best = fitAt(m, T, v, x, y)) > 0.6) return best;      // 先頭の人物が画面の外にいる場面もあるので，ほかの所も見る
    return 0;
  }
  function fitAt(m, T, v, mx, my) {
    var best = 0, b, i;
    for (b = 0; b < 2; b++) { var want = [], n = 0, kinds = {}; for (i = 0; i < 81; i++) { var X = mx + i % 9 - 4, Y = my + (i / 9 | 0) - 4; if (X < 0 || Y < 0 || X > 63 || Y > 63) { want.push(-1); continue; } var o = Y * 256 + X, c = m[o + 64 * b] | (m[o + 192] >> b & 1) << 8, w = u16(T, c * 8) & 0xDFFF; want.push(w); kinds[w] = 1; n++; } if (Object.keys(kinds).length < 5) continue;
      for (var fx = 0; fx < 64; fx += 2) for (var fy = 0; fy < 32; fy += 2) { var h = 0; for (i = 0; i < 81; i++) { if (i === 20 && h < 4) break; if (want[i] < 0) continue; var col = (i % 9 * 2 + fx) & 63, row = ((i / 9 | 0) * 2 + fy) & 31; if ((u16(v, (b ? 0xD000 : 0xC000) + ((col & 31) + row * 32 + (col > 31 ? 1024 : 0)) * 2) & 0xDFFF) === want[i]) h++; } best = Math.max(best, h / n); } }
    return best;
  }
  var sure = {};      // 画面の並びと合うのを確かめた表
  function table(k, a, re) {
    if (fits(a[0], a[1], a[2]) > 0.6) { if (!sure[k]) { sure[k] = true; tabs[k] = a[1]; if (order.indexOf(k) < 0) order.push(k); if (order.length > 12) order.splice(0, order.length - 12); try { DS.save("chrono_tab", order.map(function (i) { return [i, b64(tabs[i])]; })); } catch (e) {} } return a[1]; }
    if (clean && !re) { if (!sure[k]) tabs[k] = a[1]; return a[1]; }      // 入ってすぐの表．人物の多い場面では，このあと別の物に使われる
    if (still >= 30 && clean && !sure[k]) { L.map = null; L.nomap = 2; return undefined; }      // 表が別の物に使われてしまい，正しい図を作れない場面
    return tabs[k] || null;
  }
  var again = 0, clean = false;      // この場所に入ってから，まだ戦いもメニューも開いていない
  function room(loc, re) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7E3000, 0x4000], [0x7EB000, 0x1000], [VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50], [0x7E1D1A, 4]], function (a) {
      busy.map = false; if (!a || DS.V.loc !== loc || DS.V.btl === 1 || (a[4][8] & 0xFC) !== 0x68) return; var m = a[0], r = loc * 14, x0 = R.locs[r + 10] & 63, y0 = R.locs[r + 11] & 63, x1 = R.locs[r + 12] & 63, y1 = R.locs[r + 13] & 63; if ((a[4][5] & 7) !== 1 || R.locs[r + 1] === 255) { L.map = null; L.nomap = 2; return; }      // 時空のゆがみなど，地図の仕組みを使わない場面
      if (R.locs[r + 10] & 128 && a[5][1] < 64 && a[5][3] < 64) { x0 = a[5][0]; x1 = a[5][1]; y0 = a[5][2]; y1 = a[5][3]; }      // 範囲の決まっていない場所は，ゲームが持っている画面の動く範囲で
      if (x1 <= x0 || y1 <= y0) { x0 = y0 = 0; x1 = y1 = 63; }
      var W = x1 - x0 + 1, H = y1 - y0 + 1, pal = VR.rgb(a[3]), chr = (a[4][11] & 15) << 13, tab = table(R.locs[r + 1], a, re), p, t, x, y, b; if (tab === undefined) return; if (!tab) { if (!L.map) L.nomap = true; return; } L.nomap = false; t = bake(m, tab, a[2], chr, pal); p = VR.pic(W * 16, H * 16); p.px.fill(pal[0]);
      for (b = 1; b >= 0; b--) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var o = (y + y0) * 256 + x + x0, i = m[o + 64 * b] | (m[o + 192] >> b & 1) << 8; stamp(p, t(i), x * 16, y * 16); }
      var sum = 0; for (x = 0; x < 256; x++) sum += a[3][x] * (x + 1); L.map = { c: p.done(), w: W * 16, h: H * 16, x0: x0, y0: y0, loc: loc, sum: sum, cells: m, back: pal[0], late: !clean };
    });
  }
  function world(loc) {
    if (busy.map) return; busy.map = true;
    VR.many([[0x7E3000, 0x1000], [0x7E4000, 0x3000], [VR.VRAM, 0x10000], [VR.PAL, 256], [VR.REG, 0x50]], function (a) {
      busy.map = false; if (!a || DS.V.loc !== loc || (a[4][5] & 7) !== 1 || (a[4][0] & 0x8F) < 8 || (a[4][0] & 0x80)) return; var pal = VR.rgb(a[3]), chr = (a[4][11] & 15) << 13, p = VR.pic(1536, 1024), b, x, y; p.px.fill(pal[0]);
      for (b = 1; b >= 0; b--) { var t = bake(null, a[0].subarray(b * 0x800, b * 0x800 + 0x800), a[2], chr, pal); for (y = 0; y < 64; y++) for (x = 0; x < 96; x++) stamp(p, t(a[1][b * 0x1800 + y * 96 + x]), x * 16, y * 16); }
      var sum = 0; for (x = 0; x < 256; x++) sum += a[3][x] * (x + 1); L.map = { c: p.done(), w: 1536, h: 1024, x0: 0, y0: 0, loc: loc, world: true, sum: sum, back: p.px[0] };
    });
  }
  function stale() {      // 色や，あけた宝箱が変わっていないか
    var M = L.map; if (!M || busy.st) return; busy.st = true;
    VR.many(M.world ? [[VR.PAL, 256]] : [[VR.PAL, 256], [0x7E3000, 0x4000]], function (a) {
      busy.st = false; if (!a || M !== L.map || DS.V.loc !== M.loc || DS.V.btl === 1) return; var i, s = 0, n = 0; for (i = 0; i < 256; i++) s += a[0][i] * (i + 1); if (a[1] && M.cells) for (var y = M.y0; y < M.y0 + M.h / 16; y++) for (var x = M.x0; x < M.x0 + M.w / 16; x++) { i = y * 256 + x; if (a[1][i] !== M.cells[i] || a[1][i + 64] !== M.cells[i + 64]) n++; }
      if (n || Math.abs(s - M.sum) > M.sum * 0.06) (M.world ? world : room)(M.loc, true);
    });
  }
  // ---- 宝 ----
  function chests(loc) { var out = [], p = u16(R.box, loc * 2) - 0xF000, e = u16(R.box, loc * 2 + 2) - 0xF000; for (; p < e && p >= 0x402 && p + 4 <= R.box.length; p += 4) { var v = u16(R.box, p + 2), n = (p - 0x402) >> 2; if (R.box[p] === 0xFF || (v & 0x8000 && v > 0xE000)) continue; out.push({ x: R.box[p], y: R.box[p + 1], n: n, gold: v & 0x8000 ? (v & 0x7FFF) * 2 : 0, item: v & 0x8000 ? 0 : v & 255 }); } return out; }
  L.opened = function (c) { return !!(L.boxes && L.boxes[c.n >> 3] >> (c.n & 7) & 1); };
  // ---- 敵の姿：人物の表から，その敵のまわりのかたまりだけを写す ----
  function shoot() {
    if (busy.shot) return; busy.shot = true;
    VR.many([[VR.OAM, 544], [VR.VRAM, 0x8000], [VR.PAL + 256, 256], [VR.REG + 1, 1], [0x7E1D0C, 0x30]], function (a) {
      busy.shot = false; if (!a || DS.V.btl !== 1) return; var o = a[0], pal = new Uint32Array(256), S = [], i, base = (a[3][0] & 7) << 13; pal.set(VR.rgb(a[2]), 128); if (a[3][0] >> 5) return;
      for (i = 0; i < 128; i++) { var hi = o[512 + (i >> 2)] >> (i & 3) * 2, at = o[i * 4 + 3], y = o[i * 4 + 1]; if (y >= 0xE0 || (at >> 4 & 3) !== 2 || (at >> 1 & 7) > 4) continue; S.push({ x: o[i * 4] - (hi & 1 ? 256 : 0), y: y + 1, n: o[i * 4 + 2] | (at & 1) << 8, p: at >> 1 & 7, z: hi & 2 ? 16 : 8, f: at & 0x40, v: at & 0x80 }); }
      L.foes.forEach(function (f) {
        if (!f.hp || L.pic[f.id] && L.pic[f.id].w > 14) return; var ax = a[4][3 + f.slot], ay = a[4][0x17 + 3 + f.slot], got = [], grow = true, k; if (!ax && !ay) return;
        S.forEach(function (s) { s.on = false; if (s.x <= ax + 4 && s.x + s.z >= ax - 4 && s.y <= ay && s.y + s.z >= ay - 20) { s.on = true; got.push(s); } });
        while (grow) { grow = false; S.forEach(function (s) { if (s.on || Math.abs(s.x + s.z / 2 - ax) > 44) return; for (k = 0; k < got.length; k++) { var q = got[k]; if (q.p === s.p && s.x < q.x + q.z + 1 && q.x < s.x + s.z + 1 && s.y < q.y + q.z + 1 && q.y < s.y + s.z + 1) { s.on = true; got.push(s); grow = true; return; } } }); }
        if (!got.length) return; var x0 = 999, y0 = 999, x1 = 0, y1 = 0; got.forEach(function (s) { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x + s.z); y1 = Math.max(y1, s.y + s.z); }); if (x1 - x0 > 96 || y1 - y0 > 112) return;
        var p = VR.pic(x1 - x0, y1 - y0); for (k = S.length - 1; k >= 0; k--) { var s = S[k]; if (s.on) VR.obj(p, a[1], base, s.n, pal, s.p, s.x - x0, s.y - y0, { w: s.z / 8, flip: s.f, vflip: s.v }); }
        var n = 0; for (k = 0; k < p.px.length; k++) if (p.px[k]) n++; if (n < 40) return; var c = p.done(); L.pic[f.id] = { c: c, w: c.width, h: c.height }; if (L.onpic) L.onpic(f.id, c);
      });
    });
  }
  // ---- 時代の札（左下に出る A.D.1000 など）を写す ----
  function sign(loc) {
    VR.many([[VR.OAM, 544], [VR.VRAM, 0x10000], [VR.PAL + 256, 256], [VR.REG + 1, 1]], function (a) {
      if (!a || DS.V.loc !== loc) return; var o = a[0], base = (a[3][0] & 7) << 13, pal = new Uint32Array(256), S = [], i; pal.set(VR.rgb(a[2]), 128);
      for (i = 0; i < 12; i++) if (o[i * 4 + 1] === 192 && o[i * 4] < 90 && (o[i * 4 + 3] >> 1 & 7) === 0) S.push(i); if (!S.length) return;
      var p = VR.pic(64, 16), n = 0; S.forEach(function (i) { var at = o[i * 4 + 3]; VR.obj(p, a[1], base, o[i * 4 + 2] | (at & 1) << 8, pal, 0, o[i * 4] - 8, 0, { w: 2, flip: at & 0x40 }); }); for (i = 0; i < 1024; i++) if (p.px[i]) n++; if (n > 100) { var c = p.done(); if (L.onsign) L.onsign(loc - 0x1F0, c); }
    });
  }
  // ---- 毎回の読みこみ ----
  L.field = function (V) { return (V.bgsc & 0xFC) === 0x68; };
  L.on = function (V) { return L.ready && L.names && L.party.length > 0 && V.loc <= 0x1F8; };
  function people() {
    if (busy.p) return; busy.p = true;
    DS.read(0x7E2600, 0x660, function (b) {
      busy.p = false; if (!b) return; L.names = b.subarray(0x623, 0x623 + 35); L.flags = b.subarray(0x237, 0x237 + 37);
      function one(c) { var o = c * 0x50; return { c: c, hp: u16(b, o + 3), mhp: u16(b, o + 5), mp: u16(b, o + 7), mmp: u16(b, o + 9), lv: b[o + 0x12], next: u16(b, o + 0x2B), tp: u16(b, o + 0x2D), tech: b[0x230 + c] }; }
      var p = [], w = []; for (var i = 0; i < 9; i++) { var c = b[0x380 + i]; if (c < 7) (i < 3 ? p : w).push(one(c)); } if (!p.length || !p[0].mhp || p[0].mhp > 999 || p[0].lv > 99) { L.party = []; return; } L.party = p; L.rest = w;
    });
  }
  function things() {
    if (busy.o) return; busy.o = true;
    DS.read(0x7E1000, 0xB00, function (b) {
      busy.o = false; if (!b || !L.field(DS.V) || DS.V.btl === 1) return; var i, m = [], me = null; for (i = 0; i < 64; i++) { var t = b[0x100 + i * 2], x = u16(b, 0x800 + i * 2) / 16, y = u16(b, 0x880 + i * 2) / 16; if (x > 1100 || y > 1100) continue; if (t === 0 && !me) me = { x: x, y: y }; else if (t === 5 && !(b[i * 2] & 0x80) && b[0xA81 + i * 2] === 1) m.push({ x: x, y: y, id: b[0x101 + i * 2] }); } L.me = me; L.mons = m;
    });
  }
  function fight() {
    if (busy.f) return; busy.f = true;
    DS.read(0x7E5E2D, 0x580, function (b) { busy.f = false; if (!b || DS.V.btl !== 1) return; var out = [], i, alive = 0; L.party.forEach(function (m, k) { var x = u16(b, k * 0x80 + 5); if (x === m.mhp) { m.hp = u16(b, k * 0x80 + 3); m.mp = u16(b, k * 0x80 + 7); } alive += m.hp; }); L.fallen = L.party.length > 0 && alive === 0; b = b.subarray(0x180); for (i = 0; i < 8; i++) { var o = i * 0x80, id = b[o]; if (id === 0xFF || id > 0xFB) continue; out.push({ slot: i, id: id, hp: u16(b, o + 3), mhp: u16(b, o + 5), lv: b[o + 0x12], el: [b[o + 0x3F], b[o + 0x40], b[o + 0x41], b[o + 0x42]] }); } L.foes = out; });
  }
  function doors() { DS.read(0x7E7E00, 7 * 72, function (b) { if (!b || DS.V.loc < 0x1F0) return; var out = [], i; for (i = 0; i < 72; i++) { var o = i * 7; if (!b[o] && !b[o + 1]) break; if (!(b[o] & 0x80)) continue; out.push({ x: b[o] & 0x7F, y: b[o + 1] & 0x7F, n: b[o + 2], to: (b[o + 3] | b[o + 4] << 8) & 0x1FF }); } L.exits = out; }); }
  var last = -1, still = 0, was = 0, fresh = true;
  L.tick = function (V, first) {
    age++; if (!L.ready) { if (age % 5 === 1) L.init(); return; } if (first) { L.fallen = false; last = -1; L.foes = []; fresh = true; }
    if (V.btl !== 1 && !L.fallen && age % 4 === 0 || !L.names || !L.party.length) people(); if (age % 5 === 0) DS.read(0x7F0001, 0x20, function (b) { if (b) L.boxes = b; }); if (age % 9 === 0) DS.read(0x7E2400, 0x200, function (b) { if (b) L.bag = b; });
    if (V.loc !== last) { clean = !fresh; fresh = false; last = V.loc; still = 0; L.map = null; L.nomap = false; L.fallen = false; L.me = null; L.mons = []; L.exits = []; L.chests = V.loc < 0x1F0 ? chests(V.loc) : []; }
    var lit = (V.bright & 0x8F) >= 8 && !(V.bright & 0x80) || (V.bright & 0x8F) === 0x80 && L.field(V); if (lit) still++; if (V.btl === 1 || !L.field(V)) { clean = false; if (V.loc < 0x1F0) { still = -10; again = 1; } }
    if (V.btl === 1 && L.field(V)) { if (!was) L.foes = []; was = 1; fight(); if (age % 2 === 0) shoot(); return; } was = 0;
    if (V.loc >= 0x1F0) { if (still > 6 && !L.map) world(V.loc); if (still === 14 || still % 40 === 39) doors(); if (still === 18 || still === 30 || still === 60) sign(V.loc); if (L.map && age % 12 === 0) stale(); }
    else if (L.field(V)) { if (again && still === 14 && L.map && L.map.late) { again = 0; room(V.loc); } if (still > 4 && !L.map && (!L.nomap || still % 10 === 0)) room(V.loc, still > 30); if (age % 2 === 0) things(); if (L.map && (still === 8 || still === 12 || still === 18 || still === 30)) room(V.loc, true); else if (L.map && age % 9 === 0) stale(); }      // 場所の番号は，新しい絵が VRAM に入るより先に変わる．少しあとに作り直す
  };
  L.R = R; return L;
})();
