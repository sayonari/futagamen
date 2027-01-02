/* 魔界塔士Sa・Ga：地図・とう・なかま・にく・てき・しるべ．番地は NOTES.md．メモリは読むだけ */
(function () {
  "use strict";
  var G = SG, X = SGT, V = DS.V, INK = "#2c1c48", SUB = "#6c5a86", RED = "#d02840", TABS = ["ちず", "とう", "なかま", "にく", "てき", "しるべ"], FL = { 1: "たいりくの せかい", 5: "うみの せかい", 10: "そらの せかい", 16: "とかいの せかい", 23: "アシュラの ま" };
  var Q = function (k, d) { var v = DS.q.get(k); return v === null ? d : +v; };
  var un = function (t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }, MEAT = un(G.meat), LV = un(G.lv), CMD = G.maps.map(function (m) { return un(m.m); });
  var tab = Q("tab", 0), old = -1, view = -1, look = null, who = -1, mon = -1, fam = -1, eat = 0, page = 0, pick = 0, sel = null, floor = 0, opt = Object.assign({ wide: 0, hint: {} }, DS.load("saga1", {}));
  function keep() { DS.save("saga1", opt); }
  // ---- 記録 ----
  function b(a) { return V.main ? V.main[a] : 0; }                      // $CC00＋a
  function flag(n) { var v = b(0x91 + (n >> 1)); return n & 1 ? v & 15 : v >> 4; }
  function opened(n) { return b(0xA5 + (n >> 3)) >> (7 - (n & 7)) & 1; }
  function room() { return b(0xC7); } function me() { return [b(0xC9), b(0xC8)]; }
  function on() { return !!V.main && V.main.length > 200 && b(0) !== 255 && b(1) > 0x4D && G.mon[b(5)] && b(8) + b(9) > 0 && room() > 0 && room() < G.maps.length && b(0xC6) < 24; }
  function name(a) { return Array.prototype.map.call(a, function (v) { return v === 255 ? "" : G.ch[v] || ""; }).join(""); }
  function chr(i) {
    var o = i * 31, m = V.main; if (!m || m[o] === 255 || !G.mon[m[o + 5]] || !(m[o + 8] | m[o + 9])) return null; var f = m[o + 10], c = { i: i, st: m[o], nm: name(m.slice(o + 1, o + 5)), id: m[o + 5], hp: m[o + 6] | m[o + 7] << 8, mx: m[o + 8] | m[o + 9] << 8, kind: f & 128 ? 0 : f & 64 ? 2 : 1, heart: f & 15, s: [m[o + 11], m[o + 12], m[o + 13], m[o + 14]], it: [] };
    for (var k = 0; k < 8; k++) c.it.push([m[o + 15 + k * 2], m[o + 16 + k * 2]]);
    if (S.fight) { var d = V.b0, p = i * 32; c.st = d[p + 2]; c.hp = d[p + 3] | d[p + 4] << 8; for (k = 0; k < 8; k++) c.it[k] = [d[p + 14 + k], d[p + 22 + k]]; }
    c.it = c.it.filter(function (q) { return q[0] < 0xFC; }); return c;
  }
  function team() { var o = []; for (var i = 0; i < 4; i++) { var c = chr(i); if (c) o.push(c); } return o; }
  function bag() { var o = []; for (var i = 0; i < 8; i++) if (b(0x7C + i * 2) !== 255) o.push([b(0x7C + i * 2), b(0x7D + i * 2)]); return o; }
  function has(id) { return bag().some(function (q) { return q[0] === id; }) || team().some(function (c) { return c.it.some(function (q) { return q[0] === id; }); }); }
  var S = { fight: false };
  // 戦いの間は $D000 が 32 バイトずつの記録になる．味方の種類と最大 HP が $CC00 側と合うかで見分ける
  function fighting() { var d = V.b0, m = V.main, n = 0, f = V.foe; if (!d || !m || !f || f[0] > 199 || !f[1] || f[1] > 9) return false; for (var i = 0; i < 4; i++) { if (m[i * 31] === 255 || !(m[i * 31 + 8] | m[i * 31 + 9])) continue; if (d[i * 32 + 31] !== m[i * 31 + 5] || d[i * 32 + 5] !== m[i * 31 + 8] || d[i * 32 + 6] !== m[i * 31 + 9]) return false; n++; } return n > 0 && !!V.e0 && V.e0[31] === f[0] && (V.e0[5] | V.e0[6]) > 0; }
  function foes() {
    var o = []; for (var i = 0; i < 27; i++) { var e = V["e" + (i >> 2)], p = (i & 3) * 32; if (!e || e[p + 2] === 255 && !(e[p + 5] | e[p + 6]) || !(e[p + 5] | e[p + 6])) break; var id = e[p + 31], q = o.filter(function (g) { return g.id === id; })[0]; if (!q) o.push(q = { id: id, hp: [], mx: 0 }); q.hp.push(e[p + 3] | e[p + 4] << 8); q.mx = Math.max(q.mx, e[p + 5] | e[p + 6] << 8); } return o;
  }
  function meat(a, m) { return MEAT[a * 200 + m]; }
  function eaters() { return team().filter(function (c) { return c.id < 150; }); }
  // ---- 地図：命令の列を広げる（$153C と同じ．199 か所すべて本物と一致） ----
  function grid(i) {
    var g = new Uint8Array(4096).fill(0x1E), c = CMD[i], p = 0, x, y; function put(o, v) { if (o >= 0 && o < 4096) g[o] = v; }
    while (p < c.length) {
      var a = c[p++], op = a >> 6, t = a & 63; if (op === 3) break; if (op === 0) { put(c[p] << 4 | c[p + 1] >> 4, t); p += 2; continue; }
      var o = c[p] << 4 | c[p + 1] >> 4, h = Math.max(1, (c[p + 1] & 15) << 2 | c[p + 2] >> 6), w = Math.max(1, c[p + 2] & 63); p += 3;
      if (op === 2) { for (y = 0; y < h; y++) for (x = 0; x < w; x++) put(o + y * 64 + x, t + y * w + x); continue; }
      var u = c[p++], k = u >> 6, q = [t, u & 63];
      if (k < 2) { for (x = 0; x < w; x++) { put(o + x, q[(1 + x) & 1]); put(o + (h - 1) * 64 + x, q[(h + x) & 1]); } for (y = 0; y < h; y++) { put(o + y * 64, q[(1 + y) & 1]); put(o + w - 1 + y * 64, q[(w + y) & 1]); } }
      else for (y = 0; y < h; y++) for (x = 0; x < w; x++) put(o + y * 64 + x, q[(x + y) & 1]);
      if (k & 1) { put(o, t + 1); if (w === 1) { put(o + (h - 1) * 64, t + 2); continue; } put(o + w - 1, t + 2); if (h > 1) { put(o + (h - 1) * 64 + w - 1, t + 4); put(o + (h - 1) * 64, t + 3); } }
    } return g;
  }
  var MAPS = {}, ORD = [];
  function mapOf(i) {
    if (MAPS[i]) return MAPS[i]; var g = grid(i), c = DK.mk(1024, 992), q = c.getContext("2d"), s = G.maps[i].s * 16, x, y, n = {}, bg = 0x1E, best = 0; if (!DS.img.cells || !DS.img.cells.width) return null;
    for (y = 0; y < 62; y++) for (x = 0; x < 64; x++) { var v = g[y * 64 + x]; if (!x || !y || x === 63 || y === 61) { n[v] = (n[v] || 0) + 1; if (n[v] > best) { best = n[v]; bg = v; } } q.drawImage(DS.img.cells, (v & 31) * 16, s, 16, 16, x * 16, y * 16, 16, 16); }
    // つながった島に分ける（一枚の地図に，別の階や別の家が並んでいる）
    var gap = {}; gap[bg] = gap[0x1E] = 1; G.dark[G.maps[i].s].forEach(function (v) { if (n[v]) gap[v] = 1; });
    var id = new Int16Array(3968).fill(-1), box = [], st; for (var k = 0; k < 3968; k++) { if (id[k] >= 0 || gap[g[k]]) continue; var B = [99, 99, -1, -1, 0]; st = [k]; id[k] = box.length; while (st.length) { var p = st.pop(); x = p & 63; y = p >> 6; B[4]++; B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); for (var dy = -1; dy < 2; dy++) for (var dx = -1; dx < 2; dx++) { var X1 = x + dx, Y1 = y + dy, r = Y1 * 64 + X1; if (X1 < 0 || Y1 < 0 || X1 > 63 || Y1 > 61 || id[r] >= 0 || gap[g[r]]) continue; id[r] = box.length; st.push(r); } } box.push(B); }
    MAPS[i] = { c: c, g: g, id: id, box: box }; ORD.push(i); if (ORD.length > 5) delete MAPS[ORD.shift()]; return MAPS[i];
  }
  function boxAt(m, x, y) { for (var r = 0; r < 4; r++) for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || x + i < 0 || x + i > 63 || y + j < 0 || y + j > 61) continue; var k = m.id[(y + j) * 64 + x + i]; if (k >= 0 && m.box[k][4] > 12) return m.box[k]; } var o = [99, 99, 0, 0]; m.box.forEach(function (q) { if (q[4] < 8) return; o[0] = Math.min(o[0], q[0]); o[1] = Math.min(o[1], q[1]); o[2] = Math.max(o[2], q[2]); o[3] = Math.max(o[3], q[3]); }); return o[2] ? o : [0, 0, 63, 61]; }
  function pname(i) { var m = G.maps[i], n = DS.tr(m.n); if (i < 24) return DS.tr("とう") + " " + i + DS.tr("かい"); if (m.f && i < 0x46) return DS.tr("かいだん") + " " + m.f[0] + "〜" + m.f[1] + DS.tr("かい"); if (m.f && m.w === 5) return n + " (" + m.f[0] + DS.tr("かい") + ")"; return n; }
  function mons(i) { var o = {}; G.maps[i].z.forEach(function (z) { G.zone[z].forEach(function (q) { o[q[0]] = Math.max(o[q[0]] || 0, q[1]); }); }); return Object.keys(o).map(function (k) { return [+k, o[k]]; }).sort(function (a, c) { return c[1] - a[1]; }); }
  // ---- 部品 ----
  function T(s, x, y, z, c, a, m, bo) { DK.fitx(String(s), x, y, z, c || INK, a || "left", m || 300, bo !== false); }
  function card(x, y, w, h, o) { o = o || {}; DK.card(x, y, w, h, { c: o.c || "#fffef6", c2: o.c2 || "#fdeccb", line: o.line || "#8a5a30", lw: o.lw || 1.3, r: 6, key: "cd" + (o.c || ""), flat: o.flat }); }
  function btn(id, x, y, w, h, s, act, o) { o = o || {}; DK.btn(id, x, y, w, h, s, act, { on: "#fff0a0", on2: "#f8b830", c: o.c || "#5a78d8", c2: o.c2 || "#3048a0", ink: "#fff", inkOn: "#5a2800", line: "#201848", z: o.z || 12 }); }
  function head(s, r, c) { DK.put("hd" + (c || ""), 0, 0, 320, 25, function (g, w, h) { g.fillStyle = c || "#c8482c"; g.fillRect(0, 0, w, h); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffffff50", "#00000028"]); g.fillRect(0, 0, w, h); g.fillStyle = "#ffe080"; g.fillRect(0, h - 2.4, w, 1.2); }); T(s, 9, 4, 15, "#fff", "left", r ? 190 : 300); if (r) T(r, 312, 6, 12, "#fff6c0", "right", 112); }
  function back() { btn("back", 262, 3, 52, 19, "もどる", false, { c: "#e8a020", c2: "#a86008" }); }
  function pic(id, cx, by, w, h, o) { var k = G.mon[id] ? G.mon[id][4] : -1; if (k < 0) { var s0 = Math.min(3, Math.floor(Math.min(w, h) / 16)); return spr(G.mon[id] ? G.mon[id][5] : 0, cx - 8 * s0, by - 16 * s0, s0); } var n = "m" + k, z = DK.size(n), s = Math.min(w / z[0], h / z[1], (o && o.max) || 2); s = Math.max(1 / 3, Math.floor(s * 3) / 3); DK.artb(n, cx, by, s, o); }
  function spr(k, x, y, s, still) { DK.art("s" + k + (still ? 0 : 0), x, y + (still || DS.tick >> 3 & 1 ? 0 : -0.7), s || 1, { flip: !still && !!(DS.tick >> 3 & 1) }); }
  function spr1(c, x, y, s) { DK.art("s" + G.mon[c.id][5] + "0", x, y, s, { flip: !!(DS.tick >> 3 & 1), a: c.hp ? 1 : 0.4 }); }
  function gauge(x, y, w, h, v, m, c) { var g = DS.g, r = m ? Math.max(0, Math.min(1, v / m)) : 0; DK.rr(g, x, y, w, h, h / 2); g.fillStyle = "#4a3a60"; g.fill(); if (r > 0) { DK.rr(g, x + 0.8, y + 0.8, Math.max(h - 1.6, (w - 1.6) * r), h - 1.6, h / 2 - 0.8); g.fillStyle = c || (r > 0.5 ? "#48c060" : r > 0.25 ? "#f8a828" : "#f04050"); g.fill(); } }
  function chip(s, x, y, bg, z) { z = z || 9; var w = DK.fitw(s, z) + 9; DK.rr(DS.g, x, y, w, z + 4, 5); DS.g.fillStyle = bg; DS.g.fill(); T(s, x + w / 2, y + 1.6, z, "#fff", "center", w - 4); return w + 3; }
  function sky(k) { var P = [["#ffe8b8", "#ffd0a0"], ["#d4f0ff", "#ffe8c8"], ["#fff2d0", "#ffe0d0"], ["#ffe4e0", "#ffd0b8"], ["#e4e0ff", "#ffd8e8"], ["#e0f8e0", "#fff0c0"]][k]; DK.put("bg" + k, 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, P); g.fillRect(0, 0, w, h); var R = DK.rnd(5 + k); g.fillStyle = "#ffffff50"; for (var i = 0; i < 14; i++) { var x = R() * w, y = 30 + R() * 180; g.beginPath(); g.arc(x, y, 9 + R() * 8, 0, 7); g.arc(x + 12, y + 3, 7 + R() * 6, 0, 7); g.arc(x - 12, y + 4, 6 + R() * 5, 0, 7); g.fill(); } }); }
  var WEAK = { 0xDF: "ほのお", 0xE0: "でんき", 0xE1: "れいき" }, STR = { 0xD1: "ほのお", 0xD2: "れいき", 0xD3: "でんき", 0xD4: "どく", 0xD5: "せきか", 0xD6: "マヒ", 0xD7: "ぶき", 0xD8: "じしん", 0xDA: "へんか", 0xDB: "ダメージ", 0xDD: "れいき・ぶき", 0xDE: "すべて", 0xF8: "マヒ・ぶき" };
  function traits(id) { var o = { w: [], s: [], k: [] }; G.mon[id][3].forEach(function (v) { if (WEAK[v]) o.w.push(WEAK[v]); else if (STR[v]) o.s.push(STR[v]); else o.k.push(v); }); return o; }
  function chips(id, x, y, max) { var t = traits(id), x0 = x; t.w.forEach(function (s) { x += chip(DS.tr("よわい") + " " + DS.tr(s), x, y, "#e84838"); }); t.s.forEach(function (s) { var q = DS.tr("つよい") + " " + DS.tr(s); if (x + DK.fitw(q, 9) + 9 < x0 + max) x += chip(q, x, y, "#5868a8"); }); return x > x0; }
  function iname(v) { return WEAK[v] ? DS.tr("よわい") + " " + DS.tr(WEAK[v]) : STR[v] ? DS.tr("つよい") + " " + DS.tr(STR[v]) : v === 9 ? "ハート" : v >= 14 && v <= 16 ? "HP" + (v - 13) * 200 : G.item[v] || "？"; } function mname(v) { return G.mon[v][0]; }
  function low(q) { var m = G.use[q[0]]; return m < 254 && q[1] <= Math.max(1, m * 0.2); }

  function letter(M, e) { var u = []; M.ex.forEach(function (x) { if (u.indexOf(x[2]) < 0) u.push(x[2]); }); return String.fromCharCode(65 + u.indexOf(e[2]) % 26); }
  // ---- ちず ----
  function chest(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#301808"; DK.rr(g, -8, -7, 16, 14, 2.6); g.fill(); g.fillStyle = "#d8802c"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = "#ffb858"; g.fillRect(-6.4, -5.4, 12.8, 3.6); g.fillStyle = "#ffe880"; g.fillRect(-7, -1.6, 14, 1.6); g.fillRect(-1.8, -3, 3.6, 5); g.restore(); }
  function drawMap(g) {
    var c = room(), i = view >= 0 ? view : c, here = view < 0, M = G.maps[i], m = mapOf(i), P = me(), left = M.ch.filter(function (q) { return !opened(q[0]); });
    head(pname(i), i < 24 && FL[i] ? DS.tr(FL[i]) : DS.tr(G.worlds[M.w])); if (!m) return; var VX = 5, VY = 29, VW = 310, VH = 146; DK.well(VX - 1, VY - 1, VW + 2, VH + 2, "#1c1440", 5); g.save(); DK.rr(g, VX, VY, VW, VH, 4); g.clip();
    var FIELD = [0x18, 0x58, 0x66, 0x7A, 0x88].indexOf(i) >= 0, B = FIELD ? [0, 0, 63, 61] : here ? boxAt(m, P[0], P[1]) : look ? boxAt(m, look[0], look[1]) : boxAt(m, 0, 0), bw = B[2] - B[0] + 1.4, bh = B[3] - B[1] + 1.4, s, ox, oy, fit = Math.min(1.6, VW / (bw * 16), VH / (bh * 16)), wide = opt.wide || !here || fit >= 0.95;
    if (wide) { s = fit; ox = VX + (VW - (B[2] - B[0] + 1) * 16 * s) / 2 - B[0] * 16 * s; oy = VY + (VH - (B[3] - B[1] + 1) * 16 * s) / 2 - B[1] * 16 * s; } else { s = 1; ox = VX + VW / 2 - P[0] * 16 - 8; oy = VY + VH / 2 - P[1] * 16 - 8; ox = Math.min(VX - B[0] * 16 + 8, Math.max(ox, VX + VW - (B[2] + 1) * 16 - 8)); oy = Math.min(VY - B[1] * 16 + 8, Math.max(oy, VY + VH - (B[3] + 1) * 16 - 8)); if ((B[2] - B[0] + 1) * 16 < VW) ox = VX + (VW - (B[2] - B[0] + 1) * 16) / 2 - B[0] * 16; if ((B[3] - B[1] + 1) * 16 < VH) oy = VY + (VH - (B[3] - B[1] + 1) * 16) / 2 - B[1] * 16; }
    ox = Math.round(ox * 3) / 3; oy = Math.round(oy * 3) / 3; g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; g.drawImage(m.c, ox, oy, 1024 * s, 992 * s); g.imageSmoothingEnabled = false;
    function XX(x) { return ox + (x * 16 + 8) * s; } function YY(y) { return oy + (y * 16 + 8) * s; } function vis(x, y) { return x > VX && x < VX + VW && y > VY && y < VY + VH && x > XX(B[0] - 2) && x < XX(B[2] + 2) && y > YY(B[1] - 2) && y < YY(B[3] + 2); }
    var used = []; M.ex.forEach(function (e, k) { var x = XX(e[0]), y = YY(e[1]); if (!vis(x, y)) return; var r = 6; g.fillStyle = "#201848"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#58d0ff"; g.beginPath(); g.arc(x, y, r - 1.4, 0, 7); g.fill(); T(letter(M, e), x, y - 4.6, 8, "#102050", "center", 9); DS.hit("go:" + e[2] + ":" + k, x - 11, y - 11, 22, 22); used.push([x, y]); });
    left.forEach(function (q, k) { var x = XX(q[1]), y = YY(q[2]); if (!vis(x, y)) return; chest(x, y, Math.max(0.7, s)); DS.hit("box:" + q[3], x - 11, y - 11, 22, 22); });
    if (here) { var x = XX(P[0]), y = YY(P[1]), u = DK.pulse(14), c0 = team()[0]; if (c0) spr1(c0, x - 8 * Math.max(0.8, s), y - 8 * Math.max(0.8, s), Math.max(0.8, s)); [["#fff", 3], ["#f02860", 1.6]].forEach(function (q) { g.strokeStyle = q[0]; g.lineWidth = q[1]; g.beginPath(); g.arc(x, y, 11 + u * 3, 0, 7); g.stroke(); }); }
    g.restore();
    if (here) { if (fit < 0.95) btn("wide", 256, 32, 56, 22, opt.wide ? "ちかく" : "ぜんたい"); } else btn("here", 236, 32, 76, 22, "いまの 場所", false, { c: "#e8a020", c2: "#a86008" });
    // 下の帯：出入口の行き先，宝箱
    card(5, 179, 310, 32); if (sel) { chest(22, 195, 1.1); T(sel, 40, 187, 15, INK, "left", 260); return; }
    var L = M.ex.map(function (e, k) { return [k, e]; }).filter(function (q) { return vis(XX(q[1][0]), YY(q[1][1])); }), seen = {}; L = L.filter(function (q) { if (seen[q[1][2]]) return false; seen[q[1][2]] = 1; return true; });
    if (!L.length) T(M.w === 1 || M.w > 1 && M.w < 5 ? "はしから そとへ でられる" : "ここに かいだんは ない", 13, 188, 12, SUB, "left", 200); var n = Math.min(4, L.length), w = (left.length ? 236 : 300) / Math.max(1, n); for (var k = 0; k < n; k++) { var q = L[(k + page * 4) % L.length], x = 10 + k * w; g.fillStyle = "#58d0ff"; DK.rr(g, x, 182, 15, 13, 4); g.fill(); T(letter(M, q[1]), x + 7.5, 183.5, 9.5, "#102050", "center", 12); T(pname(q[1][2]), x + 1, 196.5, 10.5, INK, "left", w - 5); DS.hit("go:" + q[1][2] + ":" + q[0], x, 179, w, 32); }
    if (L.length > 4) { btn("page", left.length ? 226 : 290, 181, 22, 14, "▶", false, { z: 9 }); } if (left.length) { chest(262, 195, 1.1); T("のこり", 276, 183, 9, SUB); T(left.length, 292, 193, 14, RED, "center"); }
  }

  // ---- とう ----
  var FY = function (f) { return 206 - (f - 1) * 7.55; };
  function tower() {
    DK.put("tower", 0, 25, 150, 189, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#2850b0", "#78b8f0", "#d8f0ff", "#a8e0a0"]); g.fillRect(0, 0, w, h); var R = DK.rnd(3), i; g.fillStyle = "#fff"; for (i = 0; i < 26; i++) { g.globalAlpha = 0.4 + R() * 0.6; g.fillRect(R() * w, R() * 40, 1.2, 1.2); } g.globalAlpha = 1;
      function cloud(x, y, r) { g.fillStyle = "#ffffffd0"; g.beginPath(); g.arc(x, y, r, 0, 7); g.arc(x + r, y + 2, r * 0.8, 0, 7); g.arc(x - r, y + 2, r * 0.75, 0, 7); g.fill(); } cloud(22, 118, 8); cloud(130, 86, 9); cloud(24, 66, 7); cloud(128, 40, 6);
      g.fillStyle = "#4aa050"; g.beginPath(); g.ellipse(75, h + 6, 100, 22, 0, 0, 7); g.fill(); for (i = 1; i <= 23; i++) { var y = FY(i) - 25, q = 30 - i * 0.72, on = i === 5 || i === 10 || i === 16 || i === 1 || i === 23; g.fillStyle = DK.grad(g, 75 - q, 0, 75 + q, 0, on ? ["#ffe9a8", "#fff6d8", "#d8983c"] : ["#e8d8f0", "#fffaff", "#a890c0"]); g.fillRect(75 - q, y - 6.4, q * 2, 7); g.fillStyle = "#6a5088"; g.fillRect(75 - q - 1, y + 0.2, q * 2 + 2, 0.9); g.fillStyle = "#5a4078"; for (var k = -1; k < 2; k++) { DK.rr(g, 75 + k * q * 0.55 - 1.2, y - 4.6, 2.4, 3.6, 1.1); g.fill(); } }
      g.fillStyle = "#f04858"; g.beginPath(); g.moveTo(60, FY(23) - 31.5); g.lineTo(75, FY(23) - 45); g.lineTo(90, FY(23) - 31.5); g.fill();
      [[1, 24, "#58b050"], [5, 126, "#3890e0"], [10, 22, "#ffffff"], [16, 128, "#8888a8"]].forEach(function (e) { var y = FY(e[0]) - 26, L = e[1] < 75; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(L ? 45 : 105, y); g.lineTo(e[1], y); g.stroke(); g.setLineDash([]); g.fillStyle = "#705040"; g.beginPath(); g.moveTo(e[1] - 16, y); g.lineTo(e[1] + 16, y); g.lineTo(e[1], y + 11); g.fill(); g.fillStyle = e[2]; g.beginPath(); g.ellipse(e[1], y - 1, 18, 5, 0, 0, 7); g.fill(); });
    }); [[1, 24, 0x1B], [5, 126, 0], [10, 22, 0], [16, 128, 0]].forEach(function () {});
  }
  function drawTower(g) {
    var nf = b(0xC6) || 1, top = b(0xC5) || 1, f = floor || nf, M = G.maps[f]; head("とう", "さいこう " + top + "かい"); tower(); var y = FY(f); g.strokeStyle = "#f02860"; g.lineWidth = 2; DK.rr(g, 75 - (31 - f * 0.72), y - 7.4, (31 - f * 0.72) * 2, 9, 2); g.stroke();
    for (var i = 1; i < 24; i++) DS.hit("fl:" + i, 30, FY(i) - 7, 90, 7.6); if (top < 23) { g.strokeStyle = "#ffb000"; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(34, FY(top) - 7.4); g.lineTo(116, FY(top) - 7.4); g.stroke(); g.setLineDash([]); }
    var c0 = team()[0]; if (c0) { var u = DK.pulse(12); DK.say("", 108, FY(nf) - 13, 24, 20, 104 - nf * 0.7, FY(nf) - 3); spr1(c0, 112, FY(nf) - 12 - u, 1); }
    card(154, 29, 162, 182); T(f + DS.tr("かい"), 164, 35, 22, RED, "left", 70); if (f === nf) chip("いま ここ", 252, 40, "#f02860", 10); else if (f > top) chip("まだ", 270, 40, "#8878a0", 10);
    var yy = 64; if (FL[f]) { DK.rr(g, 160, yy, 150, 20, 5); g.fillStyle = "#ffe48c"; g.fill(); T("とびらの さき", 165, yy + 2.5, 9, "#8a5010", "left", 54); T(FL[f], 306, yy + 3, 13, INK, "right", 86); yy += 25; }
    var L = G.maps.map(function (m, i) { return [m, i]; }).filter(function (q) { return q[0].w === 5 && q[0].f && q[0].f[0] === f && M.ex.some(function (e) { return e[2] === q[1]; }) || q[0].w === 5 && q[0].f && q[0].f[0] === f && q[0].ex.some(function (e) { return e[2] === f; }); }), n = 0, box = M.ch.slice(); L.forEach(function (q) { box = box.concat(q[0].ch); });
    if (f !== 1 && L.length && !FL[f]) { T("ちいさな せかいの とびら", 164, yy, 10.5, SUB, "left", 146); yy += 14; } box = box.filter(function (q) { return !opened(q[0]); });
    if (L.length && !FL[f]) { L.slice(0, 2).forEach(function (q, k) { btn("go:" + q[1], 160 + k * 76, yy, 73, 22, L.length > 1 ? "なかを 見る " + "①②"[k] : "なかを 見る", false, { z: 10 }); }); yy += 27; }
    if (box.length) { chest(172, yy + 9, 1); T("のこり", 184, yy + 3, 10, SUB); T(box.length + DS.tr("こ"), 218, yy, 14, INK); yy += 21; }
    var z = mons(f).slice(0, 4); if (z.length) { T("でる まもの", 164, yy + 1, 10.5, SUB); yy += 13; var h = Math.min(44, 180 - (yy - 29) - 28), w = 37; z.forEach(function (q, k) { pic(q[0], 180 + k * w, yy + h, 34, h, { max: 1 }); DS.hit("mon:" + q[0], 162 + k * w, yy, w, h); }); }
    btn("go:" + f, 160, 184, 150, 23, "この かいの ちず", false, { c: "#e8a020", c2: "#a86008", z: 13 });
  }

  // ---- なかま ----
  var KN = ["にんげん", "エスパー", "モンスター"];
  function hearts(n, x, y) { for (var i = 0; i < Math.min(3, n); i++) { var g = DS.g, u = x + i * 9; g.fillStyle = "#f04070"; g.beginPath(); g.moveTo(u, y + 2); g.bezierCurveTo(u - 5, y - 3, u - 5, y + 4, u, y + 6.5); g.bezierCurveTo(u + 5, y + 4, u + 5, y - 3, u, y + 2); g.fill(); } }
  var STN = ["たおれた", "いし", "のろい", "もうもく", "どく", "こんらん", "マヒ", "ねむり"]; function stText(c) { if (!c.hp) return STN[0]; for (var i = 0; i < 8; i++) if (c.st >> i & 1) return STN[i]; return ""; }
  function drawParty(g) {
    if (who >= 0 && chr(who)) return drawWho(g, chr(who)); var L = team(), gold = b(0x8E) | b(0x8F) << 8; head("なかまの もちものと のこり"); for (var i = 0; i < 4; i++) {
      var c = chr(i), x = 4 + (i & 1) * 158, y = 28 + (i >> 1) * 93, bad; card(x, y, 154, 90, c && !c.hp ? { c: "#eee4f0", c2: "#d8c8dc" } : null); if (!c) { T("あき", x + 77, y + 38, 13, "#b8a890", "center"); continue; } DS.hit("who:" + i, x, y, 154, 90);
      spr1(c, x + 5, y + 4, 1.5); T(c.nm, x + 33, y + 4, 12.5, INK, "left", 50); T(c.kind === 2 ? mname(c.id) : KN[c.kind], x + 149, y + 5, 10, SUB, "right", 66); gauge(x + 33, y + 20, 62, 7, c.hp, c.mx); T(c.hp + "/" + c.mx, x + 149, y + 17.5, 10.5, c.hp < c.mx / 4 ? RED : INK, "right", 50); if (stText(c)) chip(stText(c), x + 33, y + 28, "#8a40a0", 8);
      var w = c.it.slice().sort(function (p, q) { return (G.use[p[0]] >= 254) - (G.use[q[0]] >= 254) || p[1] / G.use[p[0]] - q[1] / G.use[q[0]]; }).slice(0, 4); w.forEach(function (q, k) { var yy = y + 34 + k * 13.5 + (stText(c) ? 3 : 0), lo = low(q); T(iname(q[0]), x + 8, yy, 10.5, lo ? RED : INK, "left", 74); if (G.use[q[0]] < 254) { gauge(x + 85, yy + 3, 38, 6, q[1], G.use[q[0]]); T(q[1], x + 148, yy, 11, lo ? RED : INK, "right", 22); } else T("ずっと", x + 148, yy + 0.5, 9, SUB, "right", 40); });
    }
  }
  function drawWho(g, c) {
    head(c.nm + "　" + (c.kind === 2 ? mname(c.id) : DS.tr(KN[c.kind]))); back(); card(4, 28, 116, 183); card(124, 28, 192, 183); if (c.kind === 2) pic(c.id, 62, 96, 100, 62, { max: 1.6 }); else spr1(c, 38, 40, 3); gauge(14, 101, 96, 9, c.hp, c.mx); T(c.hp + " / " + c.mx, 62, 112, 13, INK, "center", 100); if (c.heart) hearts(c.heart, 96, 34);
    ["ちから", "ぼうぎょ", "すばやさ", "まりょく"].forEach(function (s, k) { T(s, 12, 131 + k * 15, 10.5, SUB, "left", 40); gauge(56, 134 + k * 15, 32, 6, c.s[k], 99, "#5878e0"); T(c.s[k], 112, 130 + k * 15, 12, INK, "right", 24); });
    T(["くすりを のんで つよくなる", "たたかうと かってに そだつ", "にくを たべて へんしん"][c.kind], 62, 193, 9, "#a05010", "center", 108); c.it.forEach(function (q, k) { var y = 34 + k * 21.5, m = G.use[q[0]], lo = low(q); T(iname(q[0]), 132, y, 13, lo ? RED : INK, "left", 96); if (m < 254) { gauge(232, y + 4, 48, 8, q[1], m); T(q[1], 309, y, 14, lo ? RED : INK, "right", 26); } else T("へらない", 309, y + 2, 10, SUB, "right", 60); });
  }

  // ---- にく ----
  function eater() { var e = eaters(); if (!e.length) return null; eat %= e.length; return e[eat]; }
  function result(g, x, y, w, h, m, a, hp0) {      // m の肉 → 何になるか
    var t = meat(a, m), same = t === a, up = G.mon[t][1] >= G.mon[a][1]; card(x, y, w, h, same ? { c: "#f4f0ea", c2: "#e4dccf" } : up ? { c: "#fbfff0", c2: "#d4f4b8", line: "#3c8838" } : { c: "#fff6f2", c2: "#ffd8c8", line: "#c05038" }); pic(m, x + 22, y + h - 14, 36, h - 20, { max: 1 }); T(mname(m), x + 23, y + h - 13, 8.5, SUB, "center", 44); g.fillStyle = "#e87020"; g.beginPath(); g.moveTo(x + 46, y + h / 2 - 7); g.lineTo(x + 55, y + h / 2); g.lineTo(x + 46, y + h / 2 + 7); g.fill();
    if (same) { T("かわらない", x + w - 48, y + h / 2 - 7, 12, SUB, "center", 84); return; } pic(t, x + 80, y + h - 5, 44, h - 9, { max: 1.3 }); T(mname(t), x + 104, y + 6, 11.5, INK, "left", w - 108); T("HP " + G.mon[t][1], x + 104, y + 21, 11, up ? "#207830" : "#b83018", "left", w - 108); T(up ? "▲つよそう" : "▼よわくなる", x + 104, y + 34, 9.5, up ? "#207830" : "#b83018", "left", w - 108);
  }
  function drawMeat(g) {
    var c = eater(), a = c ? c.id : 144; if (pick) return drawPick(g, a, c); head(c ? DS.tr("{}が にくを たべると").replace("{}", c.nm) : "べビードラゴンが たべると（ためし）"); if (eaters().length > 1) btn("eater", 256, 3, 58, 19, "つぎの人");
    var F = S.fight ? foes().map(function (f) { return [f.id, 0]; }) : mons(room()).length ? mons(room()) : mons(b(0xC6) || 1), seen = {}; F = F.filter(function (q) { return q[0] < 150 && !seen[q[0]] && (seen[q[0]] = 1); }); card(4, 28, 78, 183, { c: "#fff4f4", c2: "#ffd4d8", line: "#b04868" }); pic(a, 43, 92, 72, 58, { max: 1.4 }); T(mname(a), 43, 95, 11.5, INK, "center", 72); T("HP " + (c ? c.mx : G.mon[a][1]), 43, 111, 11, SUB, "center", 72); DK.wrap("にくは たたかいの あとに でることがある", 10, 128, 66, 9, SUB, 11.5); btn("pick", 9, 166, 68, 40, "なりたい", false, { c: "#e85878", c2: "#a02848", z: 14 });
    var pp = 3, n = Math.ceil(F.length / pp); page %= Math.max(1, n); if (!F.length) { card(86, 28, 230, 183); T("ここには にくを おとす", 201, 104, 13, SUB, "center"); T("まものが いない", 201, 122, 13, SUB, "center"); return; } T(S.fight ? "いまの てきの にく" : "このあたりの にく", 90, 28, 11, SUB, "left", 150); if (n > 1) btn("page", 262, 27, 54, 17, DS.tr("つぎ") + " " + (page + 1) + "/" + n, false, { z: 10 });
    F.slice(page * pp, page * pp + pp).forEach(function (q, k) { result(g, 86, 46 + k * 55.5, 230, 53, q[0], a); DS.hit("mon:" + q[0], 86, 46 + k * 55.5, 230, 53); });
  }
  // なりたい魔物から，要る肉をさがす
  function drawPick(g, a, c) {
    if (fam < 0) { head("なにに なりたい？"); back(); for (var i = 0; i < 25; i++) { var x = 4 + i % 7 * 44.8, y = 28 + Math.floor(i / 7) * 46; card(x, y, 43, 44, { c: "#fffdf0", c2: "#f4e0c0" }); pic(i * 6 + 3, x + 21.5, y + 33, 36, 29, { max: 0.7 }); T(X.FAM[i], x + 21.5, y + 34, 7.5, INK, "center", 40); DS.hit("fam:" + i, x, y, 43, 44); } return; }
    if (mon < 0) { head(X.FAM[fam]); back(); for (i = 0; i < 6; i++) { x = 4 + i % 3 * 105; y = 28 + Math.floor(i / 3) * 92; var id = fam * 6 + i, w = ways(a, id).length; card(x, y, 102, 89, id === a ? { c: "#fff8b0", c2: "#ffe070" } : null); pic(id, x + 51, y + 52, 80, 46, { max: 1.2 }); T(mname(id), x + 51, y + 54, 11.5, INK, "center", 96); T(id === a ? "いまの すがた" : w ? "なれる にく " + w : "いまは なれない", x + 51, y + 71, 9.5, id === a ? "#a05010" : w ? "#207830" : "#a09090", "center", 96); DS.hit("mon:" + id, x, y, 102, 89); } return; }
    drawMon(g, mon, a, c);
  }
  function ways(a, t) { var o = []; if (a !== t) for (var m = 0; m < 150; m++) if (meat(a, m) === t) o.push(m); return o; }
  function where(id) { var o = []; G.maps.forEach(function (m, i) { if (m.z.some(function (z) { return G.zone[z].some(function (q) { return q[0] === id; }); }) && !o.some(function (j) { return pname(j) === pname(i); })) o.push(i); }); return o; }
  function drawMon(g, id, a, c) {
    var t = traits(id), m = G.mon[id]; head(m[0]); back(); card(4, 28, 118, 183); pic(id, 63, 98, 106, 66, { max: 1.7 }); T("HP " + m[1], 63, 103, 14, RED, "center"); ["ちから", "ぼうぎょ", "すばやさ", "まりょく"].forEach(function (s, k) { T(s, 12, 123 + k * 14, 10, SUB, "left", 44); gauge(58, 126 + k * 14, 34, 6, m[2][k], 99, "#5878e0"); T(m[2][k], 115, 122 + k * 14, 11, INK, "right", 24); }); chips(id, 9, 182, 112); T(m[4] < 25 ? X.FAM[m[4]] : "ひと・そのほか", 63, 197, 10, SUB, "center", 108);
    card(126, 28, 190, 54); T("わざ", 133, 32, 10, SUB); t.k.slice(0, 6).forEach(function (v, k) { T(iname(v), 134 + (k & 1) * 92, 45 + (k >> 1) * 12, 11, INK, "left", 86); });
    var W = where(id); card(126, 85, 190, 50, { c: "#f0faff", c2: "#cce8fc", line: "#3870a8" }); T("でる ところ", 133, 88, 10, SUB); if (!W.length) T("とくべつな たたかいだけ", 133, 104, 12, INK, "left", 176); W.slice(0, 2).forEach(function (i, k) { T((i > 23 ? DS.tr(G.worlds[G.maps[i].w]) + "・" : "") + pname(i), 134, 101 + k * 15, 11.5, INK, "left", 176); }); if (W.length > 2) T("ほか " + (W.length - 2), 310, 88, 10, SUB, "right", 60);
    card(126, 138, 190, 73, { c: "#fff4f4", c2: "#ffd4d8", line: "#b04868" }); if (id > 149) { T("この あいては にくを おとさない", 221, 168, 12, SUB, "center", 180); return; } var w = ways(a, id), seen = {}; T(c ? DS.tr("{}が これに なる にく").replace("{}", c.nm) : "べビードラゴンが これに なる にく", 133, 142, 10.5, SUB, "left", 176); if (id === a) T("いま この すがた", 221, 170, 14, "#a05010", "center"); else if (!w.length) { T("いまの すがたからは なれない", 221, 164, 12, INK, "center", 180); T("べつの まものを はさむと なれることも", 221, 182, 9.5, SUB, "center", 180); } else w.slice(0, 4).forEach(function (v, k) { pic(v, 151 + k * 46, 194, 40, 36, { max: 0.8 }); T(mname(v), 151 + k * 46, 196, 8.5, INK, "center", 44); }); if (w.length > 4) T("ほか " + (w.length - 4), 310, 142, 10, SUB, "right", 40);
  }

  // ---- てき ----
  function drawFoe(g) {
    if (mon >= 0 && !pick) return drawMon(g, mon, eater() ? eater().id : 144, eater());
    if (S.fight) {
      var L = foes(), n = L.length, h = n > 2 ? 60 : n > 1 ? 91 : 183, e = eater(); head("たたかい", eater() ? "" : ""); L.slice(0, 3).forEach(function (f, k) {
        var y = 28 + k * (h + 1.6), live = f.hp.filter(function (v) { return v > 0; }), big = n === 1; card(4, y, 312, h, { c: "#fffaf4", c2: "#ffdcd0", line: "#b84028" }); DS.hit("mon:" + f.id, 4, y, 312, h); if (big) pic(f.id, 74, y + 128, 128, 116, { max: 2.6 }); else pic(f.id, 38, y + h - 4, 62, h - 8, { max: 1.4 }); var x = big ? 146 : 76; T(mname(f.id), x, y + 5, 14, INK, "left", big ? 120 : 110); T(DS.tr("のこり") + " " + live.length, big ? 308 : 308, y + 6, 12, RED, "right", 60);
        var N = Math.min(f.hp.length, big ? 8 : 6), cw = big ? 80 : 76; f.hp.slice(0, N).forEach(function (v, j) { var xx = x + (j % (big ? 2 : 3)) * cw, yy = y + 23 + Math.floor(j / (big ? 2 : 3)) * (big ? 20 : 16); gauge(xx, yy + 3, big ? 46 : 42, 7, v, f.mx); T(v || "×", xx + cw - 3, yy, 11, v ? INK : "#b0a0a0", "right", 28); });
        if (big) { var yy = y + 27 + Math.ceil(N / 2) * 20, t = traits(f.id); if (chips(f.id, x, yy, 160)) yy += 17; T("わざ", x, yy, 9.5, SUB); t.k.slice(0, 6).forEach(function (v, j) { T(iname(v), x + (j & 1) * 80, yy + 12 + (j >> 1) * 12.5, 10.5, INK, "left", 76); }); if (f.id < 150 && e) result(g, 9, y + 131, 230, 49, f.id, e.id); }
        else if (h < 80) { if (N < 4) { var nx = x; if (chips(f.id, x, y + 42, 104)) nx = 0; if (e && f.id < 150) { var r3 = meat(e.id, f.id); T(DS.tr("にく") + " → " + DS.tr(r3 === e.id ? "かわらない" : mname(r3)), 308, y + 42, 11, r3 === e.id ? SUB : G.mon[r3][1] >= G.mon[e.id][1] ? "#207830" : "#b83018", "right", 122); } } }
        else { chips(f.id, x, y + 56, 230); if (e && f.id < 150) { var r = meat(e.id, f.id); T(DS.tr("にく") + "： " + e.nm + " → " + DS.tr(r === e.id ? "かわらない" : mname(r)), x, y + 73, 11, r === e.id ? SUB : G.mon[r][1] >= G.mon[e.id][1] ? "#207830" : "#b83018", "left", 230); } }
      }); return;
    }
    var i = view >= 0 ? view : room(), z = mons(i); if (!z.length && i !== room()) z = mons(room()); head("ここに でる まもの", pname(i)); if (!z.length) { card(4, 28, 312, 183); T("ここには まものが でない", 160, 92, 16, SUB, "center"); T("ひとやすみ しよう", 160, 118, 13, SUB, "center"); return; }
    var pp = 6, np = Math.ceil(z.length / pp); page %= np; z.slice(page * pp, page * pp + pp).forEach(function (q, k) { var x = 4 + k % 3 * 105, y = 28 + Math.floor(k / 3) * 82, w = traits(q[0]).w; card(x, y, 102, 80); pic(q[0], x + 51, y + 49, 80, 44, { max: 1.2 }); T(mname(q[0]), x + 51, y + 51, 11.5, INK, "center", 96); if (w.length) chip(DS.tr("よわい") + " " + DS.tr(w[0]), x + 4, y + 4, "#e84838", 8.5); T("HP " + G.mon[q[0]][1], x + 51, y + 65, 10.5, SUB, "center"); DS.hit("mon:" + q[0], x, y, 102, 80); });
    if (np > 1) btn("page", 230, 193, 86, 19, DS.tr("つぎ") + " " + (page + 1) + "/" + np); T("さわると くわしく", 8, 196, 11, SUB);
  }

  // ---- しるべ ----
  function stage() {
    var f = flag, c = f(10), t = b(0xC5); if (f(0) >= 3 || f(12) >= 5) return "god"; if (f(0) >= 1) return "again"; if (f(8) === 14 || c >= 4) return "up23";
    if (c === 3 || f(6) >= 12 && t >= 16) { if (t < 16) return "up16"; if (f(8) >= 13 || has(0x17)) return "city4"; if (f(8) >= 8) return "city3"; if (f(8) >= 6) return "city2"; return "city1"; }
    if (f(6) >= 12) return "up16"; if (c === 2 || t >= 10) { if (t < 10) return "up10"; return f(6) === 0 ? "sky1" : f(6) === 1 ? "sky2" : f(6) < 4 ? "sky3" : f(6) < 7 ? "sky4" : "sky5"; }
    if (f(1) >= 4 || t >= 5) { if (t < 5) return "up5"; if (has(0x15) && has(0x16)) return "up10"; if (has(0x15)) return "blue"; if (has(0x14)) return "red"; return "air"; }
    if (team().length < 2 && !f(3) && !f(2) && !f(4)) return "party"; if (!f(3)) return "armor1"; if (f(3) === 1) return "armor2"; if (!has(0x12) && f(3) < 3) return "armor3"; if (!has(0x11) && f(4) < 2) return "sword"; if (!has(0x13) && f(2) < 4) return "shield"; return "genbu";
  }
  function drawWay(g) {
    var k = stage(), w = X.WAY[k], n = Math.min(3, opt.hint[k] || 1); head("つぎの みちしるべ", G.worlds[w[0]], "#288048"); card(6, 30, 308, 36, { c: "#fffbd8", c2: "#ffe898", line: "#a87018" }); DK.star(26, 48, 11, "#f8b020", DS.tick / 40); T(w[1], 46, 38, 18, INK, "left", 258);
    var y = 71, H = [30, 42, 60]; for (var i = 0; i < 3; i++) { card(6, y, 308, H[i], i < n ? { c: "#fffef6", c2: "#e8f8dc", line: "#4c9050" } : { c: "#e4ecf4", c2: "#c8d4e4", line: "#7888a8" }); T(i + 1, 21, y + H[i] / 2 - 9, 17, i < n ? "#288048" : "#90a0b8", "center"); if (i < n && !i) T(w[2], 36, y + 7, 13, INK, "left", 270, false); else if (i < n) DK.wrap(w[i + 2], 36, y + 5, 270, i === 2 ? 11.5 : 12.5, INK, i === 2 ? 13 : 15); else if (i === n) { T("もっと くわしく 見る", 174, y + H[i] / 2 - 7, 14, "#3858a0", "center"); DS.hit("hint", 6, y, 308, H[i]); } y += H[i] + 3; }
  }

  // ---- 進め方 ----
  function title() { sky(1); tower(); card(156, 60, 158, 104); T("魔界塔士", 235, 72, 15, SUB, "center", 140); T("Sa・Ga", 235, 92, 27, RED, "center", 146); T("ぼうけんを はじめると", 235, 130, 11, INK, "center", 146); T("ここに ちずが でるよ", 235, 145, 11, INK, "center", 146); }
  function draw() {
    var g = DS.g; if (!on()) { title(); return; } sky([1, 1, 2, 3, 4, 5][tab]); [drawMap, drawTower, drawParty, drawMeat, drawFoe, drawWay][tab](g);
    DK.tabs(TABS, tab, { bg: "#58306c" });
  }
  var last = -1;
  function update(v, first) {
    if (first) { last = -1; S.fight = false; old = -1; view = -1; } if (!on()) { S.fight = false; return; } var f = fighting(); if (f && !S.fight) { old = tab; tab = 4; mon = -1; who = -1; pick = 0; page = 0; } if (!f && S.fight && old >= 0) { if (tab === 4) tab = old; old = -1; mon = -1; page = 0; } S.fight = f; if (room() !== last && !f) { last = room(); view = -1; look = null; sel = null; page = 0; floor = 0; }
  }
  function tap(id) {
    if (!id) { sel = null; return; } var q = id.split(":"), v = +q[1];
    if (q[0] === "tab") { tab = v; view = -1; who = -1; mon = -1; fam = -1; pick = 0; page = 0; sel = null; floor = 0; } else if (q[0] === "wide") { opt.wide = opt.wide ? 0 : 1; keep(); } else if (q[0] === "here") { view = -1; sel = null; look = null; page = 0; }
    else if (q[0] === "go") { var from = view >= 0 ? view : room(), e = q[2] ? G.maps[from].ex[+q[2]] : G.maps[v].ex[0]; view = v === room() && from !== v ? -1 : v; tab = 0; sel = null; page = 0; look = e ? q[2] ? [e[3], e[4]] : [e[0], e[1]] : null; if (view === room() && look && mapOf(v) && boxAt(mapOf(v), look[0], look[1]) === boxAt(mapOf(v), me()[0], me()[1])) view = -1; }
    else if (q[0] === "box") sel = iname(v); else if (q[0] === "fl") floor = v; else if (q[0] === "who") who = v; else if (q[0] === "eater") { eat++; page = 0; } else if (q[0] === "page") page++; else if (q[0] === "pick") { pick = 1; fam = -1; mon = -1; } else if (q[0] === "fam") fam = v; else if (q[0] === "mon") { mon = v; if (tab !== 4 && !pick) { tab = 4; } }
    else if (q[0] === "back") { if (tab === 2) who = -1; else if (mon >= 0) mon = -1; else if (fam >= 0) fam = -1; else pick = 0; } else if (q[0] === "hint") { var k = stage(); opt.hint[k] = Math.min(3, (opt.hint[k] || 1) + 1); keep(); }
  }
  DS.dbg = function () { return { on: on(), room: room(), fight: S.fight, stage: stage(), foes: foes(), team: team(), me: me(), tab: tab, view: view }; }; DS.S1 = { grid: grid, meat: meat };
  DS.start({ assets: { font: "assets/font.png", art: "assets/art.png", cells: "assets/cells.png" }, font: { rows: G.font, daku: "none" }, init: function () {}, update: update, draw: draw, tap: tap });
})();
