/* 奈落の裏方・裏方の仕事場．GPL-3.0-or-later
 * 舞台の下（奈落）と裏の断面図．せりは引き上げ，盆は棒を回し，明かりはすべらせ，雪籠はゆすり，太鼓とツケは打つ．
 * 本体へ書くのは $06A0〜$06AF だけ．せりの高さなどは「いまの望みの値」なので，届く順が前後しても食い違わない． */
(function () {
  "use strict";
  var INK = "#1b1210", WD = "#5b3822", WM = "#80502d", WL = "#a9713f", RED = "#c1381f", RDK = "#8c2415", CR = "#f4e3ba", GOLD = "#e0a02c", IND = "#27406b", PIT = "#1a1110", PINK = "#e79a84";
  var ACT = ["雪の辻", "渦潮の鐘", "狐の嫁入り", "からくり城", "月の迎え舟", "奈落の主"], SKY = [["#0b1430", "#1d3f7c", "#dbe9f6"], ["#0c3b52", "#1f7f8d", "#cfeee6"], ["#1c1030", "#4a2566", "#e8c46a"], ["#3a1410", "#a2481f", "#efc06a"], ["#101a45", "#4b59a8", "#f1edcf"], ["#1a0606", "#7a1712", "#f0b03c"]];
  var TOOL = ["", "せり", "回り舞台", "明かり", "雪籠", "ツケ", "太鼓", "宙乗りの綱"], RANK = ["まずまず", "なかなか", "上々", "大入り"], SH = ["", "よっ！", "待ってた！", "奈落屋！", "あははは", "しーん…"];
  var FL = 52, CX = [70, 160, 250], K = .34, g, bg = null, bgS = 0, T = 0, real = false;
  var ptr = {}, want = [255, 255, 255], lastLrs = -1, bonV = 0, bonOn = 0, bonT = 0, bonLock = false, bonAng = 0, lastSide = -1, wire = 255, wireT = 0;
  var ts = 0, dr = 0, sn = 0, tsT = -9, drT = -9, snE = 0, snT = 0, shk = 0, shD = 0, beat = 0, beatC = 0, rec = {}, lastClr = -1, lastRs = -1, lastCs = -1, lastCall = -1, lastShs = -1, lastLaf = -1, lastHits = -1;
  var fx = [], note = "", noteT = 0, noteC = CR, callT = -9, res = 0, resT = -9, resTool = 0, laughT = -9, sh = 0, shT = -9, vh = [0, 0, 0], vv = [0, 0, 0], pv = [0, 0, 0], cueTool = 0, cueP = 0, cueAt = -9, prevSt = 0, devLang = "ja", askT = 0, vbon = 0, vlx = 128, hitsT = -9;
  var now = function () { return Date.now() / 1000; };
  function V(k) { var v = DS.V[k]; return v === undefined ? 0 : v; }
  function ok() { return V("sig0") === 78 && V("sig1") === 82 && V("sig2") === 75 && V("sig3") === 49; }
  function has(t) { return !!(V("tools") >> (t - 1) & 1); }
  function sgn(v) { return v > 127 ? v - 256 : v; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- 描く道具 ----------
  function P(p, close) { g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); }
  function C(x, y, r, ry) { g.beginPath(); if (ry) g.ellipse(x, y, r, ry, 0, 0, 7); else g.arc(x, y, r, 0, 7); }
  function RR(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
  function fs(f, s, w) { if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = w || 1; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); } }
  function box(x, y, w, h, f, s, lw) { g.fillStyle = f; g.fillRect(x, y, w, h); if (s) { g.strokeStyle = s; g.lineWidth = lw || 1; g.strokeRect(x, y, w, h); } }
  function txt(s, x, y, z, c, al, o, mx) {      // 太い字．o=縁
    s = DS.tr(s); g.font = "900 " + z + "px 'Hiragino Mincho ProN','Noto Serif CJK JP','Noto Serif JP','Hiragino Kaku Gothic ProN','Noto Sans CJK JP',serif"; g.textBaseline = "middle"; g.textAlign = al || "center";
    var lim = al === "left" ? 316 - x : 2 * Math.min(x, 320 - x) - 4; if (lim < 12) lim = 240; if (mx) lim = mx; if (o) { g.lineJoin = "round"; g.lineWidth = z / 3.6; g.strokeStyle = o; g.strokeText(s, x, y, lim); } g.fillStyle = c; g.fillText(s, x, y, lim); g.textAlign = "left";
  }
  function wood(x, y, w, h, c, r, vert) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = c; g.fillRect(x, y, w, h);
    var n = (vert ? w : h) / 1.7; for (var i = 0; i < n; i++) { g.strokeStyle = r() < .55 ? "rgba(20,8,4,.22)" : "rgba(235,180,120,.12)"; g.lineWidth = .3 + r() * .6; var a = r() * (vert ? w : h), b = r() * 3 - 1.5; g.beginPath(); if (vert) { g.moveTo(x + a, y); g.quadraticCurveTo(x + a + b * 2, y + h / 2, x + a + b, y + h); } else { g.moveTo(x, y + a); g.quadraticCurveTo(x + w / 2, y + a + b * 2, x + w, y + a + b); } g.stroke(); }
    g.restore(); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(x, y, w, h);
  }
  function rope(x0, y0, x1, y1, w, ph) {
    g.strokeStyle = INK; g.lineWidth = w + 1.2; P([x0, y0, x1, y1]); g.stroke(); g.strokeStyle = "#d7b679"; g.lineWidth = w; g.stroke();
    var L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; g.strokeStyle = "rgba(90,50,20,.75)"; g.lineWidth = .55; g.beginPath(); for (var d = ((ph || 0) % 3 + 3) % 3; d < L; d += 3) { var x = x0 + ux * d, y = y0 + uy * d; g.moveTo(x - uy * w / 2 - ux, y + ux * w / 2 - uy); g.lineTo(x + uy * w / 2 + ux, y - ux * w / 2 + uy); } g.stroke();
  }
  function gear(x, y, r, n, a, c) {
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); for (var i = 0; i < n; i++) { var t = i * 6.2832 / n, w = 6.2832 / n / 4; g.lineTo(Math.cos(t - w) * r, Math.sin(t - w) * r); g.lineTo(Math.cos(t - w * .7) * (r + 3), Math.sin(t - w * .7) * (r + 3)); g.lineTo(Math.cos(t + w * .7) * (r + 3), Math.sin(t + w * .7) * (r + 3)); g.lineTo(Math.cos(t + w) * r, Math.sin(t + w) * r); } g.closePath(); fs(c || WL, INK, 1);
    C(0, 0, r * .68); fs(WD, INK, .8); g.strokeStyle = c || WL; g.lineWidth = r * .2; for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(Math.cos(i * 1.047) * r * .7, Math.sin(i * 1.047) * r * .7); g.lineTo(-Math.cos(i * 1.047) * r * .7, -Math.sin(i * 1.047) * r * .7); g.stroke(); } C(0, 0, r * .2); fs(GOLD, INK, .7); g.restore();
  }
  // 黒衣ねずみ．o: d=向き(1/-1) p=姿 t=動き
  function mouse(x, y, s, o) {
    o = o || {}; var p = o.p || "idle", t = o.t === undefined ? T * 6 : o.t, b = p === "dance" ? Math.abs(Math.sin(t * 1.6)) * 4 : p === "sleep" ? 0 : Math.sin(t) * .6;
    g.save(); g.translate(x, y - b * s); g.scale((o.d || 1) * s, s); if (p === "push" || p === "pull") g.rotate(p === "push" ? .22 : -.28);
    g.strokeStyle = PINK; g.lineWidth = 1.2; g.lineCap = "round"; g.beginPath(); g.moveTo(-5, -2); g.quadraticCurveTo(-12, -1 + Math.sin(t) * 2, -11, -8); g.stroke();                     // しっぽ
    g.strokeStyle = INK; g.lineWidth = 2.6; var w = p === "idle" || p === "sleep" ? 0 : Math.sin(t * 1.6) * 2.6; P([-2, -3, -3 - w, 0]); g.stroke(); P([3, -3, 3 + w, 0]); g.stroke();
    g.beginPath(); g.moveTo(-6, -2); g.quadraticCurveTo(-7.5, -11, 0, -12.5); g.quadraticCurveTo(7.5, -11, 6, -2); g.quadraticCurveTo(0, .5, -6, -2); fs("#241a1c", INK, .6); g.strokeStyle = "#6b5a5c"; g.lineWidth = .5; P([-3.4, -4, -2.4, -9]); g.stroke();
    var up = p === "dance" || p === "panic" ? -15 : p === "pull" ? -13 : -8, ax = p === "push" || p === "pull" ? 9 : 6; g.strokeStyle = "#241a1c"; g.lineWidth = 2.4; P([3, -8, ax, up + Math.sin(t * 2) * (p === "panic" ? 2 : .5)]); g.stroke(); if (p === "dance" || p === "panic") { P([-3, -8, -7, up - Math.sin(t * 2)]); g.stroke(); C(-7, up, 1.3); fs(PINK); } C(ax, up, 1.4); fs(PINK);
    g.translate(1, -14); [[-4.6, -5.4], [4.4, -5.6]].forEach(function (e) { C(e[0], e[1], 3.4); fs("#241a1c", INK, .6); C(e[0], e[1], 1.9); fs(PINK); });
    C(0, 0, 6.8, 6); fs("#241a1c", INK, .6); C(1, .8, 5, 4.2); fs(CR); g.fillStyle = "#241a1c"; g.fillRect(-4.2, -4.4, 10, 2.2);
    if (p === "sleep") { g.strokeStyle = INK; g.lineWidth = .8; P([-1.5, .4, .3, .8]); g.stroke(); P([2.8, .8, 4.4, .4]); g.stroke(); } else { C(-.6, .2, p === "panic" ? 1.2 : .9); fs(INK); C(3.4, .2, p === "panic" ? 1.2 : .9); fs(INK); }
    C(1.8, 2.2, .9); fs(RED); g.strokeStyle = INK; g.lineWidth = .35; P([4, 2.2, 8, 1.4]); g.stroke(); P([4, 2.8, 8, 3.2]); g.stroke(); P([-1, 2.6, -4.6, 2.2]); g.stroke(); g.restore();
    if (p === "sleep") txt("z", x + 9 * s, y - 20 * s - Math.sin(T * 2) * 2, 6 * s, "rgba(244,227,186,.7)");
  }
  function candle(x, y, s) { var f = Math.sin(T * 9 + x) * .7 + Math.sin(T * 23 + x * 3) * .4; g.fillStyle = CR; g.fillRect(x - 1.8 * s, y - 8 * s, 3.6 * s, 8 * s); g.strokeStyle = INK; g.lineWidth = .6; g.strokeRect(x - 1.8 * s, y - 8 * s, 3.6 * s, 8 * s); g.beginPath(); g.moveTo(x - 2 * s, y - 9 * s); g.quadraticCurveTo(x - 2.6 * s, y - 13 * s, x + f * .6, y - 17 * s - f); g.quadraticCurveTo(x + 2.8 * s, y - 13 * s, x + 2 * s, y - 9 * s); g.closePath(); fs("#f7a62b", RED, .6); C(x, y - 10.4 * s, 1.1 * s, 2 * s); fs("#fff3c4"); }
  function glow(x, y, r, a) { var q = g.createRadialGradient(x, y, 0, x, y, r); q && q.addColorStop && (q.addColorStop(0, "rgba(255,186,84," + a + ")"), q.addColorStop(1, "rgba(255,150,50,0)")); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // 掛け札（きっかけ）
  function fuda(x, y, s, sub, frac, w) {
    w = w || 74; var pop = 1 + Math.max(0, .35 - (T - cueAt)) * 1.2, b = Math.sin(T * 8) * .8; g.save(); g.translate(x, y + b); g.scale(pop, pop); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(-w / 2 + 2, -13, w, 30); box(-w / 2, -15, w, 30, CR, INK, 1.4); g.strokeStyle = RED; g.lineWidth = 1; g.strokeRect(-w / 2 + 2, -13, w - 4, 26); txt(s, 0, -4.4, 13, INK, "center", null, w - 9); txt(sub, 0, 6, 6.6, RED, "center", null, w - 9);
    g.fillStyle = "#cdb98a"; g.fillRect(-w / 2 + 5, 10.4, w - 10, 2.4); g.fillStyle = frac > .5 ? GOLD : RED; g.fillRect(-w / 2 + 5, 10.4, (w - 10) * frac, 2.4); g.fillStyle = INK; g.fillRect(-.4, 9.8, .8, 3.6); g.restore();
  }
  function ring(x, y, r, frac) { g.strokeStyle = "rgba(255,214,110," + (.35 + .3 * Math.sin(T * 10)) + ")"; g.lineWidth = 5; C(x, y, r + 3); g.stroke(); g.strokeStyle = frac > .5 ? GOLD : RED; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, r + 3, -1.5708, -1.5708 + 6.2832 * frac); g.stroke(); }

  // ---------- 動かない絵 ----------
  function drawBg(S) {
    var cv = document.createElement("canvas"); cv.width = 320 * S; cv.height = 240 * S; var old = g; g = cv.getContext("2d"); g.setTransform(S, 0, 0, S, 0, 0); var r = rng(41), i, x, y;
    g.fillStyle = PIT; g.fillRect(0, 0, 320, 240);
    for (i = 0; i < 9; i++) wood(0, FL + 8 + i * 13, 320, 13, i % 2 ? "#33211a" : "#2c1c17", r);      // 奥の板壁
    // 石垣と土間
    g.fillStyle = "#2b2320"; g.fillRect(0, 150, 320, 90); for (y = 0; y < 3; y++) for (x = -1; x < 11; x++) { var u = x * 32 + (y % 2) * 16 + r() * 4, q = 150 + y * 9; RR(u + 1, q + .6, 30, 8, 3); fs(["#4a3f3a", "#554842", "#40352f"][(r() * 3) | 0], INK, .8); }
    g.fillStyle = "#3b2c22"; g.fillRect(0, 176, 320, 64); for (i = 0; i < 260; i++) { g.fillStyle = r() < .5 ? "rgba(20,10,6,.35)" : "rgba(200,150,100,.12)"; g.fillRect(r() * 320, 177 + r() * 62, 1 + r() * 4, .7); }
    // 柱と梁
    [4, 107, 205, 308].forEach(function (x) { wood(x, FL + 4, 9, 128, WD, r, 1); g.fillStyle = "#4a3f3a"; RR(x - 3, 178, 15, 7, 2); fs("#6a5b52", INK, .8); }); wood(-2, 140, 324, 8, WD, r);
    [[12, 141, 36, 118], [104, 141, 84, 118], [216, 141, 238, 118], [306, 141, 284, 118]].forEach(function (p) { g.strokeStyle = INK; g.lineWidth = 6; P(p); g.stroke(); g.strokeStyle = WD; g.lineWidth = 4.4; g.stroke(); });
    // 貼り紙と小物
    g.save(); g.translate(120, 78); g.rotate(-.05); box(0, 0, 12, 26, CR, INK, .7); g.fillStyle = RED; g.fillRect(1.5, 2, 9, 4); g.fillStyle = INK; for (i = 0; i < 5; i++) g.fillRect(2.5 + i * 1.6, 8, .7, 10 + r() * 6); g.restore();
    g.save(); g.translate(192, 92); g.rotate(.06); box(0, 0, 11, 20, "#e6cf9b", INK, .7); C(5.5, 7, 3.4); fs(RED); g.fillStyle = INK; g.fillRect(2, 13, 7, .8); g.fillRect(2, 15.4, 5, .8); g.restore();
    g = old; bg = cv; bgS = S;
  }

  // ---------- 上：ちいさな舞台 ----------
  function stage() {
    var a = V("act") % 6, s = SKY[a], i, st = V("hst"); g.save(); g.beginPath(); g.rect(0, 0, 320, FL); g.clip();
    var q = g.createLinearGradient(0, 0, 0, FL); if (q && q.addColorStop) { q.addColorStop(0, s[0]); q.addColorStop(1, s[1]); } g.fillStyle = V("dark") > 2 ? "#0a0606" : q; g.fillRect(0, 0, 320, FL);
    if (V("dark") < 3) backdrop(a, s, V("side"));
    if (V("boss")) { g.globalAlpha = .96; var im = DS.img.boss; if (im) g.drawImage(im, 0, a * 52, 128, 52, sgn(V("bx")) * 1.25 + (V("side") && a === 3 ? 0 : 0), -8 + (V("bopen") ? 8 : 0) - (a === 5 ? 6 : 0), 320, 130 * .62); g.globalAlpha = 1; }
    // 明かり
    if (V("lx") && has(3)) { g.fillStyle = "rgba(255,226,140,.30)"; P([vlx * 1.25 - 5, 14, vlx * 1.25 + 5, 14, vlx * 1.25 + 34, FL, vlx * 1.25 - 34, FL], 1); g.fill(); }
    // せり（舞台に出た所）
    for (i = 0; i < 3; i++) if (vh[i] > .5 && !has(7)) { var h = vh[i] * K; box(CX[i] - 30, FL - h, 60, h, WM, INK, 1); g.fillStyle = CR; g.fillRect(CX[i] - 30, FL - h, 60, 2.4); g.fillStyle = "rgba(20,8,4,.4)"; for (var k = 1; k < 6; k++) g.fillRect(CX[i] - 30 + k * 10, FL - h + 3, .7, h); }
    var c = DS.img.cast;
    if (c) {
      for (i = 0; i < 6; i++) { var e = V("et" + i); if (e) { var x = V("ex" + i) * 1.25, y = FL; for (var j = 0; j < 3; j++) if (Math.abs(x - CX[j]) < 30) y = FL - vh[j] * K; var ez = has(7) ? .8 : .95; if (has(7)) y = FL - 8 - (i % 3) * 6; g.drawImage(c, ((e - 1) % 32) * 16, 96 + ((e - 1) >> 5) * 32, 16, 32, x - 8 * ez, y - 30.6 * ez, 16 * ez, 32 * ez); } }
      var f = st === 4 || st === 3 ? 4 : st === 2 ? 7 : st === 1 ? 3 : st >= 5 && st <= 7 ? 5 : has(7) ? 6 : V("hy") < 170 && V("hy") % 8 ? 2 : (T * 4 | 0) % 2; var hy = has(7) ? 24 + (V("hy") - 50) * .24 : FL - (176 - V("hy")) * K; if (has(7)) { rope(V("hx") * 1.25, 0, V("hx") * 1.25, hy - 30, 1.4, 0); } var hz = has(7) ? .66 : .8; g.drawImage(c, f * 64, V("form") ? 48 : 0, 64, 48, V("hx") * 1.25 - 28 * hz, hy - 47 * hz, 64 * hz, 48 * hz);
    }
    if (V("bon") > 0) { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(320 - V("bon") * 1.25, 0, 3, FL); }
    g.restore();
    // 一文字幕と床板
    for (i = 0; i < 20; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.quadraticCurveTo(i * 16 + 8, 11, i * 16 + 16, 0); fs(i % 2 ? RDK : RED, INK, .8); }
    box(-2, FL, 324, 8, WL, INK, 1.2); g.fillStyle = "rgba(40,18,8,.5)"; for (i = 0; i < 320; i += 20) g.fillRect(i, FL + 1, .8, 6); g.fillStyle = CR; g.fillRect(0, FL + .8, 320, 1.4);
  }
  function backdrop(a, s, sd) {
    var i, x; g.fillStyle = s[2];
    if (a === 0) { if (!sd) { C(230, 18, 9); g.fill(); g.fillStyle = "#0b1430"; for (i = 0; i < 3; i++) { P([84 + i * 48, FL - 12, 92 + i * 48, FL - 24, 124 + i * 48, FL - 24, 132 + i * 48, FL - 12], 1); g.fill(); g.fillRect(90 + i * 48, FL - 12, 36, 12); } } else { g.fillStyle = RDK; g.fillRect(70, 20, 180, 32); g.fillStyle = s[2]; P([50, 24, 90, 8, 230, 8, 270, 24], 1); g.fill(); } g.fillStyle = s[2]; g.fillRect(0, FL - 6, 320, 6); }
    else if (a === 1) for (i = 0; i < 3; i++) { g.strokeStyle = i ? "rgba(207,238,230,.7)" : s[2]; g.lineWidth = 1.4; g.beginPath(); for (x = 0; x <= 320; x += 4) g.lineTo(x, FL - 5 - i * 9 + Math.sin(x * .07 + T * (1.5 + i * .4) + i * 2) * 3); g.stroke(); }
    else if (a === 2) { for (i = 0; i < 9; i++) { x = i * 40 + 10; g.fillStyle = "#0e0818"; g.fillRect(x - 1, 12, 5, FL); C(x + 20, 24 + (i % 3) * 5, 3.4, 4.6); fs(i % 2 ? GOLD : RED, INK, .6); } }
    else if (a === 3) { for (i = 0; i < 6; i++) gear(28 + i * 54, 26 + (i % 2) * 14, 13, 10, T * (i % 2 ? .5 : -.5), "#7d3a18"); }
    else if (a === 4) { C(262, 24, 15); g.fill(); g.fillStyle = "rgba(241,237,207,.5)"; for (i = 0; i < 5; i++) { x = (i * 80 + 400 - T * 12 % 400) % 400 - 40; RR(x, 26 + i * 5 % 18, 50, 5, 2.5); g.fill(); } }
    else { g.fillStyle = "#3a0a08"; for (i = 0; i < 11; i++) { P([i * 32, FL, i * 32 + 16, 14 + Math.sin(T * 3 + i) * 5, i * 32 + 32, FL], 1); g.fill(); } }
  }

  // ---------- せり ----------
  function lifts(cq) {
    for (var i = 0; i < 3; i++) {
      var x = CX[i], h = vh[i], hy = 122 - h * 1.1, on = has(1), act = cq === 1 && ((V("cp") & 3) === i || (V("cp") & 3) === 3), held = ptrOn("lift", i), mv = Math.abs(vv[i]) > .4;
      g.globalAlpha = on ? 1 : .55; box(x - 31, FL + 8, 62, 88, "rgba(8,4,4,.55)", INK, 1);
      if (act) { g.fillStyle = "rgba(255,196,80," + (.16 + .1 * Math.sin(T * 9)) + ")"; g.fillRect(x - 31, FL + 8, 62, 88); }
      // 案内の柱，はしご
      [x - 29, x + 25].forEach(function (u) { box(u, FL + 8, 4, 88, WD, INK, .8); }); g.fillStyle = "rgba(20,8,4,.6)"; for (var k = 0; k < 9; k++) { g.fillRect(x - 28, FL + 13 + k * 9.5, 2, 1); g.fillRect(x + 26, FL + 13 + k * 9.5, 2, 1); }
      // 滑車と綱と重し
      var wy = 78 + h * 1.0; rope(x + 21, FL + 14, x + 21, wy, 1.8, h); rope(x - 21, FL + 14, x - 21, hy, 1.8, -h);
      gear(x + 17, FL + 15, 6, 8, h * .12, WL); gear(x - 17, FL + 15, 6, 8, h * .12, WL);
      P([x + 15, wy, x + 27, wy, x + 29, wy + 14, x + 13, wy + 14], 1); fs("#74675f", INK, 1); g.strokeStyle = "#a2948a"; g.lineWidth = .8; P([x + 16.5, wy + 2, x + 15, wy + 12]); g.stroke();
      // かご（舞台の床まで続く）
      var top = FL + 8, bot = hy - 5; if (bot > top) { box(x - 11, top, 5, bot - top, WM, INK, .8); box(x + 5, top, 5, bot - top, WM, INK, .8); g.strokeStyle = INK; g.lineWidth = 3.4; for (var z = bot - 4; z > top + 8; z -= 18) { P([x - 7, z, x + 7, z - 12]); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = WL; g.lineWidth = 2; g.stroke(); } }
      // 取っ手（朱塗り）
      if (held || act) glow(x, hy, 34, .5); RR(x - 24, hy - 6, 48, 12, 4); fs(held ? "#e85a34" : RED, INK, 1.4); g.fillStyle = "rgba(255,230,190,.5)"; g.fillRect(x - 20, hy - 4, 40, 1.6); [x - 18, x + 18].forEach(function (u) { C(u, hy, 2.4); fs(GOLD, INK, .8); }); txt(["下手", "中", "上手"][i], x, hy + .6, 8, CR);
      // 引くねずみ
      mouse(x - 21, 141, .82, { d: 1, p: !on ? "sleep" : mv ? "pull" : act && V("cr") * 2 < V("cn") ? "panic" : (T - resT < 1.2 && res && res < 3) ? "dance" : "idle", t: mv ? h * .4 : undefined });
      g.globalAlpha = 1;
      if (act) { var dn = V("cp") & 128; g.fillStyle = GOLD; for (k = 0; k < 3; k++) { var yy = hy + (dn ? 12 + k * 6 : -12 - k * 6) + (dn ? 1 : -1) * (T * 12 % 6); P([x - 7, yy + (dn ? 0 : 4), x, yy + (dn ? 4 : 0), x + 7, yy + (dn ? 0 : 4)]); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); } }
      if (T - callT < 1.4 && V("calll") === i) { ring(x, 100, 26 + Math.sin(T * 12) * 2, 1); txt("ここ！", x, 88, 13, CR, "center", RED); }
    }
  }
  // ---------- 宙乗りの巻き上げ ----------
  function winch(cq) {
    var x = 160, y = 104, act = cq === 7, w = wire === 255 ? cl(V("hy") - 60, 0, 100) : wire; box(60, FL + 8, 200, 88, "rgba(8,4,4,.5)", INK, 1); if (act) { g.fillStyle = "rgba(255,196,80," + (.14 + .08 * Math.sin(T * 9)) + ")"; g.fillRect(60, FL + 8, 200, 88); }
    rope(120, FL + 8, 120, y, 2.6, w); rope(200, FL + 8, 200, y, 2.6, -w); box(84, y - 11, 152, 22, WM, INK, 1.2); for (var k = 0; k < 18; k++) rope(108 + k * 6, y - 11, 111 + k * 6, y + 11, 3.2, w);
    gear(76, y, 19, 12, w * .09, WL); gear(244, y, 19, 12, -w * .09, WL); g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(278, 66, 14, 76); box(281, 66, 8, 76, WD, INK, .8); var ky = 70 + w * .68; RR(268, ky - 6, 34, 12, 5); fs(RED, INK, 1.4); txt("綱", 285, ky + .6, 9, CR);
    if (act) { ky = 70 + cl(V("cp") - 60, 0, 100) * .68; g.strokeStyle = GOLD; g.lineWidth = 2; RR(265, ky - 8, 40, 16, 6); g.stroke(); }
    mouse(100, 146, .9, { d: 1, p: "pull", t: w * .3 }); mouse(222, 146, .9, { d: -1, p: "pull", t: w * .3 }); txt("上下にすべらせて 綱を巻く", 150, 72, 8, CR, "center", INK);
  }
  // ---------- 盆 ----------
  var BX = 160, BY = 194, BRX = 66, BRY = 30;
  function bon(cq) {
    var on = has(2), act = cq === 2, a = bonAng, i, held = ptrOn("bon"), mv = V("bon") > 0 || held; g.globalAlpha = on ? 1 : .5;
    C(BX, BY + 9, BRX + 6, BRY + 5); fs("rgba(0,0,0,.45)"); C(BX, BY + 6, BRX, BRY); fs("#3f2718", INK, 1.2); C(BX, BY, BRX, BRY); fs(WM, INK, 1.4);
    g.save(); C(BX, BY, BRX - 1, BRY - 1); g.clip(); for (i = 0; i < 12; i++) { var t = a + i * .5236; g.strokeStyle = "rgba(30,12,6,.45)"; g.lineWidth = 1; P([BX, BY, BX + Math.cos(t) * BRX, BY + Math.sin(t) * BRY]); g.stroke(); } C(BX, BY, BRX * .74, BRY * .74); g.strokeStyle = "rgba(244,227,186,.35)"; g.lineWidth = 1.4; g.stroke(); g.restore();
    if (act || held) { g.strokeStyle = "rgba(255,205,90," + (.55 + .35 * Math.sin(T * 9)) + ")"; g.lineWidth = 3; C(BX, BY, BRX + 2, BRY + 2); g.stroke(); }
    // 進みぐあい
    var pr = V("bon") / 255; if (pr > 0) { g.strokeStyle = GOLD; g.lineWidth = 4; g.beginPath(); g.ellipse(BX, BY, BRX + 5, BRY + 5, 0, -1.5708, -1.5708 + 6.2832 * pr); g.stroke(); }
    // 棒 4 本とねずみ：奥から順に
    var L = []; for (i = 0; i < 4; i++) { var q = a + i * 1.5708; L.push({ a: q, x: BX + Math.cos(q) * BRX * .86, y: BY + Math.sin(q) * BRY * .86, i: i }); } L.sort(function (p, q) { return p.y - q.y; }); var mid = false;
    function post() { C(BX, BY - 2, 13, 6); fs(WD, INK, 1); box(BX - 13, BY - 20, 26, 18, WL); g.strokeStyle = INK; g.lineWidth = 1; P([BX - 13, BY - 20, BX - 13, BY - 2]); g.stroke(); P([BX + 13, BY - 20, BX + 13, BY - 2]); g.stroke(); for (var k = 0; k < 4; k++) rope(BX - 13, BY - 5 - k * 3, BX + 13, BY - 6.5 - k * 3, 2.2, a * 8); C(BX, BY - 20, 13, 6); fs(CR, INK, 1); txt(V("side") ? "裏" : "表", BX, BY - 20, 9, RED, "center", null, 19); }
    L.forEach(function (p) { if (!mid && p.y > BY) { post(); mid = true; } g.strokeStyle = INK; g.lineWidth = 6; P([BX + Math.cos(p.a) * 13, BY - 10 + Math.sin(p.a) * 5, p.x, p.y - 8]); g.stroke(); g.strokeStyle = RED; g.lineWidth = 4; g.stroke(); mouse(p.x, p.y + 2, .86, { d: Math.sin(p.a) > 0 ? -1 : 1, p: !on ? "sleep" : mv ? "push" : act && V("cr") * 2 < V("cn") ? "panic" : (T - resT < 1.2 && resTool === 2 && res < 3) ? "dance" : "idle", t: mv ? a * 9 : undefined }); }); if (!mid) post(); g.globalAlpha = 1;
    if (act && !held) { var t2 = T * 2.4 % 6.28; g.fillStyle = CR; g.save(); g.translate(BX + Math.cos(t2) * BRX * .9, BY + Math.sin(t2) * BRY * .9); C(0, 0, 5); fs("rgba(255,240,200,.85)", INK, 1); g.restore(); }
  }
  // ---------- 太鼓とツケ ----------
  function taiko(cq) {
    var x = 40, y = 196, on = has(6), act = cq === 6, k = Math.max(0, .18 - (T - drT)) / .18; g.globalAlpha = on ? 1 : .5; P([x - 30, y + 38, x - 20, y + 16, x + 20, y + 16, x + 30, y + 38]); g.strokeStyle = INK; g.lineWidth = 7; g.stroke(); g.strokeStyle = WM; g.lineWidth = 4.6; g.stroke();
    if (act) ring(x, y, 32, V("cr") / Math.max(1, V("cn"))); C(x, y, 32 + k * 2); fs(RDK, INK, 1.6); C(x, y, 27 + k * 2); fs(CR, INK, 1.2); for (var i = 0; i < 18; i++) { var a = i * .349; C(x + Math.cos(a) * 29.6, y + Math.sin(a) * 29.6, 1.5); fs(GOLD, INK, .5); }
    g.fillStyle = INK; for (i = 0; i < 3; i++) { g.save(); g.translate(x, y); g.rotate(i * 2.0944 + .3); C(0, -8.6, 5.8); g.fill(); g.beginPath(); var n, u; for (n = 0; n <= 12; n++) { u = -1.5708 + n / 12 * 2; g.lineTo(Math.cos(u) * 16, Math.sin(u) * 16); } for (n = 12; n >= 0; n--) { u = -1.5708 + n / 12 * 2; var q = 16 - 10 * Math.pow(1 - n / 12, .8); g.lineTo(Math.cos(u) * q, Math.sin(u) * q); } g.closePath(); g.fill(); g.restore(); }
    if (k > 0) { g.strokeStyle = "rgba(255,220,130," + k + ")"; g.lineWidth = 2; C(x, y, 34 + (1 - k) * 14); g.stroke(); } mouse(x + 27, y + 40, .9, { d: -1, p: !on ? "sleep" : k > 0 ? "dance" : act ? "panic" : "idle" }); g.globalAlpha = 1; txt("太鼓", x - 24, y - 34, 8, CR, "center", INK);
  }
  function tsuke(cq) {
    var x = 280, y = 206, on = has(5), st = V("hst"), act = cq === 5 || st === 2 || st === 3, k = Math.max(0, .16 - (T - tsT)) / .16, full = V("ki") >= V("kim") && V("kim"); g.globalAlpha = on ? 1 : .5; if (act) ring(x, y, 34, cq === 5 ? V("cr") / Math.max(1, V("cn")) : 1);
    P([x - 34, y + 12, x + 30, y + 12, x + 36, y + 24, x - 30, y + 24], 1); fs(WL, INK, 1.4); g.fillStyle = "#6b4326"; P([x - 30, y + 24, x + 36, y + 24, x + 36, y + 29, x - 30, y + 29], 1); g.fill(); g.strokeStyle = INK; g.stroke(); g.strokeStyle = "rgba(60,25,10,.5)"; g.lineWidth = .7; for (var i = 0; i < 4; i++) { P([x - 26 + i * 14, y + 14, x - 20 + i * 14, y + 22]); g.stroke(); }
    [-1, 1].forEach(function (s) { g.save(); g.translate(x + s * 13, y + 12 - (1 - k) * 13); g.rotate(s * (.34 * (1 - k))); box(-6, -24, 12, 25, s < 0 ? "#c98a4e" : "#b97a41", INK, 1.2); g.fillStyle = CR; g.fillRect(-6, -24, 12, 3.4); g.strokeStyle = RED; g.lineWidth = 1.6; g.strokeRect(-6, -17, 12, 3); g.restore(); });
    if (k > 0) { g.strokeStyle = GOLD; g.lineWidth = 1.8; for (i = 0; i < 7; i++) { var a = -2.9 + i * .43; P([x + Math.cos(a) * 24, y + 14 + Math.sin(a) * 12, x + Math.cos(a) * (32 + (1 - k) * 12), y + 14 + Math.sin(a) * (18 + (1 - k) * 12)]); g.stroke(); } }
    mouse(x - 34, y + 30, .9, { d: 1, p: !on ? "sleep" : act ? "panic" : k > 0 ? "dance" : "idle" }); g.globalAlpha = 1; txt("ツケ", x + 24, y - 32, 8, CR, "center", INK); if (full && st < 2) { txt("気合じゅうぶん！", x - 6, y - 43, 7.4, GOLD, "center", INK); }
  }
  // ---------- 雪籠と明かり ----------
  function bigBasket(cq) {      // 宙乗りの幕：盆の代わりに，大きな紙ふぶきの籠
    var x = 160 + shk * 2, y = 196, act = cq === 4; rope(130, 150, x - 40, y - 18, 2.6, 0); rope(190, 150, x + 40, y - 18, 2.6, 0); if (act) { g.strokeStyle = "rgba(255,205,90," + (.55 + .35 * Math.sin(T * 9)) + ")"; g.lineWidth = 4; C(x, y, 64, 36); g.stroke(); }
    g.save(); g.translate(x, y); g.rotate(shk * .03); P([-52, -16, 52, -16, 38, 28, -38, 28], 1); fs("#c79a55", INK, 1.6); g.strokeStyle = "rgba(70,35,12,.55)"; g.lineWidth = 1.2; for (var i = -46; i <= 46; i += 8) { P([i, -16, i * .74, 28]); g.stroke(); } for (i = -8; i < 28; i += 9) { P([-50 + (i + 16) * .31, i, 50 - (i + 16) * .31, i]); g.stroke(); } C(0, -16, 52, 12); fs("#7a4a22", INK, 1.6); var r = rng(9); for (i = 0; i < 46; i++) { var a = r() * 6.28, q = Math.sqrt(r()); g.fillStyle = [RED, GOLD, CR, "#fff"][(r() * 4) | 0]; g.fillRect(Math.cos(a) * q * 46, -17 + Math.sin(a) * q * 9, 4, 2.6); } g.restore();
    mouse(x - 66, 232, .95, { d: 1, p: act ? "panic" : Math.abs(shk) > 2 ? "pull" : "idle" }); mouse(x + 66, 232, .95, { d: -1, p: act ? "panic" : Math.abs(shk) > 2 ? "pull" : "idle" }); txt("紙ふぶき　ゆすって降らす", 160, 233, 7.6, CR, "center", INK);
  }
  function basket(cq) {
    var x = 301 + shk, on = has(4), act = cq === 4; g.globalAlpha = on ? 1 : .5; rope(301, FL + 8, x, 74, 1.6, 0); if (act) ring(x, 86, 17, V("cr") / Math.max(1, V("cn"))); g.save(); g.translate(x, 86); g.rotate(shk * .05); P([-15, -9, 15, -9, 11, 11, -11, 11], 1); fs("#c79a55", INK, 1.2); g.strokeStyle = "rgba(70,35,12,.6)"; g.lineWidth = .8; for (var i = -12; i <= 12; i += 5) { P([i, -9, i * .75, 11]); g.stroke(); } for (i = -4; i < 11; i += 5) { P([-13.5, i, 13.5, i]); g.stroke(); } C(0, -9, 15, 4); fs(V("act") === 0 || V("act") === 4 ? "#fff" : RED, INK, 1); g.restore();
    g.globalAlpha = 1; txt(V("act") === 0 ? "雪籠" : "紙ふぶき", 301, 108, 7, CR, "center", INK);
  }
  function lamp(cq) {
    if (!has(3)) return; var x = vlx * 1.25, act = cq === 3; g.strokeStyle = INK; g.lineWidth = 4; P([0, 12, 320, 12]); g.stroke(); g.strokeStyle = WL; g.lineWidth = 2.4; g.stroke();
    if (act) { var tx = V("cp") * 1.25; g.strokeStyle = GOLD; g.lineWidth = 2; C(tx, 20, 13 + Math.sin(T * 9) * 2); g.stroke(); } glow(x, 20, 26, .6); box(x - 9, 12, 18, 14, RDK, INK, 1.2); g.fillStyle = "#ffe9a8"; g.fillRect(x - 6, 15, 12, 9); g.fillStyle = INK; g.fillRect(x - .5, 15, 1, 9); P([x - 9, 26, x + 9, 26, x + 13, 32, x - 13, 32], 1); fs(GOLD, INK, 1);
  }

  // ---------- 仕事中の画面 ----------
  var CUE = { 1: ["せりを上げろ！", "取っ手を上へ"], 2: ["盆を回せ！", "棒をぐるりと"], 3: ["照らせ！", "明かりを横へ"], 4: ["降らせろ！", "籠をゆする"], 5: ["ツケを打て！", "拍子に合わせて"], 6: ["太鼓だ！", "つづけて打つ"], 7: ["綱を巻け！", "金の印まで"] };
  function work() {
    var cq = V("cq"), st = V("hst"), i, x, y; stage(); if (has(7)) winch(cq); else lifts(cq); if (has(7)) bigBasket(cq); else { basket(cq); bon(cq); } taiko(cq); tsuke(cq); lamp(cq);
    [[18, 118], [300, 146], [112, 170], [208, 170]].forEach(function (p) { candle(p[0], p[1], .9); }); g.globalCompositeOperation = "lighter"; [[18, 104], [300, 132], [112, 156], [208, 156]].forEach(function (p) { glow(p[0], p[1], 46 + Math.sin(T * 11 + p[0]) * 3, .2 + .05 * V("lv")); }); g.globalCompositeOperation = "source-over";
    parts();
    if (cq) { var fr = V("cr") / Math.max(1, V("cn")), c = CUE[cq], dn = cq === 1 && V("cp") & 128; x = cq === 4 && has(7) ? 160 : cq === 1 ? cl(CX[(V("cp") & 3) === 3 ? 1 : V("cp") & 3], 60, 260) : cq === 4 ? 262 : cq === 5 ? 262 : cq === 6 ? 66 : 160; y = cq === 4 && has(7) ? 146 : cq === 1 ? 162 : cq === 2 ? 148 : cq === 3 ? 72 : cq === 4 ? 128 : cq === 7 ? 162 : 146; fuda(x, y, dn ? "おさえろ！" : c[0], dn ? "取っ手を下へ" : c[1], fr, 92); }
    // 見得：暗くして，ツケだけに明かり
    if (st === 2 || st === 3) {
      g.fillStyle = "rgba(10,4,4,.72)"; g.fillRect(0, 0, 320, 240); var im = DS.img.cast, z = st === 2 ? 2.6 : 3; if (im) g.drawImage(im, (st === 2 ? 7 : 4) * 64, V("form") ? 48 : 0, 64, 48, 118 - 32 * z, 92 - 26 * z, 64 * z, 48 * z); tsuke(0); txt(st === 2 ? "見得をきるぞ…" : "いま！　打て！", 160, 200, st === 2 ? 15 : 24 + Math.sin(T * 20) * 2, st === 2 ? CR : GOLD, "center", INK, 156); txt("画面のどこでも打てる", 160, 220, 8, CR);
    }
    if (T - resT < 1.3 && res) { var q = T - resT, tt = ["", "ぴったり！", "間に合った", "ねずみが あわてて やった"][res]; txt(tt, 160, 128 - q * 10, res === 1 ? 24 : 15, res === 1 ? GOLD : res === 2 ? CR : PINK, "center", INK); }
    if (T - shT < 1.1 && sh) { x = [0, 90, 220, 150, 100, 220][sh]; g.save(); g.translate(x, 36); g.rotate(-.06); txt(SH[sh], 0, 0, 13, sh === 5 ? "#9aa" : CR, "center", sh === 4 ? IND : RED); g.restore(); }
    if (T - hitsT < .8) txt("ツケ入り！", 262, 158 - (T - hitsT) * 12, 12, GOLD, "center", INK);
    if (T - noteT < 2 && note) { g.fillStyle = "rgba(20,8,6,.8)"; RR(80, 150, 160, 15, 4); g.fill(); txt(note, 160, 157.6, 8.4, CR); }
    if (V("pause")) { g.fillStyle = "rgba(10,4,4,.6)"; g.fillRect(0, 0, 320, 240); txt("ひとやすみ", 160, 120, 26, CR, "center", RED); }
    if (V("mode") === 2) heatbar();
  }
  function heatbar() { var h = V("heat") / 100; g.save(); g.translate(3, 62); box(0, 0, 7, 72, "#2a1713", INK, 1); var y = 72 * (1 - h); g.fillStyle = h > .8 ? GOLD : RED; g.fillRect(1, y, 5, 72 - y); g.fillStyle = CR;[.2, .5, .82].forEach(function (v) { g.fillRect(0, 72 * (1 - v), 7, .8); }); g.restore(); if (V("lv") === 3) txt("大入り", 24, 66, 7.5, GOLD, "center", INK); }
  function add(x, y, vx, vy, c, l, z) { if (fx.length < 90) fx.push({ x: x, y: y, vx: vx, vy: vy, c: c, l: l, m: l, z: z || 2 }); }
  function parts() { for (var i = fx.length - 1; i >= 0; i--) { var p = fx[i]; p.x += p.vx; p.y += p.vy; p.vy += .06; p.l--; if (p.l <= 0) { fx.splice(i, 1); continue; } g.globalAlpha = Math.min(1, p.l / 12); g.fillStyle = p.c; g.fillRect(p.x, p.y, p.z, p.z * .7); } g.globalAlpha = 1; }

  // ---------- 芝居の前後の画面 ----------
  function paper(x, y, w, h) { g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x + 3, y + 3, w, h); box(x, y, w, h, CR, INK, 1.6); g.strokeStyle = RED; g.lineWidth = 1.4; g.strokeRect(x + 3, y + 3, w - 6, h - 6); g.strokeStyle = INK; g.lineWidth = .5; g.strokeRect(x + 4.6, y + 4.6, w - 9.2, h - 9.2); }
  function idleRoom() { stage(); lifts(0); basket(0); bon(0); taiko(0); tsuke(0);[[18, 118], [300, 146], [112, 170], [208, 170]].forEach(function (p) { candle(p[0], p[1], .9); }); g.fillStyle = "rgba(14,6,4,.55)"; g.fillRect(0, 0, 320, 240); }
  function tag(x, y, w, a, b) { box(x, y, w, 20, CR, INK, 1); if (a) txt(a, x + w / 2, y + 5.4, 5.4, "#6b4a32", "center", null, w - 6); txt(b, x + w / 2, y + (a ? 13.4 : 10.6), a ? 9.4 : 10, INK, "center", null, w - 6); }      // 表題の両わきの札：難しさと言葉
  function board() {      // 番付
    idleRoom(); paper(20, 12, 280, 216); box(24, 16, 272, 30, RED, INK, 1); txt("奈落座　番付", 160, 31, 19, CR, "center", INK, 126);
    tag(30, 21, 58, "むずかしさ", V("diff") ? "やさしい" : "ふつう"); tag(232, 21, 58, "", V("lang") ? "にほんご" : "ENGLISH");
    for (var i = 0; i < 6; i++) { var x = 38 + (i % 2) * 126, y = 54 + (i / 2 | 0) * 48, on = V("act") === i, r = rec[i]; DS.hit("act:" + i, x, y, 120, 44); box(x, y, 118, 42, on ? "#ffe9b5" : "#ead6a6", INK, on ? 2 : 1); if (on) { g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(x + 2.4, y + 2.4, 113.2, 37.2); } box(x + 4, y + 5, 18, 32, SKY[i][1], INK, .8); txt("一二三四五六"[i], x + 13, y + 21, 14, CR); txt(ACT[i], x + 69, y + 15, 13, INK, "center", null, 88); if (r) { txt(r[0] * 10 + "文　" + RANK[r[1] - 1], x + 68, y + 32, 7.6, RED); } else txt("まだ幕はあいていない", x + 68, y + 32, 6.4, "#8a6a48"); }
    txt("演目にさわると 幕があく", 160, 208, 9.4, INK); txt("上のボタンでも選べる（左右と START）", 160, 219, 6.6, "#6b4a32"); mouse(36, 236, 1.1, { d: 1, p: "dance" }); mouse(284, 236, 1.1, { d: -1, p: "dance" });
  }
  var TT = ["せりと盆，雪籠を使う．まずは取っ手を上へ引いてみよう", "せりが舟になる．沈む前に上げろ．太鼓でタコが目を回す", "明かりを当てると，化けた狐のしっぽが見える", "敵の弱点は背中．盆を回して裏を見せろ", "役者は綱で飛ぶ．巻き上げが高さになる．月へ紙ふぶきを", "道具がひとりでに暴れる．取っ手をおさえて，しずめろ"];
  function story() { idleRoom(); var a = V("act") % 6; paper(34, 40, 252, 160); txt("つぎの仕事", 160, 58, 10, RED); txt(ACT[a], 160, 82, 26, INK, "center", null, 226); var s = DS.tr(TT[a]), w = 0; g.font = "bold 10px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP',sans-serif"; DS.sysWrap(TT[a], 52, 104, 216, 10.5, INK, 15); txt("役者が SELECT を押すと「ここを上げて」の合図が光る", 160, 166, 7.2, RDK); txt("さわると 幕をあける", 160, 184, 9, INK); mouse(60, 214, 1.3, { d: 1, p: "pull" }); mouse(262, 214, 1.3, { d: -1, p: "push" }); DS.hit("go", 0, 0, 320, 240); }
  function resultS() { idleRoom(); paper(34, 24, 252, 190); txt(ACT[V("act") % 6] + "　千秋楽", 160, 44, 14, INK); var L = [["おひねり", V("score") * 10 + " 文"], ["ぴったりの きっかけ", V("best") + (DS.lang === "ja" ? " ／ " : " / ") + V("cues")], ["ツケ入り", V("hits") + " 回"], ["客が笑った", V("laf") + " 回"]]; L.forEach(function (l, i) { txt(l[0], 54, 72 + i * 20, 10, "#6b4a32", "left"); txt(l[1], 226, 72 + i * 20, 12, INK); g.fillStyle = "rgba(90,50,20,.3)"; g.fillRect(52, 81 + i * 20, 216, .6); }); g.save(); g.translate(160, 178); g.rotate(-.08); box(-52, -17, 104, 34, "rgba(193,56,31,.12)", RED, 3); txt(RANK[V("rank") % 4], 0, 1, 23, RED); g.restore(); mouse(52, 232, 1.2, { d: 1, p: "dance" }); mouse(268, 232, 1.2, { d: -1, p: "dance" }); DS.hit("go", 0, 0, 320, 240); }
  function overS() { idleRoom(); paper(50, 60, 220, 110); txt("まく！", 160, 92, 34, RED); txt("ねずみが水をはこぶ．さわると もういちど", 160, 130, 9, INK); mouse(100, 200, 1.5, { d: 1, p: "panic" }); mouse(210, 204, 1.5, { d: -1, p: "panic" }); DS.hit("go", 0, 0, 320, 240); }
  function endS() { idleRoom(); paper(40, 40, 240, 130); txt("大団円", 160, 76, 34, RED, "center", null, 206); txt("上も下も ひとつの芝居", 160, 112, 13, INK); txt("裏方のみなさん，おつかれさまでした", 160, 140, 9, INK); for (var i = 0; i < 6; i++) mouse(40 + i * 48, 214 + (i % 2) * 10, 1.5, { d: i % 2 ? 1 : -1, p: "dance", t: T * 6 + i }); if (Math.random() < .5) add(Math.random() * 320, 0, Math.random() - .5, 1, [RED, GOLD, CR][Math.random() * 3 | 0], 90, 3); parts(); DS.hit("go", 0, 0, 320, 240); }

  function draw(gg) {
    g = gg; T = now(); var S = Math.max(1, Math.round((document.getElementById("c") || {}).width / 320) || 1); if (!bg || bgS !== S) drawBg(S); g.imageSmoothingEnabled = false; g.drawImage(bg, 0, 0, 320, 240);
    if (!ok()) { txt("柝の音を 待っています", 160, 110, 14, CR, "center", INK); mouse(160, 160, 2, { p: "sleep" }); return; }
    // なめらかに追う
    for (var i = 0; i < 3; i++) { var h = V("h" + i), d = h - vh[i]; vh[i] += d * .4; vv[i] = vv[i] * .7 + d * .3; } vlx += ((V("lx") || 128) - vlx) * .4; shk *= .86; bonAng += (((V("bon") - vbon + 256) % 256) * .4) * .0246 * (V("bon") >= vbon || vbon > 200 ? 1 : 0); vbon += V("bon") >= vbon ? (V("bon") - vbon) * .4 : V("bon") - vbon;
    var m = V("mode"); if (m === 0) board(); else if (m === 1) story(); else if (m === 3) resultS(); else if (m === 4) overS(); else if (m === 5) endS(); else work();
  }

  // ---------- 操作 ----------
  function ptrOn(k, i) { for (var p in ptr) if (ptr[p].k === k && (i === undefined || ptr[p].i === i)) return true; return false; }
  function touch(t, p) { DS.writes([[0x6AB, p || 0], [0x6AA, t]]); }
  function say(s) { note = s; noteT = now(); }
  function setLift(i, h) { h = Math.round(cl(h, 0, 48)); if (want[i] !== h) { want[i] = h; DS.write(0x6A1 + i, h); } }
  function hitTsuke() { ts = (ts + 1) & 255; tsT = now(); DS.write(0x6A8, ts); DS.buzz(12); for (var i = 0; i < 6; i++) add(280 + (Math.random() - .5) * 40, 214, (Math.random() - .5) * 3, -2 - Math.random(), GOLD, 14, 2); }
  function hitDrum() { dr = (dr + 1) & 255; drT = now(); DS.write(0x6A9, dr); DS.buzz(24); for (var i = 0; i < 8; i++) add(40 + (Math.random() - .5) * 50, 190, (Math.random() - .5) * 3, -1.5 - Math.random(), CR, 16, 1.6); }
  function shake(n) { sn = (sn + n) & 255; DS.write(0x6A7, sn); snE += n; snT = now(); for (var i = 0; i < n * 2; i++) add(has(7) ? 160 + (Math.random() - .5) * 90 : 301 + (Math.random() - .5) * 24, has(7) ? 182 : 96, (Math.random() - .5) * 1.6, .6, V("act") === 0 ? "#fff" : [RED, GOLD, CR][Math.random() * 3 | 0], 30, 2.4); if (snE > 34) { snE = -30; sn = (sn + 20) & 255; DS.write(0x6A7, sn); say("籠が ぬけて 落ちた！"); DS.buzz(80); } }
  function pushBon(d) { if (bonLock) return; bonV = cl(bonV + Math.abs(d), 0, 255); bonOn = 1; bonT = now(); DS.writes([[0x6A4, Math.round(bonV)], [0x6A5, 1]]); }
  function endBon() { if (bonOn) { bonOn = 0; bonV = 0; DS.writes([[0x6A5, 0], [0x6A4, 0]]); } bonLock = false; }
  function which(x, y) {
    var st = V("hst"); if (st === 2 || st === 3) return { k: "tsuke" };
    if (y < 40 && has(3)) return { k: "lamp" }; if (x > 281 && y > 56 && y < 116 && !has(7)) return { k: "snow" }; if (has(7) && x > 84 && x < 236 && y > 152) return { k: "snow" };
    if (has(7) && y > 58 && y < 152) return { k: "wire" };
    if (y > 38 && y < 153) for (var i = 0; i < 3; i++) if (Math.abs(x - CX[i]) < 38) return { k: "lift", i: i };
    if (x < 82 && y > 153) return { k: "drum" }; if (x > 238 && y > 153) return { k: "tsuke" }; if (y > 150) return { k: "bon" }; return null;
  }
  var NEED = { lift: 1, bon: 2, lamp: 3, snow: 4, tsuke: 5, drum: 6, wire: 7 };
  function press(id, x, y) {
    if (!ok()) return; var m = V("mode");
    if (m !== 2) { if (m === 0 && y < 47) { if (x < 96) { DS.write(0x6AF, V("diff") ? 2 : 1); DS.buzz(20); } if (x > 224) { DS.write(0x6AE, V("lang") ? 2 : 1); DS.buzz(20); } return; } if (m === 0) for (var a = 0; a < 6; a++) { var bx = 38 + (a % 2) * 126, by = 54 + (a / 2 | 0) * 48; if (x > bx && x < bx + 120 && y > by && y < by + 44) { DS.write(0x6AC, a + 1); DS.buzz(20); return; } } if (m !== 0) DS.write(0x6AC, 9); return; }
    var w = which(x, y); if (!w) return; if (!has(NEED[w.k])) { if (w.k === "snow" || w.k === "drum" || w.k === "tsuke" || w.k === "bon" || w.k === "lift") say(TOOL[NEED[w.k]] + "は この場では使わない"); return; }
    w.x0 = w.x = x; w.y0 = w.y = y; w.t = now(); w.m = 0;
    if (w.k === "lift") { w.h0 = want[w.i] === 255 ? V("h" + w.i) : want[w.i]; touch(1, w.i); }
    else if (w.k === "bon") { w.a = Math.atan2((y - BY) / BRY, (x - BX) / BRX); touch(2); }
    else if (w.k === "lamp") { DS.write(0x6A6, Math.round(cl(x / 1.25, 16, 240))); touch(3); }
    else if (w.k === "tsuke") hitTsuke(); else if (w.k === "drum") hitDrum();
    else if (w.k === "snow") { shk = 6; shake(2); touch(4); }
    else if (w.k === "wire") { setWire(y); touch(7); }
    ptr[id] = w;
  }
  function setWire(y) { wire = Math.round(cl((y - 70) / .68, 0, 100)); DS.write(0x6AD, wire); wireT = now(); }
  function move(id, x, y) {
    var w = ptr[id]; if (!w) return; var dx = x - w.x, dy = y - w.y; w.m += Math.abs(dx) + Math.abs(dy); w.x = x; w.y = y;
    if (w.k === "lift") setLift(w.i, w.h0 + (w.y0 - y) / 1.1);
    else if (w.k === "bon") { var a = Math.atan2((y - BY) / BRY, (x - BX) / BRX), d = a - w.a; while (d > 3.1416) d -= 6.2832; while (d < -3.1416) d += 6.2832; w.a = a; if (Math.abs(d) < 1.4) { pushBon(d * 54); } }
    else if (w.k === "lamp") DS.write(0x6A6, Math.round(cl(x / 1.25, 16, 240)));
    else if (w.k === "snow") { shk = cl(shk + dx * .7, -14, 14); w.s = (w.s || 0) + Math.abs(dx) + Math.abs(dy); while (w.s > 9) { w.s -= 9; shake(1); } }
    else if (w.k === "wire") setWire(y);
  }
  function release(id) {
    var w = ptr[id]; if (!w) return; delete ptr[id];
    if (w.k === "lift" && w.m < 5) setLift(w.i, w.h0 > 24 ? 0 : 48);      // ちょんと押せば，いちばん上か下まで
    if (w.k === "bon") { if (w.m < 5) { pushBon(64); bonLock = false; } else endBon(); }
    for (var k in ptr) return; touch(0);
  }
  function tap(id, x, y) { if (real) return; press("t", x, y); release("t"); }
  function pos(e) { var c = document.getElementById("c"), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function update(v, first) {
    if (!ok()) return; var t = now();
    if (first) { ts = 0; dr = 0; sn = 0; lastLrs = V("lrs"); lastSide = V("side"); lastRs = V("rs"); lastCs = V("cs"); lastCall = V("call"); lastShs = V("shs"); lastClr = V("clr"); lastHits = V("hits"); DS.writes([[0x6A8, 0], [0x6A9, 0], [0x6A7, 0], [0x6AA, 0], [0x6A5, 0]]); }
    DS.lang = V("lang") ? "en" : "ja";      // 言葉は上のゲームに従う．本人がまだ選んでいなければ，端末の設定を上に伝える
    if (!(V("opt") & 3) && V("mode") === 0 && (t - askT > .4 || t < askT)) { askT = t; DS.write(0x6AE, devLang === "ja" ? 4 : 3); }
    if (t - beat > .5 || t < beat || ((V("clk") - beatC + 256) & 255) > 40) { beat = t; beatC = V("clk");      // 早送りでも途切れないよう，本体のコマ時計でも数える
      DS.write(0x6A0, 180); }
    if (V("lrs") !== lastLrs) { lastLrs = V("lrs"); want = [255, 255, 255]; wire = 255; for (var p in ptr) if (ptr[p].k === "lift") delete ptr[p]; DS.writes([[0x6A1, 255], [0x6A2, 255], [0x6A3, 255], [0x6AD, 255]]); }
    if (V("side") !== lastSide) { lastSide = V("side"); var held = ptrOn("bon"); endBon(); bonLock = held; DS.buzz(40); }
    if (wire !== 255 && !ptrOn("wire") && t - wireT > 2.5) { wire = 255; DS.write(0x6AD, 255); }      // 手をはなしてしばらくたったら，役者の動きに合わせてゆるめる
    if (bonOn && !ptrOn("bon") && t - bonT > .9) endBon();
    if (V("cs") !== lastCs) { lastCs = V("cs"); cueTool = V("cq"); cueAt = t; if (cueTool) DS.buzz(30); }
    if (V("rs") !== lastRs) { lastRs = V("rs"); res = V("res"); resT = t; resTool = cueTool; if (res === 1) { DS.buzz(60); for (var i = 0; i < 26; i++) add(160 + (Math.random() - .5) * 120, 130, (Math.random() - .5) * 5, -3 * Math.random(), [RED, GOLD, CR][i % 3], 34, 3); } }
    if (V("call") !== lastCall) { lastCall = V("call"); callT = t; DS.buzz(50); }
    if (V("shs") !== lastShs) { lastShs = V("shs"); sh = V("shid"); shT = t; }
    if (V("hits") !== lastHits) { if (V("hits") > lastHits) hitsT = t; lastHits = V("hits"); }
    if (V("mode") === 3 && V("clr") !== lastClr) { lastClr = V("clr"); var a = V("act"), r = rec[a] || [0, 0], s = V("score"); rec[a] = [Math.max(r[0], s), Math.max(r[1], V("rank") + 1)]; DS.save("naraku.rec", rec); }
    snE = Math.max(snE < 0 ? snE : 0, snE - .7); if (snE < 0) snE = Math.min(0, snE + 1);
  }
  function init() {
    devLang = DS.lang; rec = DS.load("naraku.rec", {}); if (!window.addEventListener || !window.PointerEvent) return; real = true;
    addEventListener("pointerdown", function (e) { var p = pos(e); press(e.pointerId, p[0], p[1]); e.preventDefault(); }, { passive: false });
    addEventListener("pointermove", function (e) { if (!ptr[e.pointerId]) return; var p = pos(e); move(e.pointerId, p[0], p[1]); e.preventDefault(); }, { passive: false });
    ["pointerup", "pointercancel"].forEach(function (k) { addEventListener(k, function (e) { release(e.pointerId); }); });
    if (DS.q.get("script") || DS.q.get("mock") || DS.q.get("data")) return; (function loop() { DS.redraw(); setTimeout(loop, 33); })();
  }
  DS.dbg = function () { return { lang: DS.lang, want: want, bon: bonV, rec: rec, ts: ts, dr: dr, sn: sn, err: DS.err || "" }; };
  DS._nk = { press: press, move: move, release: release };
  DS.start({ assets: { cast: "assets/cast.png", boss: "assets/boss.png" }, init: init, update: update, draw: draw, tap: tap });
})();
