/* 夜空の見張り台 … Thwaite（作：Damian Yerrick，GPL-3.0-or-later）の下画面．絵はすべてここで描いている（作品の絵は使っていない）．GPL-3.0-or-later
 * 触った所へ照準（$04DE/$04E2）を置き，A か B を押す．弾の数・飛ぶ速さ・当たりは原作のまま．上の画面の点滅を持ちこまないよう，下画面の光はすべてゆっくり広がって消える． */
(function () {
  "use strict";
  var K = 1.1, FW = 281.6, INK = "#0b1030", CREAM = "#fff4d8", GOLD = "#ffc857", RED = "#ff7a5c", GRASS = "#3f9e4d", GRASS2 = "#2c7a3c", PANEL = "#1b2457", LINE = "#6f86d8", SKYC = "#a9c4ff";
  var HX = [2, 4, 7, 10, 12, 14, 16, 18, 20, 23, 26, 28], ROOF = ["#d8574a", "#4fae5a", 0, "#d8574a", "#4fae5a", "#4d7be0", "#d8574a", "#4fae5a", "#4d7be0", 0, "#4fae5a", "#4d7be0"], SX = [64, 192], FC = ["#ffc857", "#ff8fb0", "#8fe3ff", "#c8f07a", "#ffb070", "#d2b0ff", "#ffe59a", "#9ff0cf"];
  var DAY = ["日", "月", "火", "水", "木", "金", "土"];
  var g, real = false, q = [], shotT = -9, sent = [[], []], guide = true, note = "", noteT = -9, press0 = null, hits = [], upT = 0, nmisP = -1, still = 0, rec = 0, lastS = "", sceneT = 0, miss = [], houseP = null, fell = {}, taps = [], trail = {};
  var now = function () { return Date.now() / 1000; };
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function A(k, i) { var a = DS.V[k]; return a && a[i] || 0; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  // ---------- 描く道具 ----------
  function poly(p, close) { g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); }
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); }
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function line(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  var FACE = "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif";
  function txt(s, x, y, z, c, al, w, edge) { s = DS.tr(s); g.font = "bold " + z + FACE; g.textBaseline = "middle"; g.textAlign = al || "center"; if (w) { var m = g.measureText(s).width; if (m > w) { z = Math.max(z * .62, z * w / m); g.font = "bold " + z + FACE; } } if (edge) { g.lineJoin = "round"; g.strokeStyle = edge; g.lineWidth = Math.max(2, z * .22); g.strokeText(s, x, y, w || 320); } g.fillStyle = c; g.fillText(s, x, y, w || 320); g.textAlign = "left"; }
  function para(s, x, y, w, z, c, lh) { s = DS.tr(s); g.font = "bold " + z + FACE; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = c; var u = DS.lang !== "ja" ? s.split(/(?<= )/) : Array.from(s), l = "", out = []; u.forEach(function (k) { if (g.measureText(l + k.trimEnd()).width > w && l && !/^[，．）」]$/.test(k)) { out.push(l); l = ""; } l += k; }); if (l) out.push(l); out.forEach(function (t, i) { g.fillText(t, x, y + i * (lh || z * 1.45)); }); return out.length; }
  var cache = {}, nCache = 0;
  function spr(key, w, h, fn) { var s = document.getElementById("c").width / 320 || 3; key += "@" + s; var c = cache[key]; if (c) return c; if (++nCache > 60) { cache = {}; nCache = 1; } c = document.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); var o = g; g = c.getContext("2d"); g.setTransform(s, 0, 0, s, 0, 0); fn(); g = o; c.lw = c.width / s; c.lh = c.height / s; return (cache[key] = c); }
  function put(c, x, y) { g.drawImage(c, x, y, c.lw, c.lh); }

  // ---------- 場面 ----------
  function scene() { var p = DS.V.page; if (p === undefined) return V("st") ? "play" : "title"; if (p === 0x20) return "notice"; if (p === 1) return "talk"; if (p === 0 && V("tick") === 0x60) return "title"; if (p !== 0) return "wait"; if (V("pr") === 2) return "practice"; return V("st") ? "play" : "wait"; }
  function active() { return scene() === "play" && V("st") === 2 && !paused(); }
  function paused() { return V("st") > 0 && A("oam", 0) === 111 && A("oam", 1) === 0x50; }

  // ---------- 飛んでいる物 ----------
  function vel(i) { var x = A("dxh", i) << 8 | A("dxl", i), y = A("dyh", i) << 8 | A("dyl", i); return [(x > 32767 ? x - 65536 : x) / 256, (y > 32767 ? y - 65536 : y) / 256]; }
  function foes() {
    var out = [], e = active() ? Math.min(5, Math.max(0, (now() - upT) * 60)) : 0;
    for (var i = 4; i < 20; i++) { if (!A("my", i)) continue; var v = vel(i), m = { i: i, x: A("mx", i) + A("mxl", i) / 256 + v[0] * e, y: A("my", i) + A("myl", i) / 256 + v[1] * e, vx: v[0], vy: v[1], t: A("mtype", i), h: A("mtgt", i) };
      if (m.t === 2) { m.ix = HX[m.h] * 8 + 8; m.eta = v[0] > 0 ? Math.max(0, (m.ix - m.x) / v[0]) : 999; } else { m.eta = v[1] > 0 ? Math.max(0, (200 - m.y) / v[1]) : 999; m.ix = m.x + v[0] * m.eta; } out.push(m); }
    return out;
  }
  function flight(s, x, y) { return Math.min(63, Math.hypot(x - SX[s], y - 192) / 4); }
  function free(s) {      // その発射台から いま打てるか（弾の残りと，空中の2発まで）
    var t = now(); sent[s] = sent[s].filter(function (a) { return t - a < .12 && t >= a; }); if (V("np") === 2 && s) return -1; var n = sent[s].length; if (A("silo", s) - n <= 0) return -1; return (A("my", s) ? 1 : 0) + (A("my", s + 2) ? 1 : 0) + n < 2 ? 1 : 0;
  }
  function choose(x, y) { var a = free(0), b = free(1), n = flight(0, x, y) <= flight(1, x, y) ? 0 : 1, f = [a, b]; if (f[n] > 0) return n; if (f[1 - n] > 0) return 1 - n; return a < 0 && b < 0 ? -2 : -1; }
  function aim(m) {      // 今すぐ打ったときに，花火がちょうど開いている所
    var x = m.x, y = m.y, k; for (k = 0; k < 5; k++) { var s = Math.abs(x - 64) < Math.abs(x - 192) ? 0 : 1; if (free(s) < 0) s = 1 - s; var T = flight(s, x, y) + 16; x = m.x + m.vx * T; y = m.y + m.vy * T + (m.t === 2 ? 5 : 0); }
    if (y > 172 || x < 9 || x > 247 || m.t === 1 && m.y < 72 && y > 78 || m.t === 2 && x > m.ix - 2) return null; return [x, Math.max(17, y)];
  }
  function fireAt(x, y) {
    x = Math.round(Math.max(9, Math.min(247, x))); y = Math.round(Math.max(17, Math.min(175, y))); var s = choose(x, y); if (s < 0) return s; var t = now(); shotT = t; sent[s].push(t);
    DS.writes([[0x4DE, x], [0x4E2, y], [0x4DC, 0], [0x4E0, 0], [0x4E4, 0], [0x4E6, 0], [0x4E8, 0], [0x4EA, 0], [0x34, 0]]); DS.press(s ? "a" : "b", 2); return s;
  }
  function pump() { if (!active()) { q = []; return; } var t = now(); q = q.filter(function (o) { return t - o.t < 1.1 && t >= o.t; }); if (!q.length || t - shotT < .066 && t >= shotT) return; var r = fireAt(q[0].x, q[0].y); if (r >= 0) q.shift(); else if (r === -2) { q = []; say("弾が もう無い"); } }
  function say(s) { note = s; noteT = now(); }

  // ---------- 触る ----------
  function down(x, y) {
    var h = hitAt(x, y); if (h) return act(h);
    if (active() && x < FW && y < 212) { var gx = x / K, gy = y / K, b = null, bd = 11; if (guide) foes().forEach(function (m) { var a = aim(m); if (!a) return; var d = Math.hypot(a[0] - gx, a[1] - gy); if (d < bd) { bd = d; b = a; } }); if (b) { gx = b[0]; gy = b[1]; } taps.push({ x: gx, y: gy, t: now() }); DS.buzz(14); if (q.length < 4) q.push({ x: gx, y: gy, t: now() }); pump(); }
  }
  function hot(id, x, y, w, h) { hits.push([id, x, y, w, h]); }
  function hitAt(x, y) { for (var i = hits.length - 1; i >= 0; i--) { var h = hits[i]; if (x >= h[1] && x < h[1] + h[3] && y >= h[2] && y < h[2] + h[4]) return h[0]; } return null; }
  function act(h) {
    press0 = [h, now()]; DS.buzz(12); var a = h.split(":"), k = +a[1];
    if (h === "start") DS.press("start", 3); if (h === "talk" && V("st") === 2) DS.press("a", 3); if (h === "guide") { guide = !guide; DS.save("tw.guide", guide ? 1 : 0); say(guide ? "ねらい目の輪を 出します" : "輪を消しました．自分の目で ねらおう"); }
    if (a[0] === "np") { DS.write(0x3D, k); DS.press("start", 3); } if (h === "quit") DS.press("select", 3);
    if (a[0] === "day") DS.writes([[0x55, k], [0x3DB, k], [0x3C, 1]]); if (a[0] === "hour") DS.writes([[0x56, k], [0x3DC, k], [0x3C, 1]]); if (a[0] === "side") DS.writes([[0x54, k], [0x3C, 1]]); if (h === "back") DS.write(0x53, 0);
  }

  // ---------- 絵 ----------
  function sky(day) {
    put(spr("sky" + day, 320, 240, function () {
      var top = ["#0c1240", "#0a1a48", "#1a0f45", "#07233f", "#1b1238", "#101034", "#150a2e"][day % 7], a = g.createLinearGradient(0, 0, 0, 228), r = rng(17), i; a.addColorStop(0, top); a.addColorStop(.62, "#2a2f78"); a.addColorStop(1, "#7a5a9a"); g.fillStyle = a; g.fillRect(0, 0, 320, 240);
      g.save(); g.translate(150, 80); g.rotate(-.42); for (i = 0; i < 170; i++) { circ((r() - .5) * 380, (r() + r() + r() - 1.5) * 44, .3 + r() * .5); fill("rgba(220,225,255," + (.12 + r() * .3) + ")"); } g.restore();
      for (i = 0; i < 80; i++) { circ(r() * 320, r() * 190, .35 + r() * .7); fill("rgba(255,250,225," + (.35 + r() * .55) + ")"); }
      var mx = 40 + day * 32, my = 36 + Math.abs(day - 3) * 5; circ(mx, my, 24); fill("rgba(255,240,190,.10)"); circ(mx, my, 15); fill("#ffefbf"); circ(mx + 5 - day * 1.6, my - 3, 13 - Math.abs(day - 3)); fill("rgba(42,47,120,.28)"); circ(mx - 4, my + 4, 2.6); fill("rgba(215,185,120,.45)");
      g.beginPath(); g.moveTo(0, 206); [[40, 176, 90, 204], [140, 182, 176, 200], [226, 168, 282, 206]].forEach(function (p) { g.quadraticCurveTo(p[0], p[1], p[2], p[3]); }); g.lineTo(320, 206); g.lineTo(320, 240); g.lineTo(0, 240); fill("#33306e"); for (i = 0; i < 24; i++) { var x = r() * 320, y = 200 + r() * 10; poly([x, y, x + 4, y - 11 - r() * 7, x + 8, y], 1); fill("#29275e"); }
      g.fillStyle = GRASS2; g.fillRect(0, 227, 320, 13); g.fillStyle = GRASS; for (i = 0; i < 110; i++) { x = i * 3; poly([x, 230, x + 1.4, 225.2 + r() * 1.6, x + 3, 230], 1); g.fill(); } g.fillRect(0, 229, 320, 1.4);
    }), 0, 0);
  }
  function house(i, ok) {      // 幅 17.6，地面 y=0
    if (i === 2 || i === 9) {
      if (!ok) { rubble(i); return; } poly([-7, 0, -5.6, -13, 5.6, -13, 7, 0], 1); fill("#e9e3ff"); line(INK, 1); rr(-7.4, -16.4, 14.8, 4.2, 1.4); fill("#8f9fe0"); line(INK, 1); rr(-2.6, -21, 5.2, 6, 2); fill("#5a69b8"); line(INK, .9); g.fillStyle = "#ffd977"; g.beginPath(); g.moveTo(-2.4, 0); g.lineTo(-2.4, -5); g.arc(0, -5, 2.4, Math.PI, 0); g.lineTo(2.4, 0); g.fill(); line(INK, .8); return;
    }
    if (!ok) { rubble(i); return; } var c = ROOF[i], s = i % 3;
    g.fillStyle = "#c98f62"; g.fillRect(3.4, -17.4, 2.6, 5); g.strokeStyle = INK; g.lineWidth = .8; g.strokeRect(3.4, -17.4, 2.6, 5); g.fillStyle = "#ffe9c9"; g.fillRect(-6.2, -9, 12.4, 9); g.strokeRect(-6.2, -9, 12.4, 9);
    if (s === 0) { g.beginPath(); g.moveTo(-8, -8.4); g.bezierCurveTo(-7, -19, 7, -19, 8, -8.4); g.closePath(); } else if (s === 1) poly([-8.4, -8.4, 0, -17.4, 8.4, -8.4], 1); else poly([-8.2, -8.4, -5, -15.4, 5, -15.4, 8.2, -8.4], 1); fill(c); line(INK, 1); g.fillStyle = "rgba(255,255,255,.28)"; g.fillRect(-4.4, -13, 5, 1);
    g.fillStyle = "#ffd45e"; rr(-4.6, -6.6, 3.4, 3.4, .6); g.fill(); line(INK, .6); rr(1.1, -6.2, 3.4, 6.2, .8); fill("#8a5a3c"); line(INK, .6);
  }
  function rubble(i) { var r = rng(i * 77 + 9); poly([-7.6, 0, -5, -4, -2, -2.4, .6, -5.8, 3, -2.8, 5.6, -3.8, 7.8, 0], 1); fill("#5b5478"); line(INK, 1); for (var k = 0; k < 4; k++) { g.save(); g.translate(-5 + r() * 10, -2.2); g.rotate(r() * 3); g.fillStyle = ["#a99", "#7d76a4", "#c58f6a"][k % 3]; g.fillRect(-1.6, -.8, 3.2, 1.6); g.restore(); } }
  function town(t, thr) {
    for (var i = 0; i < 12; i++) { var x = (HX[i] * 8 + 8) * K, ok = A("houses", i) > 0; put(spr("h" + i + ok, 22, 26, function () { g.translate(11, 24.6); house(i, ok); }), x - 11, 229 - 24.6);
      if (thr && thr[i] !== undefined && ok) { var u = Math.max(0, Math.min(1, thr[i] / 420)); circ(x, 199, 4.6); fill("rgba(11,16,48,.75)"); g.beginPath(); g.arc(x, 199, 4.6, -1.57, -1.57 + 6.283 * u); line(u < .3 ? RED : GOLD, 1.7); txt("!", x, 199.4, 6.4, u < .3 ? RED : GOLD); }
      if (fell[i] && t - fell[i] < 2.4) { var a = (t - fell[i]) / 2.4; for (var k = 0; k < 3; k++) { circ(x + Math.sin(k * 2 + a * 3) * 4, 222 - a * 26 - k * 5, 3 + a * 5); fill("rgba(150,145,180," + .3 * (1 - a) + ")"); } } }
    for (i = 0; i < 2; i++) { var n = A("silo", i), X = SX[i] * K, w = 40; rr(X - w / 2, 229.5, w, 10, 3); fill(INK); for (k = 0; k < Math.min(20, n); k++) { g.fillStyle = n < 4 ? RED : GOLD; g.fillRect(X - w / 2 + 14 + (k % 10) * 2.4, 231.2 + (k / 10 | 0) * 3.9, 1.6, 3); } txt(String(n), X - w / 2 + 7, 235, 8.4, n < 4 ? RED : CREAM); }
  }
  function rocket(m, t) {      // 落ちてくる物
    var x = m.x * K, y = m.y * K, big = m.t === 1;
    if (m.t === 2) { g.save(); g.translate(x, y - 2 + Math.sin(t * 2 + m.i)); poly([0, 2, -3, 9, 3, 9]); line("#d8d2ff", .7); g.beginPath(); g.ellipse(0, -3, 6, 7, 0, 0, 7); fill("#ff8a5c"); line(INK, 1); g.beginPath(); g.ellipse(-2, -5.4, 1.4, 2.4, .4, 0, 7); fill("rgba(255,255,255,.65)"); rr(-3.6, 8, 7.2, 5.4, 1); fill("#b98050"); line(INK, .9); g.restore(); return; }
    var L = Math.hypot(m.vx, m.vy) || 1, ux = m.vx / L, uy = m.vy / L, len = Math.min(52, (m.y - 6) * K); var gr = g.createLinearGradient(x, y, x - ux * len, y - uy * len); gr.addColorStop(0, "rgba(255,170,120,.55)"); gr.addColorStop(1, "rgba(190,180,255,0)"); poly([x - uy * 1.8, y + ux * 1.8, x - ux * len, y - uy * len, x + uy * 1.8, y - ux * 1.8], 1); fill(gr);
    g.save(); g.translate(x, y); g.rotate(Math.atan2(uy, ux)); if (big) g.scale(1.45, 1.45); poly([-4, -2.2, 2, -2.2, 5.4, 0, 2, 2.2, -4, 2.2], 1); fill(big ? "#c79bff" : "#ff9a55"); line(INK, .9); poly([-3, -2, -6, -3.8, -5, 0, -6, 3.8, -3, 2], 1); fill(big ? "#7d55c8" : "#cf4f3a"); line(INK, .7); g.restore();
  }
  function boom(i) {      // 花火．ゆっくり開いて，ゆっくり消える（点滅させない）
    var a = A("et", i); if (a >= 128 || a > 27) return; a = Math.min(27, a + Math.min(2, (now() - upT) * 30)); var x = A("ex", i) * K, y = A("ey", i) * K, p = a / 27, R = 12.5 * K * Math.min(1, .35 + a / 13 * .75), al = p > .6 ? .3 + .7 * (1 - p) / .4 : 1, c = FC[(A("ex", i) + i) % 8], k, j;
    g.globalAlpha = .26 * al; circ(x, y, R); fill(c); g.globalAlpha = .9 * al; for (j = 0; j < 2; j++) for (k = 0; k < (j ? 7 : 12); k++) { var an = k * 6.283 / (j ? 7 : 12) + i + j * .4, u = R * (j ? .5 : 1), s = u * .42; g.beginPath(); g.moveTo(x + Math.cos(an) * s, y + Math.sin(an) * s); g.lineTo(x + Math.cos(an) * (u - 1.4), y + Math.sin(an) * (u - 1.4) + p * p * 2); line(c, j ? .8 : 1.1); circ(x + Math.cos(an) * u, y + Math.sin(an) * u + p * p * 3, j ? 1 : 1.35); fill(j ? "#fff" : c); } g.globalAlpha = 1;
  }
  function panel(x, y, w, h) { rr(x, y, w, h, 5); fill(PANEL); line(LINE, 1); }
  function btn(id, x, y, w, h, s, o) { o = o || {}; var p = press0 && press0[0] === id && now() - press0[1] < .14 ? 1.4 : 0; rr(x, y + 2.2, w, h, 5); fill(INK); rr(x, y + p, w, h, 5); fill(o.on ? GOLD : o.c || "#e7ecff"); line(INK, 1.1); rr(x + 1.6, y + 1.5 + p, w - 3.2, 2.4, 1.2); fill("rgba(255,255,255,.5)"); if (o.icon) { g.save(); g.translate(x + w / 2, y + 11 + p); o.icon(); g.restore(); } if (s) txt(s, x + w / 2, o.icon ? y + h - 6 + p : y + h / 2 + p + .5, o.z || 11, INK, "center", w - 4); hot(id, x - 1, y - 1, w + 2, h + 4); }
  function credit() { txt("原作：Damian Yerrick　下画面：フタガメン", 4, 5, 6, "rgba(220,228,255,.85)", "left", 150); }
  function side(t) {
    g.fillStyle = "#121a48"; g.fillRect(282, 0, 38, 240); g.fillStyle = LINE; g.fillRect(281.6, 0, 1, 240); var d = V("day"), h = V("hour"), i, n = V("left");
    circ(301, 19, 14); fill(PANEL); line(d % 7 === 0 ? RED : GOLD, 1.5); txt(DAY[d % 7], 301, 19.5, DS.lang === "ja" ? 15 : 10.5, CREAM, "center", 25); for (i = 0; i < 5; i++) { circ(289 + i * 6, 40, 2.2); fill(i < h ? GOLD : i === h ? "#fff" : "#34407e"); } txt(h + 1 + "時", 301, 51, 10, CREAM, "center", 34);
    txt("のこり", 301, 66, 7.5, SKYC, "center", 34); g.save(); g.translate(301, 79); g.rotate(1.57); poly([-5, -2.8, 2, -2.8, 6, 0, 2, 2.8, -5, 2.8], 1); fill("#ff9a55"); line(INK, .9); g.restore(); var fl = foes().length; txt(String(n + fl), 301, 94, 14, n + fl < 5 ? "#c8f07a" : CREAM); txt("得点", 301, 109, 7.5, SKYC, "center", 34); txt(score(), 301, 120, 9.5, CREAM, "center", 35);
    btn("guide", 285, 132, 32, 40, "ねらい", { on: guide, z: 7.6, icon: function () { circ(0, 2, 6.4); line(INK, 1.5); circ(0, 2, 1.8); fill(INK); } }); btn("start", 285, 180, 32, 40, "休む", { z: 8.5, icon: function () { g.fillStyle = INK; g.fillRect(-4.4, -4, 3.2, 11); g.fillRect(1.2, -4, 3.2, 11); } });
  }
  function score() { var s = V("s100") * 100 + V("s1"); return String(s * 100); }
  function field(t) {
    var F = foes(), thr = {}, i; sky(V("day")); F.forEach(function (m) { var h = m.t === 2 ? m.h : -1; if (h < 0) for (h = 11; h > 0 && Math.floor(m.ix / 8) < HX[h]; h--); if (thr[h] === undefined || m.eta < thr[h]) thr[h] = m.eta; });
    F.forEach(function (m) { if (m.t === 2) { g.setLineDash([2, 4]); poly([m.x * K + 8, m.y * K, m.ix * K, m.y * K]); line("rgba(255,190,150,.45)", .8); g.setLineDash([]); return; } var ey = m.t === 1 && m.y < 72 ? 72 : 200, f = (ey - m.y) / (m.vy || 1); g.setLineDash([2.4, 4]); poly([m.x * K, m.y * K, (m.x + m.vx * f) * K, ey * K]); line(m.t === 1 ? "rgba(200,160,255,.55)" : "rgba(255,180,140,.42)", .9); g.setLineDash([]); if (m.t === 1 && m.y < 72) { var sx = (m.x + m.vx * f) * K, sy = ey * K; poly([sx - 5, sy + 6, sx, sy, sx + 5, sy + 6]); line("rgba(200,160,255,.8)", 1.1); } });
    town(t, thr); for (i = 0; i < 4; i++) { if (!A("my", i)) continue; var v = vel(i), e = active() ? Math.min(4, (now() - upT) * 60) : 0, x = (A("mx", i) + v[0] * e) * K, y = (A("my", i) + v[1] * e) * K, s = i & 1, dx = A("mtgt", i) * K, dy = A("dsty", i) * K; poly([SX[s] * K, 206, x, y]); line("rgba(255,240,190,.32)", 1.3); poly([x, y, dx, dy]); g.setLineDash([1.5, 3]); line("rgba(255,240,190,.4)", .8); g.setLineDash([]); circ(dx, dy, 4); line(CREAM, 1); circ(x, y, 2.2); fill(CREAM); circ(x, y, 4.4); fill("rgba(255,230,160,.25)"); }
    F.forEach(function (m) { rocket(m, t); }); for (i = 0; i < 8; i++) boom(i);
    if (guide && V("st") === 2) F.forEach(function (m) { var a = aim(m); if (!a) return; var X = a[0] * K, Y = a[1] * K; circ(X, Y, 8.4); line("rgba(11,16,48,.55)", 2.6); circ(X, Y, 8.4); line(m.eta < 130 ? RED : "#c8f07a", 1.2); circ(X, Y, 1.1); fill(m.eta < 130 ? RED : "#c8f07a"); });
    taps = taps.filter(function (p) { return t - p.t < .5 && t >= p.t; }); taps.forEach(function (p) { var a = (t - p.t) / .5; circ(p.x * K, p.y * K, 5 + a * 8); line("rgba(255,255,255," + .5 * (1 - a) + ")", 1.2); });
    if (V("st") === 2) { x = A("cx", 0) * K; y = A("cy", 0) * K; poly([x - 7, y, x - 2.4, y]); line(SKYC, 1.6); poly([x + 7, y, x + 2.4, y]); line(SKYC, 1.6); poly([x, y - 7, x, y - 2.4]); line(SKYC, 1.6); poly([x, y + 7, x, y + 2.4]); line(SKYC, 1.6); }
    side(t);
  }
  function bubble(t) { var a = t - noteT; if (a > 2.2 || a < 0) return; g.globalAlpha = Math.min(1, (2.2 - a) * 3); g.font = "bold 10.5" + FACE; var w = Math.min(250, g.measureText(DS.tr(note)).width + 24); rr(141 - w / 2, 180, w, 18, 9); fill("rgba(11,16,48,.92)"); line(GOLD, 1); txt(note, 141, 189.5, 10.5, CREAM, "center", w - 12); g.globalAlpha = 1; }
  function banner(a, b, c) { rr(34, 66, 214, b ? 62 : 42, 10); fill("rgba(11,16,48,.9)"); line(c, 1.8); txt(a, 141, 88, 20, c, "center", 196); if (b) txt(b, 141, 113, 10.5, CREAM, "center", 200); }
  function count() { var n = 0; for (var i = 0; i < 12; i++) if (i !== 2 && i !== 9 && A("houses", i)) n++; return n; }
  function scenePlay(t) {
    field(t); var s = V("st"); if (paused()) { rr(34, 40, 214, 128, 10); fill("rgba(11,16,48,.93)"); line(GOLD, 1.8); txt("ひと休み", 141, 62, 19, CREAM, "center", 190); btn("start", 76, 84, 130, 30, "つづける", { on: 1, z: 14 }); if (V("pr") === 1) btn("quit", 76, 126, 130, 26, "練習の選択へ", { z: 11 }); else txt("上の画面の START でも つづく", 141, 142, 9.5, SKYC, "center", 190); return; }
    if (s === 3) banner(count() ? "町を 守りきった" : "町が…", "のこった家 " + count() + "けん　のこった弾 " + (A("silo", 0) + A("silo", 1)), GOLD); if (s === 4) banner("発射台を なおしました", 0, "#c8f07a"); if (s === 6 && V("tip") === 4) banner("家が 1けん 建ちなおった", 0, "#c8f07a"); if (s === 7) banner("町は 眠りについた", "おつかれさま．また 守りに来てください", RED);
    if (s === 2 && V("day") === 0 && V("hour") === 0 && V("tipt") > 0) { rr(24, 52, 234, 44, 9); fill("rgba(11,16,48,.88)"); line(LINE, 1.2); txt("空にさわると 花火が上がる", 141, 65, 12.5, CREAM, "center", 220); txt(guide ? "輪の所にさわると ちょうど当たる" : "落ちてくる先を ねらおう", 141, 83, 10, "#c8f07a", "center", 220); }
    bubble(t); credit();
  }
  function sceneTitle(t, warn) {
    sky(3); var i; [[70, 70, 0, 0], [236, 58, 3, 1.4], [160, 40, 5, 2.6]].forEach(function (f) { var a = (t * .22 + f[3] / 4) % 1, al = Math.sin(a * 3.14), R = 12 + a * 20, k; g.globalAlpha = al * .8; for (k = 0; k < 16; k++) { var an = k * .3927; poly([f[0] + Math.cos(an) * R * .4, f[1] + Math.sin(an) * R * .4, f[0] + Math.cos(an) * R, f[1] + Math.sin(an) * R + a * a * 6]); line(FC[f[2]], 1.1); circ(f[0] + Math.cos(an) * R, f[1] + Math.sin(an) * R + a * a * 6, 1.6); fill(k & 1 ? "#fff" : FC[f[2]]); } g.globalAlpha = 1; });
    for (i = 0; i < 12; i++) { g.save(); g.translate(20 + i * 25.4, 230); g.scale(1.35, 1.35); house(i, true); g.restore(); }
    txt("THWAITE", 160, 76, 32, CREAM, "center", 280, INK); txt("夜空の見張り台", 160, 101, 12, GOLD, "center", 280, INK);
    if (warn) { rr(24, 116, 272, 50, 9); fill("rgba(11,16,48,.92)"); line(GOLD, 1.4); para("上の画面には 点滅する表現があります．光の点滅で 体調が悪くなったことのある方は 遊ばないでください", 34, 128, 252, 9.4, CREAM, 13.4); btn("start", 96, 174, 128, 26, "はじめる", { on: 1, z: 13 }); }
    else { btn("np:1", 20, 122, 134, 34, "町を守る（1人）", { on: 1, z: 12.5 }); btn("np:3", 166, 122, 134, 34, "練習（夜を選ぶ）", { z: 11.5 }); btn("np:2", 20, 164, 134, 24, "2人で（上の画面）", { z: 10 }); if (rec) txt("いちばん高い得点 " + rec * 100, 233, 176, 10, CREAM, "center", 136, INK); }
    credit();
  }
  function sceneTalk(t) {
    sky(V("day")); put(spr("dawn", 320, 240, function () { var a = g.createLinearGradient(0, 0, 0, 228); a.addColorStop(0, "rgba(120,170,255,.75)"); a.addColorStop(1, "rgba(255,214,170,.8)"); g.fillStyle = a; g.fillRect(0, 0, 320, 227); [[60, 40], [170, 26], [262, 52]].forEach(function (p) { for (var k = 0; k < 5; k++) { circ(p[0] + (k - 2) * 11, p[1] + Math.abs(k - 2) * 3, 11 - Math.abs(k - 2) * 2.4); fill("rgba(255,255,255,.85)"); } }); }), 0, 0);
    for (var i = 0; i < 12; i++) { g.save(); g.translate(20 + i * 25.4, 230); g.scale(1.35, 1.35); house(i, A("houses", i) > 0 || V("houses", []).length < 12); g.restore(); }
    rr(40, 70, 240, 60, 14); fill("rgba(255,255,255,.95)"); line(INK, 1.5); poly([120, 129, 112, 146, 136, 129], 1); fill("#fff"); txt("町の人が 話しています", 160, 88, 14, INK, "center", 220); txt("お話は 上の画面で（英語）", 160, 109, 10.5, "#4a558f", "center", 220); btn("talk", 58, 152, 128, 32, "つぎへ", { on: 1, z: 14 }); btn("start", 196, 152, 66, 32, "とばす", { z: 11 }); hot("talk", 0, 0, 320, 140); credit();
  }
  function scenePractice(t) {
    sky(5); panel(14, 14, 292, 196); txt("練習する夜を えらぶ", 160, 30, 15, CREAM, "center", 260); var i, d = V("day"), h = V("hour"), s = V("side"); txt("曜日", 44, 57, 10, SKYC, "center", 44); for (i = 0; i < 7; i++) btn("day:" + i, 70 + i * 33, 46, 29, 22, DAY[i], { on: d === i, z: 11 });
    txt("時刻", 44, 89, 10, SKYC, "center", 44); for (i = 0; i < 5; i++) btn("hour:" + i, 70 + i * 47, 78, 42, 22, i + 1 + "時", { on: h === i, z: 11 }); txt("発射台", 44, 121, 10, SKYC, "center", 50); ["左だけ", "右だけ", "両方", "2人"].forEach(function (n, i) { btn("side:" + i, 70 + i * 58, 110, 53, 22, n, { on: s === i, z: 10.5 }); });
    txt("この夜に来る数　" + V("left"), 160, 149, 11.5, GOLD, "center", 260); btn("back", 40, 166, 92, 30, "題名へ", { z: 12 }); btn("start", 146, 166, 136, 30, "この夜を守る", { on: 1, z: 13 }); credit();
  }
  function sceneWait(t) { sky(3); for (var i = 0; i < 12; i++) { g.save(); g.translate(20 + i * 25.4, 230); g.scale(1.35, 1.35); house(i, true); g.restore(); } txt("夜の したくを しています", 160, 110, 14, CREAM, "center", 260, INK); credit(); }

  function draw(g_) { g = g_; hits = []; var t = now(), s = scene(); pump(); if (s === "play") scenePlay(t); else if (s === "notice") sceneTitle(t, true); else if (s === "title") sceneTitle(t); else if (s === "talk") sceneTalk(t); else if (s === "practice") scenePractice(t); else sceneWait(t); }
  function update(v, first) {
    var t = now(), s = scene(), i; if (first) { q = []; houseP = null; sent = [[], []]; fell = {}; } upT = t;
    if (s === "play") { var h = V("houses", []); if (houseP) for (i = 0; i < 12; i++) if (houseP[i] && !h[i]) { fell[i] = t; DS.buzz(120); } houseP = h.slice(); if (!V("pr")) { var sc = V("s100") * 100 + V("s1"); if (V("st") === 7 && sc > rec) { rec = sc; DS.save("tw.rec", rec); } } } else houseP = null;
    if (s !== lastS) { sceneT = t; lastS = s; } pump();
  }
  function pos(e) { var c = document.getElementById("c"), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function init() {
    guide = !!DS.load("tw.guide", 1); rec = DS.load("tw.rec", 0); if (!window.addEventListener || !window.PointerEvent) return; real = true;
    addEventListener("pointerdown", function (e) { var p = pos(e); down(p[0], p[1]); e.preventDefault(); }, { passive: false });
    if (DS.q.get("script") || DS.q.get("mock") || DS.q.get("data")) return; (function loop() { DS.redraw(); setTimeout(loop, 33); })();
  }
  function tap(id, x, y) { if (real && !DS.q.get("script") && !DS.q.get("data")) return; down(x, y); }
  DS.st = function () { return { s: scene(), act: active(), paused: paused(), q: q.length, free: [free(0), free(1)], aims: scene() === "play" ? foes().map(function (m) { var a = aim(m); return { i: m.i, t: m.t, eta: m.eta, h: m.h, aim: a }; }) : [], note: note, guide: guide }; };
  DS.start({ w: 320, h: 240, init: init, update: update, draw: draw, tap: tap });
})();
