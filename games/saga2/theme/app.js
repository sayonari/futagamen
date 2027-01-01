/* Sa・Ga2 秘宝伝説（ゲームボーイ）：本物の地図と宝箱，仲間と技の残り，敵の HP と弱点，肉を食べたら何に変わるか，秘宝，どうぐの くら */
(function () {
  "use strict";
  var G = SG, INK = "#2a2036", SUB = "#7a6a86", GOLD = "#ffdc78", RED = "#c02c28", TAB = ["ちず", "なかま", "にく", "ずかん", "ひほう", "くら"];
  // 材質 → 4 色（明るい順）
  var TONE = { g: "ecf6be a6d070 4f9a48 14361e", f: "dcecb8 78b868 2f7a48 0c2c22", w: "d8f0ff 84bcf0 3a74c8 10264e", s: "fdeec2 e2bf80 a8743c 3a2214", b: "f8dcae cf9a5c 8a552c 2c170c", r: "ffd8c8 e8886c a83c34 34100f", y: "fff2b0 f0c850 b07a20 3a2408", k: "eef0f4 b8bfcc 6c7690 1c2030", l: "ffe0a0 ff9c48 d03c20 3c0a0a", n: "ffffff 9aa8e0 3a4478 080a1c", c: "ffffff d0e0fa 8aa8d8 2c3c64", p: "ffe4dc f4b0a8 c0586a 3e1424" };
  function un(t) { if (typeof t !== "string") return t; var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  var CLS = un(G.cls), FAM = un(G.fam), LV = un(G.lv), USE = un(G.use), RATE = un(G.rate), SETS = G.sets.map(un), PROP = G.prop.map(un), RING = G.ring.map(function (r) { return r ? un(r) : null; }), CMD = G.maps.map(function (m) { return un(m.m); });
  var IDX = {}; G.maps.forEach(function (m, i) { IDX[m.p] = i; });
  var S = { tab: 0, view: -1, wide: false, mark: true, sel: null, mon: null, fam: -1, eater: 0, page: 0, note: "", noteT: 0, ok: false, fight: false, hide: false, live: null, who: -1, want: 0, seenT: 0 };
  var opt = DS.load("opt", {}); S.wide = !!opt.wide; S.mark = opt.mark !== false; var BOX = DS.load("kura", []);
  function save() { DS.save("opt", { wide: S.wide, mark: S.mark }); }
  function note(s) { S.note = s; S.noteT = DS.tick; }
  function has(a) { return a && a.length; }

  // ---- 地図：命令の列を 64×64 に広げる（ゲームの $2253 と同じ働き．場所 212 か所で本物と一致） ----
  function grid(i, fl) {
    var c = CMD[i], g = new Uint8Array(4096), p = 0, cx = 0, cy = 0, lx = 0, ly = 0, n = 0, x, y, e, d, k, x0, x1, y0, y1;
    function put(X, Y, v) { X &= 255; Y &= 255; if (X < 64 && Y < 64) g[Y * 64 + X] = v; }
    while (p < c.length && n++ < 4000) {
      var a = c[p], b = c[p + 1], op = a >> 4; p += 2; x = b & 63; y = (a & 15) << 2 | b >> 6;
      if (op === 0) break;
      if (op === 1) { g[(a & 15) << 8 | b] = c[p++] & 63; continue; }
      if (op === 2) { cx = x; cy = y; continue; }
      if (op === 7) { for (k = 0; k < 4096; k++) g[k] = (k ^ k >> 6) & 1 ? y : x; continue; }
      if (op === 8) {
        var v = g[cy * 64 + cx]; [1, -1].forEach(function (dy) { for (var Y = dy > 0 ? cy : cy - 1; Y >= 0 && Y < 64 && g[Y * 64 + cx] === v; Y += dy) [1, -1].forEach(function (dx) { for (var X = dx > 0 ? cx : cx - 1; X >= 0 && X < 64 && g[Y * 64 + X] === v; X += dx) g[Y * 64 + X] = x; }); }); continue;
      }
      if (op === 10) { var f = fl ? (a & 1 ? fl[(a & 15) >> 1] & 15 : fl[(a & 15) >> 1] >> 4) : 0; if (b >> 4 <= f && f <= (b & 15)) continue; break; }
      e = d = c[p++]; if (e & 0xC0) { e &= 63; d = c[p++]; }
      if (op === 3 || op === 4) {
        x0 = Math.min(cx, x); x1 = Math.max(cx, x); y0 = Math.min(cy, y); y1 = Math.max(cy, y); var X, Y;
        if (op === 4) { for (Y = y0; Y <= y1; Y++) for (X = x0; X <= x1; X++) put(X, Y, (X - x0 + Y - y0) & 1 ? d : e); }
        else { var q = [e, d]; k = 0; for (X = x0; X < x1; X++) { put(X, y0, q[k]); k ^= 1; } for (Y = y0; Y < y1; Y++) { put(x1, Y, q[k]); k ^= 1; } for (X = x1; X > x0; X--) { put(X, y1, q[k]); k ^= 1; } for (Y = y1; Y > y0; Y--) { put(x0, Y, q[k]); k ^= 1; } put(x0, y0, q[k]); }
      } else if (op === 5) {
        var dx = x - cx, dy = y - cy, r = Math.abs(dx) + Math.abs(dy);
        if (r && r < 8) for (k = 0; k + 1 < RING[r].length; k += 2) { var C = RING[r][k], B = RING[r][k + 1]; put(cx + C, cy + B, e); put(cx + B, cy - C, e); put(cx - C, cy - B, e); put(cx - B, cy + C, e); }
        else if (r) { var U = dx << 8, W = dy << 8; for (k = 0; k <= r * 8; k++) { U += Math.trunc(W / r); W -= Math.trunc(U / r); put(cx + (U >> 8), cy + (W >> 8), e); } }
      } else if (op === 6 || op === 9) {
        if (op === 6) { lx = cx; ly = cy; } x0 = lx; y0 = ly; lx = x; ly = y; var ax = Math.abs(x - x0), ay = Math.abs(y - y0), sx = x >= x0 ? 1 : -1, sy = y >= y0 ? 1 : -1, L = Math.max(ax, ay), M = Math.min(ax, ay), er = L >> 1 || 1, z = [e, d]; k = 0;
        for (;;) { put(x0, y0, z[k]); k ^= 1; if (x0 === x && y0 === y) break; er += M; if (er > L) { x0 += sx; y0 += sy; er -= L; } else if (ax >= ay) x0 += sx; else y0 += sy; }
      }
    }
    return g;
  }
  // 仕掛けのマス：左上から順に番号が付く．返り値 [{x, y, to}]，g は元の絵の番号に直す
  function marks(i, g) { var o = [], n = G.maps[i].k, ev = G.maps[i].ev; for (var k = 0; k < 4096; k++) { var v = g[k] & 31; if (n && v >= 3 && v < 3 + n) { o.push({ x: k & 63, y: k >> 6, to: ev[o.length] || null }); } } return o; }
  var atlas = {};
  function tone(s, v, w) { var m = G.setmat[s] || G.mat[v]; if (v === 0xFC) m = G.setmat[s] || (s in G.out ? (w === 1 ? "s" : G.out[s]) : "k"); if (s === 36 || s === 42) m = m === "s" ? "r" : m === "w" || m === "f" ? "k" : m; if (s === 2 && w === 1 && m === "g") m = "s"; return m; }
  function cells(s, w) {
    var key = s + "." + (w === 1), c = atlas[key], im = DS.img.cells; if (c) return c; c = DK.mk(512, 16); var g = c.getContext("2d"), t = DK.mk(256, 256), h = t.getContext("2d"); h.drawImage(im, 0, 0); var src = h.getImageData(0, 0, 256, 256).data, d = g.createImageData(512, 16);
    for (var i = 0; i < 32; i++) { var v = SETS[s][i], T = TONE[tone(s, v, w)].split(" "); for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var q = Math.round(src[(((v >> 4) * 16 + y) * 256 + (v & 15) * 16 + x) * 4] / 80), n = parseInt(T[[2, 0, 1, 3][q]], 16), o = (y * 512 + i * 16 + x) * 4; d.data[o] = n >> 16; d.data[o + 1] = n >> 8 & 255; d.data[o + 2] = n & 255; d.data[o + 3] = 255; } }
    g.putImageData(d, 0, 0); return (atlas[key] = c);
  }
  var maps = {}, mapN = 0;
  function mapOf(i) {
    var fl = has(DS.V.flag) ? DS.V.flag : null, live = S.live && S.live.i === i ? S.live : null, key = i + ":" + (live ? live.n : fl ? Array.prototype.join.call(fl) : ""), m = maps[i]; if (m && m.key === key) return m;
    var g = live ? live.g : grid(i, fl), M = G.maps[i], c = DK.mk(1024, 1024), h = c.getContext("2d"), a = cells(M.s, M.w), x0 = 64, y0 = 64, x1 = -1, y1 = -1, bg = [g[4095], g[4094], g[0], g[1]];
    for (var k = 0; k < 4096; k++) { var x = k & 63, y = k >> 6, v = g[k]; h.drawImage(a, (v & 31) * 16, 0, 16, 16, x * 16, y * 16, 16, 16); if (bg.indexOf(v) < 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 63; } x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(63, x1 + 1); y1 = Math.min(63, y1 + 1);
    if (++mapN > 24) { maps = {}; mapN = 1; } return (maps[i] = { key: key, c: c, g: g, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1], ev: marks(i, g) });
  }
  // ---- いまの様子 ----
  function b(a, i) { return a && a.length > i ? a[i] : 0; }
  function cur() { var i = IDX[DS.V.map]; return i === undefined ? -1 : i; }
  function me() { var p = DS.V.pos; if (!has(p)) return null; return [((p[0] << 24 >> 24) + (p[2] >> 4)), ((p[1] << 24 >> 24) + (p[3] >> 4))]; }
  function opened(n) { return b(DS.V.box, n >> 3) >> (n & 7) & 1; }
  function chests(i) { return G.maps[i].ch; }
  function chr(n) {      // n 番目の仲間（4＝いっしょに来た人）
    var a = DS.V.ch, k = n < 4 ? DS.V.order >> n * 2 & 3 : 4; if (!has(a)) return null; a = a.slice(k * 32, k * 32 + 32); if (a[0] === 255 || a[0] < 0x40 || !(a[9] | a[10] << 8)) return null;
    var it = []; for (var i = 0; i < 8; i++) if (a[15 + i * 2] !== 255) it.push([a[15 + i * 2], a[16 + i * 2]]);
    return { nm: name(a.slice(0, 4)), id: a[4], kind: a[5], st: a[6], hp: a[7] | a[8] << 8, mx: a[9] | a[10] << 8, s: a.slice(11, 15), it: it, k: k };
  }
  var KANA = {}; (function () { "0123456789あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんっゃゅょアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフ‥ホマミムメモヤユヨラリルレロワ「ンァィッャュョ".split("").forEach(function (c, i) { KANA[0x80 + i] = c; }); "゛゜ー！？ェォ".split("").forEach(function (c, i) { KANA[0xF0 + i] = c; }); "がぎぐげござじずぜぞだぢづでどばびぶべぼガギグゲゴザジズゼゾダヂヅデドバビブベボ".split("").forEach(function (c, i) { KANA[0x4E + i] = c; }); "ぱぴぷぺぽパピプペポ".split("").forEach(function (c, i) { KANA[0x76 + i] = c; }); })();
  function name(a) { return a.map(function (v) { return KANA[v] || ""; }).join(""); }
  function foes() {
    var o = []; ["f0", "f1", "f2"].forEach(function (k) { var a = DS.V[k]; if (!has(a) || !a[0] || a[0] > 9 || a[10] >= 255) return; var hp = []; for (var i = 0; i < a[0]; i++) hp.push(a[0x41 + i * 8] | a[0x42 + i * 8] << 8); o.push({ id: a[10], n: a[1], hp: hp, mx: a[12] | a[13] << 8 }); }); return o;
  }
  function eaters() { var o = []; for (var i = 0; i < 4; i++) { var c = chr(i); if (c && c.kind === 2 && (CLS[c.id] >> 4) < 12) o.push(c); } return o; }
  // 魔物 a が m の肉を食べた時（$0C:4E83 と同じ計算．300 通りで本物と一致）
  function eat(a, m) {
    var k = CLS[a], q = CLS[m], mc = q >> 4; if (mc > 5) mc++; var c = (k >> 4) + mc; if (c < 6) c += 12; if (c > 17) c -= 12; c -= 6; var u = Math.min(2, Math.max(0, (k & 15) + (q & 15) - 1)); return FAM[(c * 3 + u) * 16 + Math.max(LV[a] & 15, LV[m] & 15)];
  }
  function zoneMons(z) {      // その場所に出る魔物 → [[番号, 出やすさ %], …]
    var o = {}, p = 256; if (z < 0) return []; G.zone[z].forEach(function (g, i) { var w = p - RATE[i]; p = RATE[i]; g.forEach(function (e) { if (e[2]) o[e[0]] = (o[e[0]] || 0) + w; }); });
    return Object.keys(o).map(function (k) { return [+k, Math.max(1, Math.round(o[k] / 2.56))]; }).sort(function (a, c) { return c[1] - a[1] || a[0] - c[0]; });
  }
  var meatOK = function (i) { return i < 180; };
  var where = null; function places(id) { if (!where) { where = {}; G.maps.forEach(function (m, i) { zoneMons(m.z).forEach(function (e) { (where[e[0]] = where[e[0]] || []).push(i); }); }); } return where[id] || []; }
  function pname(i) { return G.maps[i].n; }
  function wname(i) { return G.worlds[G.maps[i].w] || ""; }
  // 食べ手 a が t になれる肉
  function ways(a, t) { var o = []; for (var m = 0; m < 180; m++) if (eat(a, m) === t && a !== t) o.push(m); return o; }

  // ---- 部品 ----
  function ivory(x, y, w, h) { DK.card(x, y, w, h, { c: "#fffaf0", c2: "#efe4d2", line: "#3a2c50", r: 5, lw: 1.4, more: null }); }
  function dark(x, y, w, h, l) { DK.card(x, y, w, h, { c: "#3a3266", c2: "#241d44", line: l || "#c8a040", r: 5 }); }
  function spr(id, x, y, s, still) { var k = ("0" + (G.mon[id] ? G.mon[id][4] : 0).toString(16)).slice(-2); if (!DK.art("s" + k + (still ? 0 : DS.tick >> 3 & 1), x, y, s || 1)) DK.art("s000", x, y, s || 1); }
  function pic(id, cx, by, w, h, o) { if (!G.mon[id]) return; if (id >= 0xF0 && id < 0xF8) { var q = Math.min(w, h) / 16; return spr(id, cx - 8 * q, by - 16 * q, q); } var n = "m" + ("0" + G.mon[id][3].toString(16)).slice(-2), z = DK.size(n), s = Math.min(1, w / z[0], h / z[1]); if (o && o.big) s = Math.min(w / z[0], h / z[1], 2); DK.artb(n, cx, by, s, o); }
  function gauge(x, y, w, h, v, m, c) { var g = DS.g, r = m ? Math.max(0, Math.min(1, v / m)) : 0; DK.rr(g, x, y, w, h, h / 2); g.fillStyle = "#2a2036"; g.fill(); if (r > 0) { DK.rr(g, x + 0.7, y + 0.7, Math.max(h - 1.4, (w - 1.4) * r), h - 1.4, h / 2 - 0.7); g.fillStyle = c || (r > 0.5 ? "#48b050" : r > 0.25 ? "#e8a020" : "#e03830"); g.fill(); } }
  function T(s, x, y, z, c, a, max, bold) { DK.fitx(String(s), x, y, z, c || INK, a || "left", max || 300, bold); }
  function head(s, r) { dark(4, 3, 312, 19); T(s, 12, 6.5, 11, GOLD, "left", r ? 200 : 290, true); if (r) T(r, 308, 7, 10, "#fff", "right", 100); }
  function back(x, y) { DK.btn("back", x, y, 46, 17, "もどる", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 10 }); }
  var BIT = { 0xE6: "じしん", 0xE7: "へんか", 0xE8: "ほのお", 0xE9: "どく", 0xEA: "ダメージ", 0xEB: "ぶき", 0xEC: "マヒ・どく", 0xED: "マヒ", 0xEE: "れいき", 0xEF: "せきか", 0xF0: "ほのお", 0xF1: "れいき", 0xF2: "でんき", 0xF5: "すべて" };
  function traits(id) { var w = [], n = [], s = []; G.mon[id][2].forEach(function (k) { if (k >= 0xF0 && k <= 0xF2) w.push(BIT[k]); else if (BIT[k]) n.push(BIT[k]); else if (k < 255) s.push(G.item[k]); }); return { w: w, n: n, s: s }; }
  function chip(s, x, y, bg, c) { var w = DK.fitw(s, 8) + 8; DK.rr(DS.g, x, y, w, 11, 5); DS.g.fillStyle = bg; DS.g.fill(); T(s, x + w / 2, y + 1.2, 8, c || "#fff", "center", w - 4, true); return w + 2; }
  function chips(id, x, y, max) { var t = traits(id), x0 = x; t.w.forEach(function (s) { var w = DK.fitw("よわい " + 0, 8) + DK.fitw(s, 8); if (x + w < x0 + max) x += chip2("よわい", s, x, y, "#d83c30"); }); t.n.forEach(function (s) { if (x + DK.fitw(s, 8) + 40 < x0 + max) x += chip2("つよい", s, x, y, "#4a5a90"); }); return x - x0; }
  function chip2(a, s, x, y, bg) { return chip(DS.tr(a) + " " + DS.tr(s), x, y, bg); }

  // ---- ちず ----
  function drawMap(g) {
    var c = cur(), i = S.view >= 0 ? S.view : c, M = G.maps[i], m = mapOf(i), here = i === c, P = here && me(), VX = 5, VY = 24, VW = 310, VH = 156;
    var ch = chests(i), left = ch.filter(function (q) { return !opened(q[0]); }).length;
    head(DS.tr(wname(i)) + "　" + DS.tr(pname(i)), ch.length ? (left ? "たからばこ のこり " + left : "たからばこは ぜんぶ あけた") : "");
    DK.well(VX - 1, VY - 1, VW + 2, VH + 2, "#0a0818", 4); g.save(); DK.rr(g, VX, VY, VW, VH, 3); g.clip();
    var s, ox, oy, B = m.box, wide = S.wide || !here;
    if (wide) { s = Math.min(1.5, VW / (B[2] * 16), VH / (B[3] * 16)); ox = VX + (VW - B[2] * 16 * s) / 2 - B[0] * 16 * s; oy = VY + (VH - B[3] * 16 * s) / 2 - B[1] * 16 * s; }
    else { s = 1; ox = Math.round(VX + VW / 2 - P[0] * 16 - 8); oy = Math.round(VY + VH / 2 - P[1] * 16 - 8); }
    g.imageSmoothingEnabled = s < 1; g.imageSmoothingQuality = "high"; g.drawImage(m.c, ox, oy, 1024 * s, 1024 * s); g.imageSmoothingEnabled = false;
    var X = function (x) { return ox + (x * 16 + 8) * s; }, Y = function (y) { return oy + (y * 16 + 8) * s; }, vis = function (x, y) { return x > VX - 4 && x < VX + VW + 4 && y > VY - 4 && y < VY + VH + 4; };
    if (S.mark) {
      m.ev.forEach(function (e, k) {
        if (!e.to || e.to[0] < 0 || !G.maps[e.to[0]] || e.to[0] === 0) return; var x = X(e.x), y = Y(e.y); if (!vis(x, y)) return;
        if (P && s >= 0.6 && Math.abs(P[0] - e.x) < 3 && P[1] - e.y > -2 && P[1] - e.y < 3 && !(P[1] - e.y === 2)) { DS.hit("go:" + e.to[0], x - 9, y - 9, 18, 18); return; }
        if (s >= 0.6) { var t = DS.tr(pname(e.to[0])), w = Math.min(70, DS.sysW(t, 8) + 6); if (m.ev.some(function (o, j) { return j < k && o.to && o.to[0] === e.to[0] && Math.abs(o.x - e.x) < 4 && Math.abs(o.y - e.y) < 3; })) return; DK.rr(g, x - w / 2, y - 18 * Math.max(s, 0.7), w, 10, 3); g.fillStyle = "rgba(24,16,52,.82)"; g.fill(); T(t, x, y - 18 * Math.max(s, 0.7) + 0.8, 8, "#cfe6ff", "center", w - 4); }
        else { g.fillStyle = "#103060"; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.fillStyle = "#8ad0ff"; g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); }
        DS.hit("go:" + e.to[0], x - 9, y - 9, 18, 18);
      });
      ch.forEach(function (q, k) { if (opened(q[0])) return; var x = X(q[1]), y = Y(q[2]); if (!vis(x, y)) return; box(g, x, y, Math.max(0.5, Math.min(1, s * 1.15)), q[4] === 1); DS.hit("box:" + k, x - 9, y - 9, 18, 18); });
    }
    if (P) { var x = X(P[0]), y = Y(P[1]), c0 = chr(0); if (s >= 0.6) spr(c0 ? c0.id : 0xF0, x - 8 * s, y - 8 * s, s); var r = 5 + 3 * DK.pulse(14); g.lineWidth = 2.4; g.strokeStyle = "#fff"; g.beginPath(); g.arc(x, y, s >= 0.6 ? 11 + r / 4 : r, 0, 7); g.stroke(); g.lineWidth = 1.3; g.strokeStyle = "#e02848"; g.beginPath(); g.arc(x, y, s >= 0.6 ? 11 + r / 4 : r, 0, 7); g.stroke(); if (s < 0.6) { g.fillStyle = "#e02848"; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); } }
    g.restore();
    if (S.sel && S.sel.i === i) { var q = S.sel.q; dark(40, 28, 240, 20); box(g, 54, 38, 1, q[4] === 1); T(q[4] === 1 ? DS.tr("ひほう") + "：" + DS.tr(G.magi[q[3]]) : q[3] === 255 ? "からっぽ" : itemName(q[3]), 68, 32, 11, "#fff", "left", 200, true); }
    if (here) DK.btn("wide", 262, 27, 50, 17, S.wide ? "ちかく" : "ぜんたい", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 10 }); else DK.btn("here", 252, 27, 60, 17, "いまの場所", false, { c: "#c04838", c2: "#8a2c24", ink: "#fff", z: 10 });
    DK.btn("mark", 262, 47, 50, 17, S.mark ? "しるし けす" : "しるし だす", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 9 });
    // 出る魔物
    ivory(4, 184, 312, 27); var z = zoneMons(M.z); if (!z.length) { T("ここには まものが でてこない", 160, 191, 11, SUB, "center"); return; }
    T("でる", 10, 187, 9, SUB); T("まもの", 10, 198, 9, SUB); var n = Math.min(10, z.length), w = 270 / Math.max(6, n); for (var k = 0; k < n; k++) { var xx = 42 + k * w; spr(z[k][0], xx, 186.5, 1, true); T(z[k][1] + "%", xx + 8, 201.5, 7.5, INK, "center"); DS.hit("mon:" + z[k][0], xx - 4, 184, w, 27); }
  }
  function box(g, x, y, s, magi) {
    g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#1c1024"; DK.rr(g, -7.5, -6.5, 15, 13, 2.4); g.fill(); g.fillStyle = magi ? "#5a48c8" : "#c8782c"; DK.rr(g, -6.5, -5.5, 13, 11, 1.8); g.fill(); g.fillStyle = magi ? "#9a8cff" : "#f0a850"; g.fillRect(-6, -5, 12, 3.4); g.fillStyle = "#ffe680"; g.fillRect(-6.5, -1.4, 13, 1.4); g.fillRect(-1.6, -2.6, 3.2, 4.4); g.fillStyle = "#5a3408"; g.fillRect(-0.6, -1, 1.2, 1.6); if (magi) DK.glint(4, -5, 4 * DK.pulse(16) + 1, "#fff"); g.restore();
  }
  function itemName(v) { return G.item[v] || "？"; }

  // ---- なかま ----
  var STN = ["ねむり", "マヒ", "どく", "こんらん", "いし", "のろい", "もうもく", "きぜつ"], KN = ["にんげん", "エスパー", "モンスター", "メカ"];
  function drawParty(g) {
    if (S.who >= 0 && chr(S.who)) return drawWho(g, S.who); var n = 0;
    head("なかまの ようす", gold() + " ケロ"); var H = 92, y0 = 26;
    for (var i = 0; i < 4; i++) { var c = chr(i), x = 4 + (i & 1) * 157, y = y0 + (i >> 1) * 95; ivory(x, y, 154, H); if (!c) continue; n++; card(g, c, x, y); DS.hit("who:" + i, x, y, 154, H); }
    if (!n) T("まだ なかまが いない", 160, 110, 12, SUB, "center");
  }
  function low(q) { var m = USE[q[0]]; return q[1] < 200 && m && m < 200 && q[1] <= Math.max(1, m * 0.2); }
  function card(g, c, x, y) {
    spr(c.id, x + 5, y + 4, 1.4, c.hp <= 0); DS.text(c.nm, x + 32, y + 6, INK); T(kindName(c), x + 68, y + 6, 8, SUB, "left", 82); gauge(x + 32, y + 17, 74, 6, c.hp, c.mx); T(c.hp + "/" + c.mx, x + 150, y + 15, 9, c.hp < c.mx / 4 ? RED : INK, "right", 44, true);
    var st = status(c); if (st) chip(st, x + 4, y + 26, "#8a3aa0");
    c.it.slice(0, 8).forEach(function (q, k) { var xx = x + 6 + (k & 1) * 74, yy = y + 33 + (k >> 1) * 14, L = low(q); if (st && k < 2) yy += 4; T(G.item[q[0]], xx, yy, 9, L ? RED : INK, "left", 52); if (q[1] < 200) T(q[1], xx + 69, yy, 9, L ? RED : SUB, "right", 18, L); });
  }
  function status(c) { var o = []; STN.forEach(function (s, k) { if (c.st >> k & 1) o.push(DS.tr(s)); }); return c.hp <= 0 ? "きぜつ" : o.slice(0, 2).join("・"); }
  function kindName(c) { return c.kind === 2 ? G.mon[c.id][0] : KN[c.kind] || ""; }
  function gold() { var a = DS.V.gold; return has(a) ? a[0] | a[1] << 8 | a[2] << 16 : 0; }
  function drawWho(g, n) {
    var c = chr(n); head(c.nm + "　" + DS.tr(kindName(c))); back(266, 4); ivory(4, 26, 120, 185); ivory(128, 26, 188, 185); if (c.kind === 2) pic(c.id, 64, 92, 100, 60); else spr(c.id, 40, 34, 3); gauge(14, 98, 100, 8, c.hp, c.mx); T(c.hp + " / " + c.mx, 64, 108, 11, INK, "center", 100, true);
    ["ちから", "すばやさ", "まりょく", "ぼうぎょ"].forEach(function (s, k) { T(s, 12, 126 + k * 15, 10, SUB, "left", 38); T(c.s[k], 72, 125 + k * 15, 11, INK, "right", 40, true); gauge(77, 128 + k * 15, 40, 5, c.s[k], 100, "#5a78d0"); }); var st = status(c); if (st) chip(st, 14, 190, "#8a3aa0");
    T("もちもの・わざ", 138, 31, 9, SUB); c.it.forEach(function (q, k) { var y = 45 + k * 20, m = USE[q[0]], L = low(q); T(G.item[q[0]], 138, y, 11, L ? RED : INK, "left", 100, L); if (q[1] < 200) { gauge(240, y + 4, 44, 5, q[1], m < 200 ? m : q[1]); T(q[1], 309, y, 11, L ? RED : INK, "right", 24, true); } else T("へらない", 309, y + 1, 9, SUB, "right", 60); });
  }

  // ---- にく ----
  function eater() { var e = eaters(); if (!e.length) return null; S.eater = Math.min(S.eater, e.length - 1); return e[S.eater]; }
  function near(i) { if (zoneMons(G.maps[i].z).some(function (q) { return meatOK(q[0]); })) return i; var w = G.maps[i].w; for (var k = 0; k < G.maps.length; k++) if (G.maps[k].w === w && G.maps[k].z >= 0) return k; return i; }
  function drawMeat(g) {
    var e = eaters(), c = eater(), id = c ? c.id : 0xF6, i = near(S.view >= 0 ? S.view : cur()), z = zoneMons(G.maps[i].z).filter(function (q) { return meatOK(q[0]); });
    head(c ? DS.tr("{}が にくを たべたら").replace("{}", c.nm) : "ミニドラゴンが たべたら（ためし）"); if (e.length > 1) DK.btn("eater", 252, 4, 60, 17, "つぎの人", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 10 });
    dark(4, 25, 74, 186); pic(id, 41, 82, 66, 52); T(G.mon[id][0], 41, 86, 10, "#fff", "center", 68, true); var hp = c ? c.mx : G.mon[id][1][0]; T("HP " + hp, 41, 100, 11, GOLD, "center", 66, true); T("にくは たたかいの あと", 41, 118, 8, "#cfc6ee", "center", 68); T("たまに おちている", 41, 129, 8, "#cfc6ee", "center", 68);
    DK.btn("want", 9, 150, 64, 26, "なりたい", false, { z: 11 }); T("まものから さがす", 41, 180, 8, "#cfc6ee", "center", 68);
    ivory(82, 25, 234, 186); if (!z.length) { T(DS.tr(pname(i)), 199, 90, 11, SUB, "center"); T("ここには にくを おとす まものが いない", 199, 108, 10, SUB, "center", 220); return; }
    T(DS.tr(wname(i)) + " " + DS.tr(pname(i)) + DS.tr("に でる まものの にく"), 90, 29, 9, SUB, "left", 174); var P = 7, pg = Math.ceil(z.length / P); S.page = S.page % pg; z.slice(S.page * P, S.page * P + P).forEach(function (q, k) { row(g, id, hp, q[0], 86, 41 + k * 24, 226); }); if (pg > 1) DK.btn("page", 268, 27, 44, 13, (S.page + 1) + "/" + pg + " ▶", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 9 });
  }
  function row(g, a, hp, m, x, y, w) {
    var t = eat(a, m), same = t === a; g.fillStyle = "rgba(120,96,160,.12)"; DK.rr(g, x, y, w, 22, 3); g.fill(); spr(m, x + 3, y + 3, 1, true); T(G.mon[m][0], x + 22, y + 6.5, 9, INK, "left", 66); T("→", x + 92, y + 5, 11, SUB);
    if (same) { T("なにも おきない", x + 110, y + 6.5, 9, SUB, "left", 100); return; } pic(t, x + 118, y + 21, 24, 20); T(G.mon[t][0], x + 134, y + 2, 9.5, INK, "left", 88, true); var d = G.mon[t][1][0] - hp; T("HP " + G.mon[t][1][0], x + 134, y + 12.5, 8, SUB); T((d >= 0 ? "▲" : "▼") + Math.abs(d), x + 176, y + 12.5, 8, d >= 0 ? "#208038" : RED); DS.hit("mon:" + t, x, y, w, 22);
  }
  // ---- ずかん ----
  function drawBook(g) {
    if (S.mon !== null) return drawMon(g, S.mon);
    if (S.fam >= 0) {
      head(DS.tr(G.mon[S.fam * 5][0]) + DS.tr("の なかま")); back(266, 4); for (var k = 0; k < 5; k++) { var id = S.fam * 5 + k, y = 26 + k * 37; ivory(4, y, 312, 34); pic(id, 30, y + 32, 44, 30); T(G.mon[id][0], 58, y + 5, 12, INK, "left", 120, true); T("HP " + G.mon[id][1][0], 58, y + 20, 10, SUB); chips(id, 150, y + 5, 160); T(traits(id).s.map(DS.tr).join("・"), 110, y + 20, 8, SUB, "left", 200); DS.hit("mon:" + id, 4, y, 312, 34); } return;
    }
    head(S.want ? "なりたい まものを えらぶ" : "まもの ずかん"); if (S.want) back(266, 4); for (var i = 0; i < 36; i++) { var x = 4 + i % 9 * 34.8, yy = 26 + (i / 9 | 0) * 46.5; ivory(x, yy, 33, 44); pic(i * 5, x + 16.5, yy + 32, 30, 28); T(G.mon[i * 5][0], x + 16.5, yy + 34, 7, INK, "center", 31); DS.hit("fam:" + i, x, yy, 34, 46); }
  }
  function drawMon(g, id) {
    var M = G.mon[id], t = traits(id), e = eater(), a = e ? e.id : 0xF6; head(M[0]); back(266, 4); ivory(4, 26, 100, 185); pic(id, 54, 92, 92, 62); T("HP " + M[1][0], 54, 95, 13, INK, "center", 90, true);
    ["ちから", "すばやさ", "まりょく", "ぼうぎょ"].forEach(function (s, k) { T(s, 12, 114 + k * 13, 9, SUB); T(M[1][k + 1], 98, 113 + k * 13, 10, INK, "right", 40, true); }); if (id % 5 < 4 && id < 180) DK.btn("mon:" + (id + 1), 56, 192, 44, 16, "▶", false, { z: 9 }); if (id % 5 > 0 && id < 180) DK.btn("mon:" + (id - 1), 8, 192, 44, 16, "◀", false, { z: 9 }); T(id < 180 ? DS.tr("つよさ") + " " + (id % 5 + 1) + "/5" : "", 54, 172, 9, SUB, "center");
    ivory(108, 26, 208, 62); var y = 30, x = 114; if (t.w.length || t.n.length) { chips(id, x, y, 198); y += 14; } DS.sysWrap(t.s.map(DS.tr).join("・"), x, y, 196, 9, INK, 11.5);
    ivory(108, 91, 208, 46); T("でる ところ", 114, 94, 9, SUB); var P = places(id), seen = {}, L = []; P.forEach(function (i) { var q = pname(i).replace(/ \d+$/, ""), s = (/^(えど|いせき|ダンジョン)/.test(q) && q !== "いせき" ? "" : DS.tr(wname(i)) + " ") + DS.tr(q); if (!seen[s]) { seen[s] = 1; L.push([s, i]); } }); if (!L.length) T("ふつうの たたかいには でない", 114, 110, 10, SUB); L.slice(0, 4).forEach(function (q, k) { T(q[0], 114 + (k & 1) * 100, 107 + (k >> 1) * 13, 9, INK, "left", 96); DS.hit("go:" + q[1], 114 + (k & 1) * 100, 104 + (k >> 1) * 13, 98, 13); }); if (L.length > 4) T("ほか " + (L.length - 4), 312, 94, 8, SUB, "right");
    ivory(108, 140, 208, 71); if (id >= 180) { T("にくは てに はいらない", 212, 168, 10, SUB, "center"); return; } T(DS.tr("{}が これに なるには").replace("{}", e ? e.nm : DS.tr("ミニドラゴン")), 114, 143, 9, SUB, "left", 196); var W = a === id ? null : ways(a, id);
    if (!W) { T("いまが その すがた", 114, 160, 11, INK); return; } if (!W.length) { T("いまの すがたからは なれない", 114, 158, 10, INK); T("ほかの まものを とおると なれることも", 114, 173, 9, SUB, "left", 196); return; }
    W.slice(0, 6).forEach(function (m, k) { var xx = 113 + (k & 1) * 100, yy = 155 + (k >> 1) * 18; spr(m, xx, yy, 1, true); T(DS.tr(G.mon[m][0]) + DS.tr("の にく"), xx + 18, yy + 4, 8.5, INK, "left", 78); DS.hit("mon:" + m, xx, yy, 98, 18); }); if (W.length > 6) T("ほか " + (W.length - 6), 312, 143, 8, SUB, "right");
  }
  // ---- ひほう ----
  var MC = ["#e05040", "#48b0e0", "#a060d8", "#58a858", "#ff8030", "#70c8f0", "#f0d040", "#9058a0", "#d0d8e8", "#c0a060", "#40c0b0", "#ff90b0", "#f0f0ff", "#90a8ff"];
  function drawMagi(g) {
    var a = DS.V.magi; head("ひほう", b(a, 0) + " こ"); ivory(4, 26, 164, 185); G.magi.forEach(function (s, k) { var x = 9 + (k & 1) * 80, y = 31 + (k >> 1) * 25.5, n = b(a, 1 + k * 2), u = b(a, 2 + k * 2); gem(g, x + 9, y + 10, 8.5, n ? MC[k] : "#cfc6c0", !!n); T(s, x + 21, y + 2, 9, n ? INK : "#b0a4a8", "left", 54, !!n); T(n ? "×" + n : "‥‥", x + 21, y + 12, 9, n ? RED : "#b0a4a8", "left", 30, true); if (n && u < 200) T(DS.tr("あと") + u, x + 74, y + 12.5, 8, SUB, "right", 34); });
    ivory(172, 26, 144, 185); T("たからばこ（あけた かず）", 178, 29, 9, SUB, "left", 132); tally().map(function (q, k) { q.k = k; return q; }).filter(function (q) { return q.t; }).forEach(function (q, j) { var k = q.k, y = 43 + j * 16.4, d = q.n === q.t; T(G.worlds[k], 178, y, 9, d ? "#a89ca4" : INK, "left", 80); T(q.n + "/" + q.t, 310, y, 9, d ? "#a89ca4" : INK, "right", 34, true); gauge(260, y + 3, 19, 4.5, q.n, q.t, d ? "#c8a040" : "#5a78d0"); if (!d) DS.hit("world:" + k, 172, y - 2, 144, 14); });
  }
  function gem(g, x, y, r, c, on) { g.save(); g.translate(x, y); g.beginPath(); for (var i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.0472 + 0.5236) * r, Math.sin(i * 1.0472 + 0.5236) * r); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1; g.strokeStyle = on ? "#3a2c50" : "#b0a4a8"; g.stroke(); g.fillStyle = "rgba(255,255,255,.45)"; g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(-r * 0.6, -r * 0.3); g.lineTo(0, r * 0.1); g.closePath(); g.fill(); g.restore(); }
  var TL = null; function tally() { if (!TL) { TL = G.worlds.map(function () { return {}; }); G.maps.forEach(function (m, i) { if (m.w >= 0) m.ch.forEach(function (q) { if (!(q[0] in TL[m.w])) TL[m.w][q[0]] = i; }); }); } return TL.map(function (o) { var k = Object.keys(o); return { t: k.length, n: k.filter(function (c) { return opened(+c); }).length }; }); }
  function firstBox(w) { tally(); for (var c in TL[w]) if (!opened(+c)) return TL[w][c]; return -1; }
  // ---- くら：もちもの（共有の 16 こ）を あずける ----
  var NG = { 0x77: 1, 0x78: 1, 0x79: 1 };
  function inv() { var a = DS.V.inv, o = []; for (var i = 0; i < 16; i++) o.push(has(a) && a[i * 2] !== 255 ? [a[i * 2], a[i * 2 + 1]] : null); return o; }
  function drawKura(g) {
    head("どうぐの くら", BOX.length + " / 32"); ivory(4, 26, 154, 185); ivory(162, 26, 154, 185); T("もちもの（さわると あずける）", 10, 29, 9, SUB, "left", 144); T("くら（さわると とりだす）", 168, 29, 9, SUB, "left", 144);
    var I = inv(); I.forEach(function (q, k) { var x = 8 + (k & 1) * 74, y = 42 + (k >> 1) * 21; slot(g, q, x, y, 72, "put:" + k); }); if (!I.some(Boolean)) T("なにも もっていない", 81, 110, 10, SUB, "center"); var pg = Math.max(1, Math.ceil(BOX.length / 14)); S.bp = (S.bp || 0) % pg;
    BOX.slice(S.bp * 14, S.bp * 14 + 14).forEach(function (q, k) { slot(g, q, 166 + (k & 1) * 74, 42 + (k >> 1) * 21, 72, "get:" + (k + S.bp * 14)); }); if (!BOX.length) T("まだ からっぽ", 239, 110, 10, SUB, "center"); if (pg > 1) DK.btn("bpage", 262, 191, 50, 16, (S.bp + 1) + "/" + pg + " ▶", false, { z: 9 });
  }
  function slot(g, q, x, y, w, id) { if (!q) { g.fillStyle = "rgba(120,96,160,.08)"; DK.rr(g, x, y, w, 19, 3); g.fill(); return; } DK.card(x, y, w, 18, { c: "#ffffff", c2: "#e8dcf4", line: "#a898c0", r: 3, flat: true, key: "sl" }); T(G.item[q[0]], x + 3, y + 4.5, 8.5, INK, "left", w - (q[1] < 200 ? 22 : 6)); if (q[1] < 200) T(q[1], x + w - 3, y + 5, 8, SUB, "right", 16); DS.hit(id, x, y, w, 19); }
  function busy() { return S.fight || !S.ok ? "いまは できない" : DS.V.win & 32 ? "メニューを とじてから" : ""; }
  function put(k) { var q = inv()[k], z = busy(); if (!q) return; if (z) return note(z); if (NG[q[0]]) return note("だいじな どうぐは あずけられない"); if (BOX.length >= 32) return note("くらは いっぱい"); BOX.push(q); DS.save("kura", BOX); DS.writes([[0xC2B9 + k * 2, 255], [0xC2BA + k * 2, 255]]); has(DS.V.inv) && (DS.V.inv[k * 2] = DS.V.inv[k * 2 + 1] = 255); note(DS.tr("{}を あずけた").replace("{}", DS.tr(G.item[q[0]]))); }
  function get(k) { var q = BOX[k], z = busy(), I = inv(), f = I.indexOf(null); if (!q) return; if (z) return note(z); if (f < 0) return note("もちものが いっぱい"); BOX.splice(k, 1); DS.save("kura", BOX); DS.writes([[0xC2BA + f * 2, q[1]], [0xC2B9 + f * 2, q[0]]]); DS.V.inv[f * 2] = q[0]; DS.V.inv[f * 2 + 1] = q[1]; note(DS.tr("{}を とりだした").replace("{}", DS.tr(G.item[q[0]]))); }

  // ---- たたかい ----
  function drawFight(g) {
    var F = foes(), e = eaters(), n = Math.max(1, F.length), W = 312 / n; head("たたかい"); var H = e.length ? 128 : 186;
    F.forEach(function (f, i) {
      var x = 4 + i * W, w = W - (i < n - 1 ? 3 : 0), M = G.mon[f.id], t = traits(f.id); ivory(x, 25, w, H); pic(f.id, x + (n > 2 ? 27 : 32), 74, n > 2 ? 48 : 58, 46); var tx = x + (n > 2 ? 53 : 66); T(M[0], tx, 29, 10, INK, "left", w - (tx - x) - 4, true); T("のこり " + f.hp.filter(Boolean).length, tx, 43, 9, RED, "left", w - (tx - x) - 4, true);
      T("さいだい " + f.mx, tx, 55, 8, SUB, "left", w - (tx - x) - 4); var c = f.hp.length > 5 ? 2 : 1, bw = (w - 10) / c; f.hp.forEach(function (h, k) { var bx = x + 5 + (k % c) * bw, by = 78 + (k / c | 0) * 8.6; if (h) { gauge(bx, by + 1.6, bw - 24, 5, h, f.mx); T(h, bx + bw - 3, by, 8, INK, "right", 20, true); } else T("たおした", bx, by, 7.5, "#b0a4a8"); });
      var y = 78 + Math.ceil(f.hp.length / c) * 8.6 + 1; if (y > 122) y = 122; var L = [["よわい", t.w, "#d83c30"], ["つよい", t.n, "#4a5a90"]].filter(function (q) { return q[1].length; }); L.forEach(function (q, k) { if (y + k * 12 < 25 + H - 10) { var s = DS.tr(q[0]) + " " + q[1].map(DS.tr).join("・"); DK.rr(g, x + 4, y + k * 12.5, w - 8, 11.5, 4); g.fillStyle = q[2]; g.fill(); T(s, x + w / 2, y + k * 12.5 + 1.6, 8, "#fff", "center", w - 12, true); } });
      var yy = y + L.length * 13 + 2; if (e.length) { if (yy < 128) DS.sysWrap(t.s.map(DS.tr).slice(0, yy < 116 ? 4 : 2).join("・"), x + 6, yy + 1, w - 12, 8.5, SUB, 11); } else { T("わざ", x + 6, yy, 8, SUB); DS.sysWrap(t.s.map(DS.tr).join("・"), x + 6, yy + 11, w - 12, 9, INK, 11.5); }
    });
    if (!e.length) return; var c = eater(); dark(4, 156, 312, 55); spr(c.id, 9, 160, 1.2); T(c.nm, 32, 161, 9, "#fff", "left", 60, true); T("にくを たべたら", 9, 184, 9, GOLD, "left", 70); if (e.length > 1) { DK.btn("eater", 9, 195, 62, 14, "つぎの人", false, { c: "#6a5a9a", c2: "#43366e", ink: "#fff", z: 8.5 }); }
    var q = 232 / 3; F.forEach(function (f, i) { var x = 82 + i * q; DK.rr(g, x, 160, q - 3, 47, 4); g.fillStyle = "#fffaf0"; g.fill(); if (!meatOK(f.id)) { T("にくは ない", x + q / 2 - 2, 179, 8.5, SUB, "center", q - 8); return; } var t = eat(c.id, f.id); T(DS.tr(G.mon[f.id][0]) + DS.tr("の にく"), x + 4, 162, 7.5, SUB, "left", q - 10); if (t === c.id) { T("なにも おきない", x + q / 2 - 2, 181, 8.5, SUB, "center", q - 8); return; } var d = G.mon[t][1][0] - c.mx; pic(t, x + 16, 206, 28, 32); T(G.mon[t][0], x + 33, 174, 8.5, INK, "left", q - 39, true); T("HP " + G.mon[t][1][0], x + 33, 185, 8, SUB, "left", q - 38); T((d >= 0 ? "▲" : "▼") + Math.abs(d), x + 33, 195, 8.5, d >= 0 ? "#208038" : RED, "left", 30, true); });
  }
  // ---- 題名の間 ----
  function drawTitle(g) {
    DK.bg("stars", { key: "t" }); var L = [0x5F, 0x64, 0x82, 0xA0, 0x69, 0x73]; for (var i = 0; i < 6; i++) { var x = 30 + i * 52, y = 122 + Math.sin(DS.tick / 16 + i) * 4; g.save(); g.shadowColor = "#a080ff"; g.shadowBlur = 8; pic(L[i], x, y, 48, 48); g.restore(); }
    for (i = 0; i < 14; i++) { var a = i / 14 * 6.2832 + DS.tick / 90; gem(g, 160 + Math.cos(a) * 128, 162 + Math.sin(a) * 26, 6 + 2 * Math.sin(a), MC[i], true); } DK.txt("秘宝の 手帳", 160, 22, 26, GOLD, "center", "#3a1c50", 5); T("世界を めぐる たびの おともに", 160, 53, 11, "#e6defc", "center"); T("ゲームが 始まると，地図が ひらきます", 160, 198, 11, "#e6defc", "center");
  }

  // ---- まとめ ----
  function draw(g) {
    if (!S.ok) return drawTitle(g); DK.bg("stone", { c: "#4a4470", gap: "#1c1834", bw: 40, bh: 20 }); var W = S.fight && !S.hide;
    if (W) drawFight(g); else [drawMap, drawParty, drawMeat, drawBook, drawMagi, drawKura][S.tab](g);
    var B = S.fight; DK.tabs(B ? ["たたかい"].concat(TAB) : TAB, B ? (W ? 0 : S.tab + 1) : S.tab, { bg: "#141028", on: "#fffaf0", on2: "#efe4d2", off: "#5a4e8c", off2: "#3a3266", inkOn: INK, inkOff: "#e6defc", line: "#c8a040", z: 12 });
    if (S.note && DS.tick - S.noteT < 40) { var w = Math.max(120, DK.fitw(S.note, 11) + 24); dark(160 - w / 2, 96, w, 24, "#ffe080"); T(S.note, 160, 102, 11, "#fff", "center", w - 12, true); }
  }
  var last = -2, tm = 0, bn = 0;
  function update(V, first) {
    var i = cur(), c = chr(0) || has(V.ch) && V.ch[0] > 0x3F; S.ok = i > 0 && !!c && has(V.magi) && V.magi[0] > 0 && V.magi[0] < 90 || i > 0 && !!c;
    var n = V.b0, f = false; if (S.ok && has(n) && has(V.ch) && n[0] < 10) for (var k = 0; k < 4; k++) if (n[10] === V.ch[k * 32 + 4] && [0, 1, 2, 3].every(function (j) { return n[2 + j] === V.ch[k * 32 + j]; })) f = true;
    f = f && foes().length > 0; if (f && !S.fight) { S.hide = false; if (++bn) S.note = ""; } S.fight = f;
    if (i !== last) { last = i; S.view = -1; S.sel = null; S.live = null; S.page = 0; tm = 14; }
    if (S.ok && !f && DS.ext && --tm < 0) {
      tm = 9; DS.read(0xC400, 0x120, function (q) { if (!q) return; var p = q[0x4B] | q[0x4C] << 8, j = IDX[p]; if (j === undefined || j !== cur()) return; DS.read(0xD000, 4096, function (d) { if (!d || j !== cur() || S.fight) return; var o = new Uint8Array(4096), s = 0, z = 2166136261; for (var k = 0; k < 4096; k++) { var v = d[k]; if (v & 64) { v = q[0x100 + (v & 31)]; s++; } o[k] = v & 63; z = Math.imul(z ^ o[k], 16777619); } if (s !== G.maps[j].ev.length && s < 1 && G.maps[j].k) return; var base = grid(j, has(DS.V.flag) ? DS.V.flag : null), off = 0; for (k = 0; k < 4096; k++) if (base[k] !== o[k]) off++; if (off > 300) return;      // 仲間えらびなどの間は，$D000 が別の物に使われる
        if (!S.live || S.live.i !== j || S.live.z !== z) S.live = { i: j, g: o, z: z, n: "L" + z }; }); });
    }
  }
  function tap(id) {
    if (!id) { S.sel = null; return; } var q = id.split(":"), v = +q[1];
    if (q[0] === "tab" && S.fight && v-- === 0) { S.hide = false; return; }
    if (q[0] === "tab") { if (S.tab === v && !(S.fight && !S.hide)) { S.mon = null; S.fam = -1; S.who = -1; S.want = 0; } S.tab = v; S.hide = true; S.sel = null; if (v !== 3) S.want = 0; }
    else if (q[0] === "wide") { S.wide = !S.wide; save(); } else if (q[0] === "mark") { S.mark = !S.mark; save(); } else if (q[0] === "here") { S.view = -1; S.sel = null; }
    else if (q[0] === "go") { S.view = v === cur() ? -1 : v; S.sel = null; S.tab = 0; S.hide = true; }
    else if (q[0] === "box") { var i = S.view >= 0 ? S.view : cur(); S.sel = { i: i, q: chests(i)[v] }; }
    else if (q[0] === "who") S.who = v; else if (q[0] === "mon") { S.mon = v; S.fam = v < 180 ? v / 5 | 0 : -1; S.tab = 3; S.hide = true; } else if (q[0] === "fam") S.fam = v;
    else if (q[0] === "eater") S.eater = (S.eater + 1) % Math.max(1, eaters().length); else if (q[0] === "page") S.page++; else if (q[0] === "bpage") S.bp++;
    else if (q[0] === "want") { S.want = 1; S.tab = 3; S.mon = null; S.fam = -1; }
    else if (q[0] === "back") { if (S.tab === 1) S.who = -1; else if (S.mon !== null) { S.mon = null; } else if (S.fam >= 0) S.fam = -1; else if (S.want) { S.want = 0; S.tab = 2; } }
    else if (q[0] === "world") { var f = firstBox(v); if (f >= 0) { S.view = f === cur() ? -1 : f; S.wide = true; S.tab = 0; } } else if (q[0] === "put") put(v); else if (q[0] === "get") get(v);
  }
  var t0 = DS.q.get("tab"); if (t0) { S.tab = +t0; S.hide = true; } if (DS.q.get("view")) S.view = +DS.q.get("view");
  window.SGX = { S: S, grid: grid, eat: eat, mapOf: mapOf, BOX: function () { return BOX; } };
  DS.start({ assets: { font: "assets/font.png", art: "assets/art.png", cells: "assets/cells.png" }, font: { rows: G.font, daku: "none" }, init: function () {}, update: update, draw: draw, tap: tap });
})();
