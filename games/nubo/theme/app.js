/* ぬ～ぼ～：面の全体図（いま見えていない所まで），物の置き場，あいことば帳（ポーズで出る絵を覚えて，自動で入れる），行った面から始める
 *  世界は 横 10×縦 19 画面（1画面 160×144）を，8 つの面で分け合っている．画面の並びは data.js（ROM），絵は VRAM の物で組み立てる */
(function () {
  "use strict";
  var K = window.DK, D = window.NB, TABS = ["ちず", "あいことば", "行った面"], tab = +(DS.q.get("tab") || 0), INK = "#4a3420", ORG = "#f08030", GRN = "#58a848", SKY = "#58b8e8", RED = "#e84848";
  var NAME = ["はじめの 島", "りすの 森 1", "りすの 森 2", "もぐらの 穴 1", "もぐらの 穴 2", "とりの 空 1", "とりの 空 2", "さいごの 山"], COL = [["#fff8e0", "#a8d8f0", "#5890b0", "#28405c"], ["#fbffe8", "#b8dc78", "#5c9840", "#28441c"], ["#fffbe8", "#e8d080", "#a08030", "#483408"], ["#fff4e0", "#e0b888", "#a06838", "#402010"], ["#fff0e8", "#e0a890", "#a05848", "#401818"], ["#f0fbff", "#b0dcf4", "#5088c0", "#182c58"], ["#f4faff", "#c0d8f8", "#7088c8", "#202858"], ["#ffffff", "#c8e0e8", "#6898a8", "#1c3848"]];
  // あいことばの意味（ぜんぶの組み合わせを入れてみて，出た画面で決めた）．R りす M もぐら B とり
  var MEAN = { "0212": "第1話から", "1211": "面を えらぶ 所", "0230": "第3話　りす", "0333": "第3話　りす", "0010": "第3話　もぐら", "2210": "第3話　とり", "1233": "えらぶ：もぐら と とり", "1332": "えらぶ：もぐら と とり", "0023": "えらぶ：りす と もぐら", "2313": "えらぶ：りす と とり", "0001": "第5話　りす", "0100": "第5話　りす", "2331": "第5話　りす", "1031": "第5話　もぐら", "1130": "第5話　もぐら", "2111": "第5話　もぐら", "2021": "第5話　とり", "3231": "第5話　とり", "2120": "えらぶ：りすだけ", "1000": "えらぶ：もぐらだけ", "1103": "えらぶ：もぐらだけ", "3330": "えらぶ：とりだけ", "2102": "第7話　りす", "3132": "第7話　もぐら", "3002": "第7話　とり", "3101": "さいしゅうかい", "0213": "ひみつの 面えらび", "3102": "ひみつの 音楽室" };
  var save = Object.assign({ codes: [], seen: {}, art: null }, DS.load("nubo_ds", {})), dirty = 0; function persist() { dirty = 20; }
  var msg = "", msgT = 0, wide = true, maps = {}, busy = false, last = -99, objs = [], icons = {}, auto = null, seen = null, played = 0, steady = "", steadyN = 0; function say(s) { msg = s; msgT = 50; }
  function b64(t) { var s = atob(t), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  if (save.art) Object.keys(save.art).forEach(function (k) { var i = new Image(); i.onload = function () { if (!icons[k]) icons[k] = i; }; i.src = save.art[k]; });
  var ICON = { 129: 0, 145: 1, 161: 2, 177: 3 };
  function play(V) { return V.sc === 2 && V.sb === 1 && V.st < 8 && D.w[V.ro] === V.st; }
  function entry(V) { return V.sc === 6 && V.sb === 7; } function paused(V) { return V.sc === 2 && V.sb === 7 && V.st < 8; }
  function area(st) { var a = [99, 99, -1, -1]; D.w.forEach(function (w, i) { if (w !== st) return; var x = i % 10, y = i / 10 | 0; a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; }); return a; }

  function update(V, first) {
    if (play(V)) { played = V.st; if (!save.seen[V.st]) { save.seen[V.st] = 1; persist(); } if (DS.tick - last > (maps[V.st] ? 8 : 5)) { last = DS.tick; build(V); } }
    if ((paused(V) || entry(V)) && DS.tick % 3 === 0) code(V);
    if (auto) drive(V);
  }
  // ---- 図 ----
  function build(V) {
    if (busy) return; busy = true; var st = V.st, need = !maps[st]; VR.many(need ? [[0xD4DA, 688], [VR.VRAM, 0x1800], [0xFF47, 1]] : [[0xD4DA, 688]], function (a) {
      busy = false; if (!a || !play(DS.V) || DS.V.st !== st) return; objs = []; for (var i = 0; i < 43; i++) { var o = i * 16, b = a[0], x = b[o + 8] | b[o + 9] << 8, y = b[o + 10] | b[o + 11] << 8, r = (y / 144 | 0) * 10 + (x / 160 | 0); if (x < 1600 && y < 2736 && D.w[r] === st) objs.push({ x: x, y: y, t: b[o + 12], on: b[o + 6] || b[o + 7] }); }
      if (!need) return; var A = area(st), W = (A[2] - A[0] + 1) * 160, H = (A[3] - A[1] + 1) * 144, p = VR.pic(W, H), v = a[1], M = b64(D.m[st]), lc = DS.V.lc, pal = VR.shade(a[2][0], COL[st].map(rgb)), n = 0;
      D.w.forEach(function (w, i) { if (w !== st) return; var s = b64(D.s[i]), X = (i % 10 - A[0]) * 160, Y = ((i / 10 | 0) - A[1]) * 144; for (var q = 0; q < 90; q++) for (var j = 0; j < 4; j++) { var c = M[s[q] * 4 + j], o = (lc & 16 ? c : c < 128 ? c + 256 : c) * 16; if (v[o] | v[o + 1] | v[o + 5]) n++; VR.gb(p, v, o, pal, X + q % 10 * 16 + (j & 1) * 8, Y + (q / 10 | 0) * 16 + (j >> 1) * 8); } }); if (n > 40) maps[st] = { c: p.done(), a: A };
    });
  }
  function rgb(h) { var v = parseInt(h.slice(1), 16); return (0xFF000000 | (v & 255) << 16 | (v & 0xFF00) | v >> 16) >>> 0; }
  // ---- あいことば：画面の 4 つの絵を読む ----
  function code(V) {
    VR.many([[VR.VRAM, 0x2000], [0xFF47, 1]], function (a) {
      if (!a) return; var v = a[0], pal = VR.shade(a[1][0]), lc = DS.V.lc, base = lc & 8 ? 0x1C00 : 0x1800, c = [2, 6, 10, 14].map(function (x) { return ICON[v[base + 8 * 32 + x]]; }); if (c.some(function (q) { return q === undefined; })) { seen = null; return; } seen = c;
      c.forEach(function (k, i) { if (icons[k] || steadyN < 1 && paused(DS.V)) return; var p = VR.pic(32, 40), n = 0; for (var y = 0; y < 5; y++) for (var x = 0; x < 4; x++) { var t = v[base + (7 + y) * 32 + 2 + i * 4 + x], o = (lc & 16 ? t : t < 128 ? t + 256 : t) * 16; for (var j = 0; j < 16; j++) if (v[o + j]) n++; VR.gb(p, v, o, pal, x * 8, y * 8); } if (n < 60) return; icons[k] = p.done(); save.art = save.art || {}; save.art[k] = icons[k].toDataURL(); persist(); });
      if (paused(DS.V)) { var s = c.join(""); if (s !== steady) { steady = s; steadyN = 0; return; } if (++steadyN < 2) return; if (save.codes.map(function (q) { return q.c; }).indexOf(s) < 0) { save.codes.unshift({ c: s, st: DS.V.st }); if (save.codes.length > 12) save.codes.length = 12; persist(); say("あいことばを 覚えました！"); } }
    });
  }
  // ---- 自動で入れる：4 つの絵を合わせて START，面えらびなら 右を押して A ----
  function drive(V) {
    var A = auto; if (DS.tick < A.at) return; if (A.step === 0) { if (!entry(V)) { auto = null; return say("やめました"); } if (V.ln) { DS.press("up", 4); A.at = DS.tick + 5; return; } if (!seen) return; for (var k = 0; k < 4; k++) if (seen[k] !== A.c[k]) { if (V.sl !== k) DS.press(V.sl < k ? "right" : "left", 4); else DS.press("a", 4); A.at = DS.tick + 6; A.n++; if (A.n > 60) { auto = null; say("うまく 入りませんでした"); } return; } DS.press("start", 4); if (A.k === undefined) { auto = null; return say("いってらっしゃい！"); } A.step = 1; A.at = DS.tick + 40; A.n = 0; return; }
    if (A.step === 1) { if (V.sc === 6) return void (++A.n > 60 ? auto = null : 0); if (A.n >= A.k) { DS.press("a", 4); auto = null; return say("いってらっしゃい！"); } DS.press("right", 4); A.n++; A.at = DS.tick + 7; }
  }
  function send(c, k) { var V = DS.V; if (!entry(V)) return say("「つづきを あそぶ」の 画面で さわってね"); auto = { c: c.split("").map(Number), k: k, step: 0, at: 0, n: 0 }; say("入れています…"); }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back() { K.put("bk", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = K.grad(g, 0, 0, 0, h, ["#a8e0f8", "#e0f6d8"]); g.fillRect(0, 0, w, h); var R = K.rnd(8); g.fillStyle = "#ffffff90"; for (var i = 0; i < 9; i++) { var x = R() * w, y = R() * 150; [[0, 0, 13], [12, 3, 10], [-12, 3, 9], [2, 6, 12]].forEach(function (c) { g.beginPath(); g.arc(x + c[0], y + c[1], c[2], 0, 7); g.fill(); }); } g.fillStyle = "#98d078"; g.beginPath(); g.moveTo(0, 214); for (i = 0; i <= 32; i++) g.lineTo(i * 10, 198 + Math.sin(i * 0.7) * 5); g.lineTo(320, 240); g.lineTo(0, 240); g.fill(); }); }
  function pane(x, y, w, h, c) { var g = DS.g; g.fillStyle = "rgba(74,52,32,.25)"; K.rr(g, x + 1.5, y + 2.5, w, h, 9); g.fill(); g.fillStyle = c || "#fffdf4"; K.rr(g, x, y, w, h, 9); g.fill(); g.strokeStyle = "#6a4c30"; g.lineWidth = 1.6; K.rr(g, x, y, w, h, 9); g.stroke(); }
  function nubo(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.strokeStyle = "#38281c"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-7, 8); g.quadraticCurveTo(-10, -2, -6, -6); g.quadraticCurveTo(0, -13, 6, -6); g.quadraticCurveTo(10, -2, 7, 8); g.quadraticCurveTo(0, 10.5, -7, 8); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#38281c"; g.fillRect(-1, -4.5, 6, 1.6); g.restore(); }
  function icon(k, x, y, s) { var im = icons[k], g = DS.g; pane(x, y, 34 * s, 40 * s, "#fff"); if (im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, x + 1 * s, y + 0.5 * s, 32 * s, 39 * s); } else txt(["女の子", "めがね", "とり", "くちばし"][k], x + 17 * s, y + 15 * s, 8 * s, INK, "center", 30 * s); }

  // ---- 1．ちず ----
  function drawMap(V) {
    var g = DS.g, ok = play(V) || paused(V), st = ok ? V.st : played, M = maps[st], X = 5, Y = 5, W = 310, H = 176; back(); if (!ok || !M) return title(V, ok);
    pane(X - 1, Y - 1, W + 2, H + 2, "#506878"); g.save(); K.rr(g, X, Y, W, H, 8); g.clip(); var mw = M.c.width, mh = M.c.height, ox0 = M.a[0] * 160, oy0 = M.a[1] * 144, z = wide ? Math.min(W / mw, H / mh, 1) : 0.62, vw = W / z, vh = H / z, mx = V.mx - ox0 + 8, my = V.my - oy0 + 8, ox = mw <= vw ? (mw - vw) / 2 : Math.max(0, Math.min(mw - vw, mx - vw / 2)), oy = mh <= vh ? (mh - vh) / 2 : Math.max(0, Math.min(mh - vh, my - vh / 2)), P = function (x, y) { return [X + (x - ox) * z, Y + (y - oy) * z]; };
    g.fillStyle = COL[st][0]; g.fillRect(X, Y, W, H); var a = P(0, 0); g.imageSmoothingEnabled = true; g.drawImage(M.c, a[0], a[1], mw * z, mh * z);
    D.w.forEach(function (w, i) { var x = i % 10, y = i / 10 | 0; if (w === st || x < M.a[0] || x > M.a[2] || y < M.a[1] || y > M.a[3]) return; var p = P(x * 160 - ox0, y * 144 - oy0); g.fillStyle = "#506878"; g.fillRect(p[0] - 0.5, p[1] - 0.5, 160 * z + 1, 144 * z + 1); });
    g.fillStyle = "#506878"; if (a[0] > X) { g.fillRect(X, Y, a[0] - X, H); g.fillRect(a[0] + mw * z, Y, W, H); } if (a[1] > Y) { g.fillRect(X, Y, W, a[1] - Y); g.fillRect(X, a[1] + mh * z, W, H); }
    objs.forEach(function (o) { var p = P(o.x - ox0 + 8, o.y - oy0 + 8); if (Math.abs(o.x - V.mx) < 3 && Math.abs(o.y - V.my) < 20) return; g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], wide ? 2.6 : 4.2, 0, 7); g.fill(); g.fillStyle = ORG; g.beginPath(); g.arc(p[0], p[1], wide ? 1.8 : 3, 0, 7); g.fill(); });
    var r = P(V.ro % 10 * 160 - ox0, (V.ro / 10 | 0) * 144 - oy0); g.strokeStyle = RED; g.lineWidth = 2; g.strokeRect(r[0], r[1], 160 * z, 144 * z); var m = P(mx, my), up = Math.sin(DS.tick / 4) * 1.4; nubo(m[0], m[1], wide ? 0.8 : 1.25); g.fillStyle = RED; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.moveTo(m[0], m[1] - 11 + up); g.lineTo(m[0] - 4.5, m[1] - 18 + up); g.lineTo(m[0] + 4.5, m[1] - 18 + up); g.closePath(); g.fill(); g.stroke(); g.restore(); DS.hit("wide", X, Y, W, H);
    pane(5, 186, 176, 25); txt(NAME[st], 93, 191.5, 13, INK, "center", 160); pane(186, 186, 129, 25); g.fillStyle = ORG; g.beginPath(); g.arc(198, 198.5, 3.4, 0, 7); g.fill(); txt("しかけ・物", 205, 193, 9.5, INK, "left", 46); txt(wide ? "さわると 大きく" : "さわると 全体", 308, 193, 9, "#907050", "right", 54); if (msgT > 0) note();
  }
  function note() { var g = DS.g; K.rr(g, 50, 12, 220, 22, 11); g.fillStyle = "#fff0a0"; g.fill(); g.strokeStyle = "#6a4c30"; g.lineWidth = 1.4; g.stroke(); txt(msg, 160, 17, 11.5, INK, "center", 204); }
  function title(V, ok) { pane(24, 16, 272, 176); nubo(160, 58 + Math.sin(DS.tick / 10) * 2, 3); txt("ぬ～ぼ～", 160, 92, 24, ORG, "center"); if (ok) return txt("地図を ひろげています", 160, 136, 13, INK, "center"); txt("お話が はじまると，面の ぜんぶの 図が 出ます", 160, 130, 11, INK, "center", 250); txt("ポーズで 出る あいことばは，見るだけで 覚えておきます", 160, 149, 11, INK, "center", 250); txt("「つづきを あそぶ」で，かわりに 入れます", 160, 168, 11, "#907050", "center", 250); if (msgT > 0) note(); }

  // ---- 2．あいことば ----
  function drawCode(V) {
    back(); var L = save.codes, en = entry(V); if (!L.length) { pane(30, 60, 260, 84); txt("まだ ありません", 160, 76, 15, INK, "center"); txt("遊んでいる ときに START を 押すと，", 160, 104, 11, "#907050", "center", 240); txt("あいことばを 覚えます", 160, 121, 11, "#907050", "center", 240); return; }
    var g = DS.g, n = Math.min(L.length, 6); for (var i = 0; i < n; i++) { var q = L[i], x = 5 + (i % 2) * 157, y = 5 + (i >> 1) * 60; pane(x, y, 153, 55, en ? "#fffbe0" : "#fffdf4"); for (var k = 0; k < 4; k++) icon(+q.c[k], x + 5 + k * 27, y + 5, 0.72); txt(MEAN[q.c] || NAME[q.st] || "", x + 6, y + 38, 10, INK, "left", 104); K.btn("code:" + i, x + 115, y + 6, 33, 42, "入れる", en, { z: 9.5, on: "#ffb060", on2: ORG, inkOn: "#fff", c: "#e8dcc8", c2: "#d8c8b0", ink: "#a89880" }); }
    pane(5, 186, 310, 25); txt(msgT > 0 ? msg : en ? "さわると，かわりに 入れます" : "START で 出る あいことばを 覚えます", 160, 192, 11.5, msgT > 0 ? RED : INK, "center", 296);
  }
  // ---- 3．行った面 ----
  function drawStage(V) {
    back(); var g = DS.g, en = entry(V); for (var i = 0; i < 8; i++) { var x = 5 + (i % 4) * 78.5, y = 5 + (i >> 2) * 90, s = save.seen[i], M = maps[i]; pane(x, y, 75, 85, s ? (en ? "#fffbe0" : "#fffdf4") : "#e4e0d4"); g.save(); K.rr(g, x + 4, y + 4, 67, 54, 6); g.clip(); g.fillStyle = s ? COL[i][1] : "#c8c4b8"; g.fillRect(x, y, 75, 60); if (s && M) { var z = Math.max(67 / M.c.width, 54 / M.c.height); g.imageSmoothingEnabled = true; g.drawImage(M.c, x + 4, y + 4, M.c.width * z, M.c.height * z); } else if (s) nubo(x + 37, y + 34, 1.8); else txt("？", x + 37, y + 18, 24, "#fff", "center"); g.restore(); txt(s ? NAME[i] : "？", x + 37.5, y + 65, 10, s ? INK : "#a09880", "center", 68); if (s) DS.hit("go:" + i, x, y, 75, 85); }
    pane(5, 186, 310, 25); txt(msgT > 0 ? msg : en ? "はじめたい 面を さわってね" : "「つづきを あそぶ」の 画面で えらべます", 160, 192, 11.5, msgT > 0 ? RED : INK, "center", 296);
  }
  DS.dbg = function () { var V = DS.V; return { play: play(V), entry: entry(V), paused: paused(V), st: V.st, ro: V.ro, objs: objs.length, map: Object.keys(maps), codes: save.codes, seen: seen, icons: Object.keys(icons), auto: auto }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { ["st", "ro", "cx", "cy", "mx", "my", "sc", "sb", "sl", "ln", "lc"].forEach(function (k) { if (!(k in V)) V[k] = k === "st" ? 255 : 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && !--dirty) DS.save("nubo_ds", save); [drawMap, drawCode, drawStage][tab](V); K.tabs(TABS, tab, { bg: "#58783c", on: "#fffdf4", on2: "#fff0c0", off: "#88c068", off2: "#68a048", inkOn: INK, inkOff: "#fff", line: "#3c5828", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "wide") wide = !wide; else if (id.indexOf("code:") === 0) send(save.codes[+id.slice(5)].c); else if (id.indexOf("go:") === 0) send("0213", +id.slice(3)); }
  });
})();
