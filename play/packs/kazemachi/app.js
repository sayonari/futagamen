/* 風待ちの砦 第2版・気象図の机．GPL-3.0-or-later
 * 本体の予定表（$0640〜）を読んで，近づく群れを気象図に描く．札は注文箱（$06A0〜）に書き，本体が予定表を書きかえる． */
(function () {
  "use strict";
  var INK = "#3a2a22", PAPER = "#ecdcb6", RED = "#b23a2b", TEAL = "#2c7480", GOLD = "#e0a63c", WOOD = "#4b2e20", CREAM = "#fff6dc", NIGHT = "#1d2540";
  var COST = [0, 6, 4, 5, 6, 8, 8, 8, 12], W = window.KZ_WORDS[0];
  function words() { var en = ok() ? V("lang") === 1 : DS.lang !== "ja"; W = window.KZ_WORDS[en ? 1 : 0]; }      // 本体の言葉に合わせる
  // 地図の枠
  var MX = 10, MY = 20, MW = 226, MH = 148, T0 = 9, PXT = 1.55;      // 1 目盛り＝PXT 画素
  var held = 0, drag = null, pend = null, polls = 0, lastT = 0, note = "", noteT = 0, pulses = [], stamps = {}, prevPlan = {}, dispX = {}, dispY = {};
  var chainPk = 0, pend2 = { a: 0, v: 0 }, vane = 0, vaneV = 0, baro = 0, shownEn = 0, lastCev = -1, spark = 0, kaku = {}, demo = 0, everPut = false, askLang = 0;
  var now = function () { return Date.now() / 1000; };
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function ok() { return V("sig0") === 75 && V("sig1") === 90 && V("sig2") === 77 && V("sig3") === 50; }
  function lx(l) { return MX + 23 + l * 45; }
  function ty(e) { return MY + T0 + Math.max(0, e) * PXT; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  // ---------- 描く道具 ----------
  var g;
  function col(c) { g.fillStyle = c; g.strokeStyle = c; }
  function poly(p, close) { g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); }
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }
  function txt(s, x, y, z, c, al) { DS.sys(s, x, y, z, c, al); }
  function btxt(s, x, y, z, c, al, o) {      // 縁どり文字
    g.font = "bold " + z + "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "top"; g.textAlign = al || "left";
    if (o) { g.lineJoin = "round"; g.lineWidth = z / 4.5; g.strokeStyle = o; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); g.textAlign = "left";
  }
  // 刺繍の八枚花
  function rose(x, y, r, c1, c2, rot) {
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4 + (rot || 0), u = Math.cos(a), v = Math.sin(a);
      g.fillStyle = c1; poly([x + u * r * .12, y + v * r * .12, x + u * r * .55 + v * r * .23, y + v * r * .55 - u * r * .23, x + u * r, y + v * r], 1); g.fill();
      g.fillStyle = c2; poly([x + u * r * .12, y + v * r * .12, x + u * r * .55 - v * r * .23, y + v * r * .55 + u * r * .23, x + u * r, y + v * r], 1); g.fill();
    }
  }
  function cross(x, y, s) { g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke(); }
  // 細かい模様の帯（1 マス = q）
  function band(x, y, w, rows, q, c) { g.fillStyle = c; var n = rows[0].length; for (var i = 0; i * q < w; i++) for (var j = 0; j < rows.length; j++) if (rows[j][i % n] === "#") g.fillRect(x + i * q, y + j * q, q * .86, q * .86); }
  var P1 = ["...#....#...", "..###..###..", ".##.####.##.", "##...##...##", ".##.####.##.", "..###..###..", "...#....#..."], P2 = ["#...#...", ".#.#.#.#", "..#...#."];

  // ---------- 動かない机と地図（1 度だけ描く） ----------
  var bg = null, bgS = 0;
  function paperPath(x, y, w, h, seed, amp) {
    var r = rng(seed), p = [], n = 26, i; for (i = 0; i <= n; i++) p.push(x + w * i / n, y + r() * amp); for (i = 1; i <= n; i++) p.push(x + w - r() * amp, y + h * i / n);
    for (i = 1; i <= n; i++) p.push(x + w - w * i / n, y + h - r() * amp); for (i = 1; i < n; i++) p.push(x + r() * amp, y + h - h * i / n); poly(p, 1);
  }
  function drawBg(scale) {
    var cv = document.createElement("canvas"); cv.width = 320 * scale; cv.height = 240 * scale; var old = g; g = cv.getContext("2d"); g.setTransform(scale, 0, 0, scale, 0, 0);
    var r = rng(77), i, j;
    // 机の板
    g.fillStyle = WOOD; g.fillRect(0, 0, 320, 240);
    for (j = 0; j < 5; j++) { g.fillStyle = j % 2 ? "#553524" : "#472b1e"; g.fillRect(0, j * 48, 320, 47.2); for (i = 0; i < 26; i++) { g.strokeStyle = r() < .5 ? "rgba(25,12,6,.28)" : "rgba(160,105,65,.18)"; g.lineWidth = .4 + r() * .7; var y = j * 48 + r() * 47, x = r() * 280, w = 40 + r() * 200; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y + r() * 5 - 2.5, x + w, y + r() * 3 - 1.5); g.stroke(); } }
    // 刺繍の敷布（下）
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 182, 320, 58); g.fillStyle = "#8f2a22"; g.fillRect(0, 184, 320, 56); g.fillStyle = "#7c211b"; for (i = 0; i < 320; i += 3) g.fillRect(i, 184, .8, 56);
    g.fillStyle = CREAM; g.fillRect(0, 186, 320, .8); band(0, 188.2, 320, P1, 1.25, "#f3dfb2"); g.fillRect(0, 198.4, 320, .8);
    // 地図の影と紙
    g.fillStyle = "rgba(0,0,0,.38)"; paperPath(MX - 3, MY - 11, MW + 10, MH + 21, 5, 2.4); g.fill(); g.fillStyle = "#f4e8c8"; paperPath(MX - 6, MY - 14, MW + 11, MH + 21, 5, 2.4); g.fill();
    g.save(); paperPath(MX - 6, MY - 14, MW + 11, MH + 21, 5, 2.4); g.clip(); g.fillStyle = PAPER; g.fillRect(MX - 3, MY - 11, MW + 5, MH + 15);
    for (i = 0; i < 420; i++) { g.fillStyle = r() < .6 ? "rgba(150,110,60,.10)" : "rgba(255,250,230,.35)"; circ(MX + r() * MW, MY + r() * MH, .4 + r() * 1.6); g.fill(); }
    for (i = 0; i < 5; i++) { g.fillStyle = "rgba(150,100,50,.07)"; circ(MX + r() * MW, MY + r() * MH, 14 + r() * 24); g.fill(); }
    // 海岸線（下の海と島）
    g.strokeStyle = "rgba(70,52,40,.42)"; g.lineWidth = .8;
    [[0, 118, 60, 98, 96, 124, 150, 112, 190, 138, 236, 120], [20, 60, 44, 48, 60, 58, 52, 74, 30, 76, 20, 60], [176, 52, 200, 40, 216, 54, 206, 72, 184, 70, 176, 52]].forEach(function (p, q) {
      for (var o = 0; o < 4; o++) { g.globalAlpha = 1 - o * .24; g.beginPath(); for (var k = 0; k + 3 < p.length; k += 2) { var x0 = MX + p[k], y0 = MY + p[k + 1] + o * 2.6, x1 = MX + p[k + 2], y1 = MY + p[k + 3] + o * 2.6; if (!k) g.moveTo(x0, y0); for (var s = 1; s <= 6; s++) g.lineTo(x0 + (x1 - x0) * s / 6 + r() * 3 - 1.5, y0 + (y1 - y0) * s / 6 + r() * 3 - 1.5); } g.stroke(); } g.globalAlpha = 1;
    });
    // 折り目，方眼，時間の目もり
    g.strokeStyle = "rgba(120,85,50,.25)"; g.lineWidth = .7; [MX + MW / 3, MX + MW * 2 / 3].forEach(function (x) { poly([x, MY - 12, x + .8, MY + MH + 6]); g.stroke(); }); poly([MX - 6, MY + 74, MX + MW + 5, MY + 74.6]); g.stroke();
    g.strokeStyle = "rgba(120,60,40,.30)"; g.lineWidth = .6; for (i = 0; i < 5; i++) for (var yy = MY + 6; yy < MY + MH; yy += 5) { poly([lx(i), yy, lx(i), yy + 2.4]); g.stroke(); }
    [5, 10, 15, 20].forEach(function (s) { var y = ty(s / .2667); if (y > MY + MH - 3) return; g.fillStyle = "rgba(120,60,40,.75)"; for (var x = MX; x < MX + MW; x += 7) g.fillRect(x, y, 3, .5); DS.g = g; });
    g.restore();
    // 右の台（真鍮の器械の板）
    g.fillStyle = "rgba(0,0,0,.35)"; rr(246, 6, 72, 174, 5); g.fill(); g.fillStyle = "#2f4a4f"; rr(244, 4, 72, 174, 5); g.fill(); g.strokeStyle = "#c08a3c"; g.lineWidth = 1.3; rr(245.6, 5.6, 68.8, 170.8, 4); g.stroke(); g.strokeStyle = "rgba(255,235,180,.25)"; g.lineWidth = .5; rr(247.4, 7.4, 65.2, 167.2, 3); g.stroke();
    [[249, 9], [311, 9], [249, 173], [311, 173]].forEach(function (p) { g.fillStyle = "#d9a44a"; circ(p[0], p[1], 1.7); g.fill(); g.strokeStyle = "#7a5220"; g.lineWidth = .5; poly([p[0] - 1, p[1] - .6, p[0] + 1, p[1] + .6]); g.stroke(); });
    dial(262, 27, 14); dial(298, 27, 14);
    g = old; bg = cv; bgS = scale;
  }
  function dial(x, y, r) { g.fillStyle = "#7a5424"; circ(x, y + .8, r + 2.2); g.fill(); g.fillStyle = "#d9a44a"; circ(x, y, r + 1.8); g.fill(); g.fillStyle = "#f6ecd2"; circ(x, y, r); g.fill(); g.strokeStyle = "rgba(60,40,30,.6)"; g.lineWidth = .5; for (var k = 0; k < 24; k++) { var a = k * Math.PI / 12, q = k % 6 ? .86 : .74; poly([x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95]); g.stroke(); } }

  // ---------- 等圧線：群れを低気圧とみなして，その場で計算する ----------
  var GX = 46, GY = 31, F = [];
  function isobars(gs, t) {
    var i, j, k, x, y, v, cx = MW / (GX - 1), cy = (MH - 2) / (GY - 1), w = V("wind"); w = w > 127 ? w - 256 : w;
    for (j = 0; j < GY; j++) for (i = 0; i < GX; i++) {
      x = i * cx; y = j * cy; v = y * .017 + .42 * Math.sin(x * .021 + t * .10 + y * .012) + .36 * Math.cos(y * .038 - t * .13 + x * .017) + x * w * .00012;
      for (k = 0; k < gs.length; k++) { var q = gs[k], dx = x - (q.x - MX), dy = (y - (q.y - MY)) * 1.15, s = q.mod & 1 ? 230 : 470; v -= (q.mod & 1 ? 2.1 : 1.05) * (.75 + q.count * .07) * Math.exp(-(dx * dx + dy * dy) / s); }
      for (k = 0; k < pulses.length; k++) { var p = pulses[k], a = t - p.t, d = Math.hypot(x - (p.x - MX), y - (p.y - MY)); v += Math.sin((d - a * 95) / 6) * Math.exp(-Math.pow((d - a * 95) / 20, 2)) * .9 * (1 - a / 1.4); }
      F[j * GX + i] = v;
    }
    g.lineJoin = "round";
    for (var L = -12; L < 20; L++) {
      var lv = L * .2, any = false; g.beginPath();
      for (j = 0; j < GY - 1; j++) for (i = 0; i < GX - 1; i++) {
        var a0 = F[j * GX + i] - lv, b0 = F[j * GX + i + 1] - lv, c0 = F[(j + 1) * GX + i + 1] - lv, d0 = F[(j + 1) * GX + i] - lv, m = (a0 > 0) | (b0 > 0) << 1 | (c0 > 0) << 2 | (d0 > 0) << 3; if (!m || m === 15) continue;
        var X = MX + i * cx, Y = MY + 1 + j * cy, pt = []; if ((a0 > 0) !== (b0 > 0)) pt.push(X + cx * a0 / (a0 - b0), Y); if ((b0 > 0) !== (c0 > 0)) pt.push(X + cx, Y + cy * b0 / (b0 - c0)); if ((c0 > 0) !== (d0 > 0)) pt.push(X + cx * d0 / (d0 - c0), Y + cy); if ((d0 > 0) !== (a0 > 0)) pt.push(X, Y + cy * a0 / (a0 - d0));
        for (k = 0; k + 3 < pt.length; k += 4) { g.moveTo(pt[k], pt[k + 1]); g.lineTo(pt[k + 2], pt[k + 3]); any = true; }
      }
      if (any) { g.strokeStyle = L & 1 ? "rgba(44,100,120,.42)" : "rgba(34,84,108,.78)"; g.lineWidth = L & 1 ? .55 : .95; g.stroke(); }
    }
  }

  // ---------- 予定表 ----------
  function plan() {
    var a = [], sub = V("sub") / 16, run = V("mode") === 2 && !V("pause") ? Math.min(.5, (now() - lastT) * 60 / 16) : 0;
    for (var i = 0; i < 12; i++) { var e = V("q" + i + "_eta"); if (e > 0 && V("q" + i + "_lane") < 5) { var q = { i: i, eta: e, f: e - sub - run + 1, lane: V("q" + i + "_lane"), kind: V("q" + i + "_kind"), count: V("q" + i + "_count"), mod: V("q" + i + "_mod"), token: V("q" + i + "_token") }; a.push(q); } }
    return a;
  }
  function groups() {        // 図の上の位置へなめらかに寄せる
    var a = plan(), seen = {};
    a.forEach(function (q) { var k = q.i + ":" + q.token, tx = lx(q.lane), t = ty(q.f); if (!(k in dispX)) { dispX[k] = tx; dispY[k] = Math.max(t, MY + MH + 10); } dispX[k] += (tx - dispX[k]) * .16; dispY[k] += (t - dispY[k]) * .16; q.x = dispX[k]; q.y = dispY[k]; q.key = k; seen[k] = 1; });
    Object.keys(dispX).forEach(function (k) { if (!seen[k]) { delete dispX[k]; delete dispY[k]; } });
    a.sort(function (p, q) { return p.eta - q.eta; }); return a;
  }
  var SPREAD = [[0, 0], [-10, 3], [10, 2], [-19, -2], [19, -1], [-5, 9], [6, 9], [14, 9]], TIGHT = [[0, 2], [-6, -2], [6, -2], [0, -7], [-10, 5], [10, 5], [-4, 9], [5, 9]];
  function creature(kind, x, y, z, fr, tint) { var im = tint ? DS.img.night : DS.img.creatures; if (im) g.drawImage(im, kind * 18, (fr ? 18 : 0), 18, 18, x - 9 * z, y - 9 * z, 18 * z, 18 * z); }
  function cluster(q, t, near) {
    var S = q.mod & 9 ? TIGHT : SPREAD, z = near ? .86 : .74, k = q.i * 1.7;
    g.save(); g.beginPath(); g.rect(MX - 6, MY - 12, MW + 11, MH + 6); g.clip();
    if (q.mod & 1) { g.strokeStyle = GOLD; g.lineWidth = 1.4; circ(q.x, q.y + 1, 16 + Math.sin(t * 7) * 1); g.stroke(); g.lineWidth = .6; g.strokeStyle = RED; circ(q.x, q.y + 1, 18.5); g.stroke(); }
    if (q.mod & 2) { g.strokeStyle = TEAL; g.lineWidth = 1; for (var j = -1; j < 2; j++) { g.beginPath(); g.moveTo(q.x + j * 9, q.y + 20); g.quadraticCurveTo(q.x + j * 9 + 3 * Math.sin(t * 5 + j), q.y + 15, q.x + j * 9, q.y + 11); g.stroke(); } }
    if (q.mod & 4) { g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2; for (j = 0; j < 3; j++) { poly([q.x - 17 + j * 3 + Math.sin(t + j) * 3, q.y - 6 + j * 7, q.x + 13 + j * 2 + Math.sin(t + j) * 3, q.y - 6 + j * 7]); g.stroke(); } }
    if (q.mod & 16) { g.strokeStyle = TEAL; g.lineWidth = 1.2; g.beginPath(); for (j = 0; j < 50; j++) { var a = j * .3 - t * 5, r = 4 + j * .36; g.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * .8); } g.stroke(); }
    for (var i = Math.min(8, q.count) - 1; i >= 0; i--) { var o = S[i], b = Math.sin(t * 3 + i * 1.3 + k) * 1.1; creature(q.kind, q.x + o[0], q.y + o[1] + b, z, (t * 3 + i) & 1); if (q.mod & 8) { g.strokeStyle = "#7fc4d8"; g.lineWidth = .8; g.strokeRect(q.x + o[0] - 5.5, q.y + o[1] + b - 5.5, 11, 11); } }
    if (q.mod & 1 && ((t * 9 + q.i) | 0) % 3 === 0) { g.strokeStyle = "#fff4b0"; g.lineWidth = 1.2; var bx = q.x + Math.sin(t * 31) * 9, by = q.y - 9; poly([bx, by, bx + 3, by + 5, bx, by + 6, bx + 3, by + 12]); g.stroke(); }
    g.restore();
  }

  // ---------- 札 ----------
  function icon(c, x, y, s, a, b) {       // 12 画素四方くらい．a 線 b 差し色
    var P = function (p, cl) { var o = []; for (var i = 0; i < p.length; i += 2) o.push(x + p[i] * s, y + p[i + 1] * s); poly(o, cl); }; g.lineWidth = 1.15 * s; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = a; g.fillStyle = b; var i;
    if (c === 1) { P([0, 7, 0, -7]); g.stroke(); P([-4, 7, 4, 7]); g.stroke(); P([-2, -5, 0, -8, 2, -5]); g.stroke(); [-1, 1].forEach(function (q) { P([q * 7, -5, q * 3.4, -.5, q * 6, -.2, q * 3, 5], 0); g.strokeStyle = b; g.stroke(); g.strokeStyle = a; }); }
    if (c === 2) { [[-4, -7, 5, a], [0, -8, 7, b], [4, -5, 3, a]].forEach(function (w) { g.strokeStyle = w[3]; g.beginPath(); g.moveTo(x + w[1] * s, y + w[0] * s); g.lineTo(x + w[2] * s, y + w[0] * s); g.arc(x + w[2] * s, y + (w[0] - 2) * s, 2 * s, 1.57, -2.2, true); g.stroke(); }); }
    if (c === 3) { g.beginPath(); g.arc(x - 3.5 * s, y - 2 * s, 3 * s, 2.2, 5.4); g.arc(x + 1 * s, y - 4 * s, 3.8 * s, 3.6, 5.9); g.arc(x + 5 * s, y - 1 * s, 2.6 * s, 4.4, 7.6); g.closePath(); g.fillStyle = CREAM; g.fill(); g.stroke(); g.strokeStyle = b; [3.4, 6].forEach(function (yy, k) { P([-7 + k * 2, yy, 1 + k, yy]); g.stroke(); P([3.5 + k, yy, 6.5, yy]); g.stroke(); }); }
    if (c === 4) { g.fillStyle = b; circ(x, y, 3.6 * s); g.fill(); g.stroke(); for (i = 0; i < 8; i++) { var t = i * Math.PI / 4; poly([x + Math.cos(t) * 5.4 * s, y + Math.sin(t) * 5.4 * s, x + Math.cos(t) * 7.8 * s, y + Math.sin(t) * 7.8 * s]); g.stroke(); } }
    if (c === 5) { g.beginPath(); for (i = 0; i < 46; i++) { var u = i * .33, r = (.6 + i * .16) * s; g.lineTo(x + Math.cos(u) * r, y + Math.sin(u) * r * .86); } g.stroke(); g.fillStyle = b; circ(x, y, 1.5 * s); g.fill(); }
    if (c === 6) { [[-3.5, 3], [3.5, -3]].forEach(function (p, k) { rose(x + p[0] * s, y + p[1] * s, 4.6 * s, k ? b : a, k ? b : a, 0); }); }
    if (c === 7) { for (i = 0; i < 6; i++) { var h = i * Math.PI / 3, cx = Math.cos(h), sy = Math.sin(h); poly([x, y, x + cx * 7.6 * s, y + sy * 7.6 * s]); g.stroke(); g.strokeStyle = b; poly([x + (cx * 5 - sy * 2.4) * s, y + (sy * 5 + cx * 2.4) * s, x + cx * 3.4 * s, y + sy * 3.4 * s, x + (cx * 5 + sy * 2.4) * s, y + (sy * 5 - cx * 2.4) * s]); g.stroke(); g.strokeStyle = a; } }
    if (c === 8) { P([-6, 4, -4.4, 1.6, -3.8, -3, -1.6, -5.6, 1.6, -5.6, 3.8, -3, 4.4, 1.6, 6, 4], 1); g.fill(); g.stroke(); circ(x, y + 6 * s, 1.4 * s); g.fillStyle = a; g.fill(); circ(x, y - 7 * s, 1.2 * s); g.stroke(); }
    g.lineCap = "butt";
  }
  var CW = 35, CH = 39;
  function cardFace(c, x, y, z, state) {     // 左上 x,y  state: 0 ふつう 1 選んだ 2 電気が足りない 3 まだ無い
    g.save(); g.translate(x + CW / 2, y + CH / 2); g.scale(z, z); g.translate(-CW / 2, -CH / 2);
    g.fillStyle = "rgba(0,0,0,.35)"; rr(1.6 * z, 2.2 * z, CW, CH, 3); g.fill();
    if (state === 3) { g.fillStyle = "#6e4a2c"; rr(0, 0, CW, CH, 3); g.fill(); g.strokeStyle = "#a87b44"; g.lineWidth = .7; rr(2, 2, CW - 4, CH - 4, 2); g.stroke(); rose(CW / 2, CH / 2, 9, "#8b6238", "#7c5530"); g.restore(); return; }
    g.fillStyle = state === 1 ? "#fff9e4" : "#f7ebcb"; rr(0, 0, CW, CH, 3); g.fill(); g.strokeStyle = state === 1 ? RED : "#b99a62"; g.lineWidth = state === 1 ? 1.3 : .8; rr(.6, .6, CW - 1.2, CH - 1.2, 2.6); g.stroke();
    g.strokeStyle = "rgba(178,58,43,.75)"; g.lineWidth = .7; for (var i = 4; i < CW - 3; i += 4) { cross(i, 3.6, .9); cross(i, CH - 3.4, .9); }
    icon(c, CW / 2, 15.2, .98, INK, RED); btxt(W.card[c].n, CW / 2, 25.2, W.card[c].n.length > 3 ? 7.2 : 8, INK, "center");
    g.fillStyle = TEAL; circ(CW - 4.5, 4.8, 5.2); g.fill(); g.strokeStyle = CREAM; g.lineWidth = .7; circ(CW - 4.5, 4.8, 4.3); g.stroke(); btxt(String(COST[c]), CW - 4.5, 1.4, 7, CREAM, "center");
    if (state === 2) { g.fillStyle = "rgba(80,50,35,.45)"; rr(0, 0, CW, CH, 3); g.fill(); }
    g.restore();
  }
  function cardPos(i, n) { var gap = Math.min(39, 308 / n), x0 = 160 - gap * n / 2 + (gap - CW) / 2; return [x0 + (i - 1) * gap, 199 - (held === i && !drag ? 5 : 0)]; }
  function tray(t) {
    var n = Math.max(1, V("cards", 1)), tot = 8, i;
    for (i = 1; i <= tot; i++) { var p = cardPos(i, tot), hold = drag && held === i; if (hold) { g.strokeStyle = "rgba(255,240,200,.35)"; g.lineWidth = .8; if (g.setLineDash) g.setLineDash([2, 2]); rr(p[0], p[1], CW, CH, 3); g.stroke(); if (g.setLineDash) g.setLineDash([]); } else cardFace(i, p[0], p[1], 1, i > n ? 3 : held === i ? 1 : V("en") < COST[i] ? 2 : 0); if (i <= n) DS.hit("card:" + i, p[0] - 1.8, 190, 38.6, 50); }
  }

  // ---------- 器械 ----------
  function instruments(t, gs) {
    var w = V("wind"); w = w > 127 ? w - 256 : w; var ta = Math.max(-1.35, Math.min(1.35, w / 15)); vaneV += (ta - vane) * .05 + (Math.random() - .5) * .004 * Math.abs(w); vaneV *= .86; vane += vaneV;
    // 風見鶏
    var x = 262, y = 27; g.save(); g.translate(x, y); g.rotate(vane); g.strokeStyle = INK; g.lineWidth = 1.2; poly([0, 10, 0, -9]); g.stroke(); g.fillStyle = RED; poly([0, -12, -3.6, -6, 3.6, -6], 1); g.fill(); g.fillStyle = TEAL; poly([0, 5, -4, 11, 0, 9, 4, 11], 1); g.fill(); g.restore(); g.fillStyle = GOLD; circ(x, y, 1.8); g.fill(); g.strokeStyle = INK; g.lineWidth = .5; g.stroke();
    // 気圧計：嵐が近いほど左（低い）へ
    var near = gs.length ? gs[0].f : 99, pr = V("mode") === 2 ? Math.min(1, near / 40) * .75 + (V("tens") > 2 ? 0 : .25) : 1, tg = -2.2 + pr * 4.4; baro += (tg - baro) * .06; x = 298;
    g.strokeStyle = RED; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10.6, 2.4, 3.6); g.stroke(); g.strokeStyle = TEAL; g.beginPath(); g.arc(x, y, 10.6, -.5, .7); g.stroke();
    g.save(); g.translate(x, y); g.rotate(baro + Math.sin(t * 9) * .02 * (1 - pr)); g.strokeStyle = INK; g.lineWidth = 1.1; poly([0, 4, 0, -9.5]); g.stroke(); g.restore(); g.fillStyle = GOLD; circ(x, y, 1.8); g.fill();
    txt(W.wind, 262, 45, 7, "#e8d6a6", "center"); txt(pr < .45 ? W.near : W.baro, 298, 45, 7, pr < .45 ? "#ffb48a" : "#e8d6a6", "center");
    // 連鎖の振り子
    var ch = V("chain"), amp = Math.min(1.05, .08 + Math.max(ch, chainPk) * .085); pend2.a += (amp - pend2.a) * .08; var a = Math.sin(t * 3.4) * pend2.a, px = 280, py = 57, L = 34, bx = px + Math.sin(a) * L, by = py + Math.cos(a) * L;
    g.strokeStyle = "rgba(255,240,200,.25)"; g.lineWidth = .7; g.beginPath(); g.arc(px, py, L + 9, .45, 2.7); g.stroke(); for (var k = -4; k <= 4; k++) { var q = k * .27; poly([px + Math.sin(q) * (L + 7), py + Math.cos(q) * (L + 7), px + Math.sin(q) * (L + 10), py + Math.cos(q) * (L + 10)]); g.stroke(); }
    g.strokeStyle = "#d9a44a"; g.lineWidth = 1.2; poly([px, py, bx, by]); g.stroke(); g.fillStyle = "#d9a44a"; circ(px, py, 2.2); g.fill();
    rose(bx, by, 11 + Math.min(5, chainPk * .4), chainPk ? "#ffd766" : "#d9a44a", chainPk ? "#ff9d4a" : "#a97431", a + t * (chainPk ? 1.5 : .1)); g.fillStyle = "#7c211b"; circ(bx, by, 6.4); g.fill(); btxt(String(chainPk || V("best")), bx, by - 4.6, 8.5, CREAM, "center"); txt(chainPk ? W.chainNow : W.chainBest, 280, 106.5, 7, chainPk ? "#ffd766" : "#e8d6a6", "center");
    // 電気のびん
    shownEn += (V("en") - shownEn) * .15; var f = shownEn / Math.max(1, V("enmax", 40)); x = 251; y = 119; g.fillStyle = "rgba(190,225,230,.20)"; rr(x, y, 24, 50, 5); g.fill(); g.save(); rr(x + 1, y + 1, 22, 48, 4); g.clip(); var h = 47 * f; g.fillStyle = "#e9b43c"; g.beginPath(); g.moveTo(x, y + 60); for (k = 0; k <= 24; k += 3) g.lineTo(x + k, y + 49 - h + Math.sin(t * 4 + k * .6) * .9); g.lineTo(x + 24, y + 60); g.closePath(); g.fill(); g.fillStyle = "rgba(255,245,190,.75)"; for (k = 0; k < 5; k++) { var yy = (t * 9 + k * 11) % 50; if (yy < h) { circ(x + 4 + (k * 7) % 17, y + 49 - yy, .9); g.fill(); } } g.restore();
    g.strokeStyle = "#d8eef0"; g.lineWidth = 1; rr(x, y, 24, 50, 5); g.stroke(); g.fillStyle = "#c08a3c"; rr(x + 5, y - 4, 14, 5, 1.5); g.fill(); g.strokeStyle = "#e0b45c"; g.lineWidth = 1.1; poly([x + 12, y - 4, x + 12, y - 8]); g.stroke(); circ(x + 12, y - 9, 1.6); g.fill(); if (spark > 0) { spark--; g.strokeStyle = "#fff6b8"; poly([x + 12, y - 9, x + 16, y - 13, x + 13, y - 14, x + 18, y - 19]); g.stroke(); }
    btxt(String(V("en")), x + 12, y + 20, 11, CREAM, "center", "#5a3a14");
    // 町の灯
    for (k = 0; k < 8; k++) { var on = k < V("town"), hx = 281 + (k % 2) * 16, hy = 122 + (k >> 1) * 13.4; g.fillStyle = on ? "#f4e2b0" : "#223238"; g.fillRect(hx, hy + 4, 10, 6.4); g.fillStyle = on ? RED : "#2b3f46"; poly([hx - 1.6, hy + 4.4, hx + 5, hy - 1.4, hx + 11.6, hy + 4.4], 1); g.fill(); g.fillStyle = on ? (Math.sin(t * 5 + k * 2) > -.8 ? "#ffb52e" : "#ffd98a") : "#16242a"; g.fillRect(hx + 3.4, hy + 5.6, 3.2, 3.4); }
  }

  // ---------- 気象図の場面 ----------
  function nearest(gs, x, y) { var b = null, bd = 1e9; gs.forEach(function (q) { if (q.eta < 4 || q.y > MY + MH + 6) return; var d = Math.hypot((q.x - x) * .55, q.y - y); if (d < bd) { bd = d; b = q; } }); return b; }
  function laneAt(x) { return Math.max(0, Math.min(4, Math.round((x - lx(0)) / 45))); }
  function sec(q) { return Math.max(0, q.f * .2667); }
  function forecast(q, c) {
    if (!q) return "";
    return W.fore(W.kind[q.kind], q.count, q.lane + 1, sec(q).toFixed(0));
  }
  function chart(t) {
    var gs = groups(), vis = gs.filter(function (q) { return q.y < MY + MH + 14; }), x, i; pulses = pulses.filter(function (p) { return t - p.t < 1.4; });
    g.save(); g.beginPath(); g.rect(MX, MY, MW, MH - 1); g.clip(); isobars(vis, t);
    // 高気圧の印
    x = MX + 40 + Math.sin(t * .07) * 26; btxt(W.high, MX + MW - 30 + Math.sin(t * .05) * 12, MY + 96 + Math.cos(t * .06) * 14, 13, "rgba(44,116,128,.55)", "center"); g.restore();
    [5, 10, 15].forEach(function (s) { txt(W.sec(s), MX + MW + 3, ty(s / .2667) - 7.4, 6.4, "rgba(120,60,40,.85)", "right"); });
    vis.slice().reverse().forEach(function (q) { if (q.mod & 9) return; btxt(W.low, q.x + 22, q.y - 13, 7.5, "rgba(178,58,43,.8)", "center"); });
    // 近い群れと次の群れをつなぐ予想の糸（大鐘・追い風で重なったとき）
    for (i = 0; i + 1 < vis.length; i++) if (Math.abs(vis[i].f - vis[i + 1].f) < 5) { g.strokeStyle = RED; g.lineWidth = 1.1; if (g.setLineDash) g.setLineDash([3, 2]); poly([vis[i].x, vis[i].y, vis[i + 1].x, vis[i + 1].y]); g.stroke(); if (g.setLineDash) g.setLineDash([]); }
    vis.slice().reverse().forEach(function (q) { cluster(q, t, q === vis[0]); });
    // 図の上端＝上の空の入口．砦の刺繍帯と主人公の位置
    g.fillStyle = "#7c211b"; g.fillRect(MX - 5, MY - 13, MW + 9, 12.5); band(MX - 4, MY - 11, MW + 7, P2, 1.5, "#f3dfb2"); g.fillStyle = CREAM; g.fillRect(MX - 5, MY - 5.2, MW + 9, .7);
    var hx = MX + 2 + V("px", 128) / 256 * (MW - 4); g.fillStyle = CREAM; circ(hx, MY - 7, 6); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1; g.stroke(); if (DS.img.creatures) g.drawImage(DS.img.creatures, 14 * 18, 0, 18, 18, hx - 7.4, MY - 14.6, 14.8, 14.8);
    // 予報の文
    var foc = null, y = MY + MH + .5; if (drag || held) foc = nearest(gs, drag ? drag.x : lx(2), drag ? drag.y - 14 : MY + 30); if (!foc) foc = vis[0];
    g.fillStyle = "rgba(255,250,232,.94)"; rr(MX - 2, y - 9.5, MW + 3, 14, 2); g.fill(); g.strokeStyle = "rgba(120,80,50,.5)"; g.lineWidth = .6; g.stroke();
    if (V("boss")) txt(V("bopen") ? W.bossOpen : W.bossTip(W.boss[V("boss")]), MX + 3, y - 7, 8.6, RED);
    else if (noteT > t) txt(note, MX + 3, y - 7.2, 9, RED); else if (held && !drag) txt(W.card[held].n + W.colon + W.card[held].t, MX + 3, y - 7, 8.6, INK); else if (foc) txt(forecast(foc), MX + 3, y - 7.2, 9, INK); else txt(W.calm, MX + 3, y - 7.2, 9, INK);
    // つまんでいる札
    if (drag) {
      var tg = drag.y < 186 ? nearest(gs, drag.x, drag.y - 14) : null; drag.tg = tg;
      if (tg) { var tx = lx(laneAt(drag.x)); g.fillStyle = "rgba(224,166,60,.20)"; g.fillRect(tx - 21, MY, 42, MH - 10); g.strokeStyle = RED; g.lineWidth = 1.2; if (g.setLineDash) g.setLineDash([3, 2.2]); g.beginPath(); g.moveTo(drag.x, drag.y - 20); g.quadraticCurveTo((drag.x + tg.x) / 2, Math.min(drag.y - 20, tg.y) - 10, tg.x, tg.y); g.stroke(); circ(tg.x, tg.y + 1, 17 + Math.sin(t * 8) * 1.4); g.stroke(); if (g.setLineDash) g.setLineDash([]); }
      cardFace(held, drag.x - CW / 2, drag.y - 14 - CH / 2, 1.16, 1); var tip = tg ? W.card[held].t : W.drop; g.fillStyle = "rgba(58,42,34,.92)"; var tw = Math.min(200, DS.sysW(tip, 8.6) + 10), bx = Math.max(4, Math.min(316 - tw, drag.x - tw / 2)), by = Math.max(2, drag.y - 52); rr(bx, by, tw, 13, 3); g.fill(); txt(tip, bx + 5, by + 2.2, 8.6, CREAM);
    }
    Object.keys(stamps).forEach(function (k) { var s = stamps[k], a = t - s.t; if (a > 1.1) { delete stamps[k]; return; } var z = a < .16 ? 2.2 - a * 7.5 : 1; g.globalAlpha = a > .7 ? 1 - (a - .7) / .4 : .95; g.save(); g.translate(s.x, s.y); g.rotate(-.12); g.fillStyle = "rgba(178,58,43,.9)"; circ(0, 0, 13 * z); g.fill(); g.strokeStyle = CREAM; g.lineWidth = 1; circ(0, 0, 11.2 * z); g.stroke(); icon(s.c, 0, 0, .95 * z, CREAM, "#ffd98a"); g.restore(); g.globalAlpha = 1; btxt(W.card[s.c].s + W.bang, s.x, s.y - 25 - a * 6, 10, RED, "center", CREAM); });
    if (V("pause")) veil(W.pause[0], W.pause[1]);
    // 1 面：指の見本
    if (demoOn(vis)) ghost(t, vis);
    return gs;
  }
  function demoOn(vis) { return V("mode") === 2 && V("stage") === 0 && !everPut && !drag && !held && vis.length > 0 && vis[0].eta >= 6; }
  function ghost(t, vis) {
    var a = (t % 2.6) / 2.6, p = cardPos(1, 8), q = vis[0], x0 = p[0] + CW / 2, y0 = p[1] + 20, k = Math.max(0, Math.min(1, (a - .15) / .5)); k = k * k * (3 - 2 * k); var x = x0 + (q.x - x0) * k, y = y0 + (q.y + 12 - y0) * k; g.globalAlpha = a > .8 ? (1 - a) * 5 : .92; if (k > 0) cardFace(1, x - CW / 2, y - 14 - CH / 2, .9, 1);
    g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 2.4, y); g.quadraticCurveTo(x, y - 5, x + 2.6, y); g.lineTo(x + 3, y + 8); g.quadraticCurveTo(x + 11, y + 8, x + 10, y + 15); g.lineTo(x + 8, y + 22); g.lineTo(x - 3, y + 22); g.quadraticCurveTo(x - 9, y + 14, x - 6, y + 11); g.lineTo(x - 2.4, y + 13); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = "rgba(124,33,27,.94)"; rr(62, 118, 122, 17, 4); g.fill(); btxt(W.demo, 123, 121.5, 9.4, CREAM, "center");
  }
  function veil(a, b) { g.fillStyle = "rgba(40,26,20,.72)"; rr(46, 64, 156, 48, 6); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1; rr(49, 67, 150, 42, 4); g.stroke(); btxt(a, 124, 73, 15, CREAM, "center"); txt(b, 124, 94, 8.6, "#f3dfb2", "center"); }

  // ---------- 記録の布（題名・物語・結果・おわり） ----------
  var MEDC = [["#f08a6a", "#7a3a8c"], ["#f0c84a", "#3f8fd0"], ["#5fa86a", "#2f5a6a"], ["#ff9a3c", "#b03a2a"], ["#ffe08a", "#2c3a78"], ["#dff0ff", "#6a8ad0"], ["#7af0b8", "#8a4ad0"], ["#ffd24a", "#5a2a8a"]];
  function sampler(t) {
    var i, m = V("mode"), top = m === 0 || m === 6, st = m === 6 ? V("page") : V("stage"); g.fillStyle = "rgba(0,0,0,.4)"; rr(13, 9, 300, 172, 4); g.fill(); g.fillStyle = "#efe2c2"; rr(10, 6, 300, 172, 3); g.fill(); g.fillStyle = "rgba(160,120,70,.10)"; for (i = 0; i < 100; i++) { g.fillRect(10 + i * 3, 6, 1, 172); if (i < 58) g.fillRect(10, 6 + i * 3, 300, 1); }
    band(16, 10, 288, P1, 1.3, RED); band(16, 164.6, 288, P1, 1.3, RED);
    btxt(m === 0 || m === 6 ? W.title : m === 4 ? W.lost : m === 5 ? W.end : m === 3 ? W.won : (V("page") > 7 ? W.calmed : W.next(W.sky[st])), 160, 24, 15, "#7c211b", "center");
    for (i = 0; i < 8; i++) {
      var x = 41 + (i % 4) * 79, y = 67 + (i >> 2) * 54, q = rec(i), done = !!q, c = MEDC[i], cur = i === st && m !== 0 && m !== 5; if (m === 5) done = true;
      if (cur) { g.strokeStyle = GOLD; g.lineWidth = 2; circ(x, y, 21 + Math.sin(t * 4)); g.stroke(); }
      g.fillStyle = done ? c[1] : "#d9c8a0"; circ(x, y, 18); g.fill(); if (done) { rose(x, y, 16, c[0], "#fff3d0", m === 5 ? t * .4 : 0); } else { g.strokeStyle = "#a8926a"; g.lineWidth = .8; if (g.setLineDash) g.setLineDash([2, 2]); circ(x, y, 14); g.stroke(); if (g.setLineDash) g.setLineDash([]); btxt(String(i + 1), x, y - 6, 11, "#a8926a", "center"); }
      if (top && open(i)) { DS.hit("st:" + i, x - 30, y - 22, 60, 50); if (!q) { g.strokeStyle = RED; g.lineWidth = 1.2; circ(x, y, 19.5 + Math.sin(t * 4) * .8); g.stroke(); } }
      if (q) { g.fillStyle = CREAM; circ(x + 15, y - 12, 7.5); g.fill(); g.strokeStyle = RED; g.lineWidth = 1; g.stroke(); btxt("CBAS"[q.rank], x + 15, y - 17.5, 10, RED, "center"); }
      txt(q ? W.rec(q.chain, q.score * 10) : V("lang") ? W.sky[i] : W.sky[i].replace(/ /g, ""), x, y + 20, 7, INK, "center");
      if (q) for (var k = 0; k <= q.diff; k++) { g.strokeStyle = RED; g.lineWidth = .9; cross(x - 15 + (k - q.diff / 2) * 4.4, y - 15.5, 1.5); }      // 難しさの縫い目（1〜3）
    }
  }
  function open(i) { return i === 0 || !!rec(i - 1); }
  function rec(i) { var f = V("r" + i + "_flag"); return f & 128 ? { score: V("r" + i + "_lo") | V("r" + i + "_hi") << 8, chain: V("r" + i + "_chain"), rank: f & 3, diff: f >> 4 & 3 } : null; }      // 記録は本体の電池 RAM が持つ
  function patch(id, x, w, s, on) {       // 布のボタン
    g.fillStyle = "rgba(0,0,0,.3)"; rr(x + 1, 218, w, 18, 3); g.fill(); g.fillStyle = on ? CREAM : "#a8453a"; rr(x, 216.5, w, 18, 3); g.fill(); g.strokeStyle = on ? GOLD : "#d99a7a"; g.lineWidth = on ? 1.5 : .7; if (!on && g.setLineDash) g.setLineDash([2, 1.6]); rr(x + 1.6, 218.1, w - 3.2, 14.8, 2); g.stroke(); if (!on && g.setLineDash) g.setLineDash([]);
    btxt(s, x + w / 2, 220.4, 9.4, on ? "#7c211b" : CREAM, "center"); DS.hit(id, x - 2, 212, w + 4, 28);
  }
  function lower(t) {       // 敷布の上の案内
    var m = V("mode"), n = V("page") + 1;
    if (m === 1 && n <= 8) { cardFace(n, 20, 199, 1, 1); btxt(W.newCard(W.card[n].n), 64, 201, 12, CREAM, "left", "#5b1712"); txt(W.card[n].t, 64, 218, 9.6, "#f8e6bc"); }
    else if (m === 0 || m === 6) {        // 題名：難しさと言葉
      btxt(rec(0) ? W.go.t[0] : W.go.t[1], 160, 200.5, 11, CREAM, "center", "#5b1712"); for (var d = 0; d < 3; d++) patch("df:" + d, 8 + d * 72, 68, W.diff[d], V("diff") === d); patch("lang", 236, 76, W.other, false);
    } else { var s = m === 3 ? [W.go.r, W.go.r2(V("town"), V("best"))] : m === 4 ? W.go.o : m === 1 ? W.go.s : W.go.e; btxt(s[0], 160, 203, 12.5, CREAM, "center", "#5b1712"); txt(s[1], 160, 221, 9, "#f8e6bc", "center"); }
    if (m === 0 || m === 6) { g.fillStyle = "#efe2c2"; g.fillRect(13, 163.6, 294, 11.4); txt(W.how, 160, 164.6, 7.6, "#7c211b", "center"); }
    if (m === 0) for (var k = 0; k < 9; k++) creature([0, 1, 2, 4, 7, 9, 5, 12, 13][k], (k * 38 + t * 14) % 342 - 10, 157 + Math.sin(t * 3 + k) * 1.5, .72, (t * 4 + k) & 1);
  }

  // ---------- つながり ----------
  function say(s, d) { note = s; noteT = now() + (d || 2.2); }
  function update() {
    var t = now(); lastT = t; words(); if (!ok()) { pend = null; return; }
    // 初めての起動（電池の記録がまだ無い）では，アプリの言葉で始める．選んだあとは本体の設定に従う
    if (!V("saved") && (V("mode") === 0 || V("mode") === 6)) { var al = ""; try { al = window.emulink && emulink.lang ? String(emulink.lang()) : ""; } catch (e) {} if (!al && DS.lang !== "ja") al = DS.lang; if (al && t - askLang > .5) { askLang = t; DS.write(0x6A9, al.slice(0, 2) === "ja" ? 2 : 1); } }
    if (V("mode") === 2) { if (V("autoSet") === undefined && (polls++ % 6) === 0) DS.write(0x6A7, 180); }
    if (pend) {
      if (V("ack") === pend.seq) {
        var a = V("ans"); if (a === 1) { everPut = true; var k = pend.key; stamps[k + t] = { t: t, x: lx(pend.lane), y: pend.y, c: pend.card }; pulses.push({ t: t, x: lx(pend.lane), y: pend.y }); say(W.done(W.card[pend.card], W.kind[pend.kind]), 2.6); if (DS.buzz) DS.buzz(25); }
        else say(["", "", W.no.bad, W.no.poor(COST[pend.card]), W.no.late][a] || W.no.other); pend = null;
      } else if (t - pend.t > 1.5) { pend = null; say(W.no.retry); }
    }
    if (V("mode") !== 2) { drag = null; held = 0; dispX = {}; dispY = {}; }
    var c = V("cev"); if (lastCev >= 0 && c !== lastCev) { spark = 10; pulses.push({ t: t, x: MX + V("px") / 256 * MW, y: MY }); } lastCev = c;
    if (V("chain") > 1) { chainPk = V("chain"); } else chainPk = 0;
  }
  function order(card, q, lane) {
    if (pend) return; if (V("en") < COST[card]) { say(W.no.poor(COST[card])); return; }
    var seq = (V("ack") + 1) & 255; pend = { seq: seq, t: now(), card: card, lane: lane, kind: q.kind, key: q.key, y: Math.min(MY + MH - 20, q.y) }; DS.writes([[0x6A1, card], [0x6A2, lane], [0x6A3, q.i], [0x6A4, q.token], [0x6A0, seq]]);
  }
  function draw(gg, v, tick) {
    g = gg; var S = Math.max(1, Math.round((document.getElementById("c") || {}).width / 320) || 1); if (!bg || bgS !== S) drawBg(S); g.drawImage(bg, 0, 0, 320, 240); var t = now(); words();
    if (!ok()) { btxt(W.wait, 123, 84, 12, INK, "center"); return; }
    if (V("mode") === 2) { var gs = chart2(t); } else { DS.hit("go", 0, 0, 320, 240); sampler(t); lower(t); }
  }
  function chart2(t) { tray(t); var gs0 = plan().sort(function (a, b) { return a.eta - b.eta; }); instruments(t, gs0); if (V("mode") === 2) DS.hit("map", 0, 0, 243, 186); return chart(t); }
  function tap(id, x, y) {
    if (!ok()) return; if (V("mode") !== 2) { if (id && id.indexOf("st:") === 0) { DS.write(0x6A8, +id.slice(3) + 1); return; } if (id && id.indexOf("df:") === 0) { DS.write(0x6AA, +id.slice(3) + 1); return; } if (id === "lang") { DS.write(0x6A9, V("lang") ? 2 : 1); return; } if (id === "go" && DS.ext) DS.press("start", 4); return; }
    if (id && id.indexOf("card:") === 0) { var c = +id.slice(5); if (V("en") < COST[c]) say(W.no.poor(COST[c])); drag = { x: x, y: y, x0: x, y0: y }; held = c; return; }
    if (id === "map" && held) { drop(x, y); return; }
    if (id === "map") { var q = nearest(groups(), x, y); if (q) say(W.kind[q.kind] + W.colon + W.hint[q.kind], 2.4); }
  }
  function drop(x, y) { var gs = groups(), q = nearest(gs, x, y); if (q) { order(held, q, laneAt(x)); } else say(W.no.none); held = 0; drag = null; }
  function pos(e) { var c = document.getElementById("c"), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function init() {
    if (!window.addEventListener || !window.PointerEvent) return;
    addEventListener("pointermove", function (e) { if (!drag) return; var p = pos(e); drag.x = p[0]; drag.y = p[1]; e.preventDefault(); }, { passive: false });
    addEventListener("pointerup", function (e) { if (!drag) return; var p = pos(e), far = Math.hypot(p[0] - drag.x0, p[1] - drag.y0) > 12; if (!far) { drag = null; return; } if (p[1] < 186 && p[0] < 246) drop(p[0], p[1] - 14); else { drag = null; held = 0; } });
    addEventListener("pointercancel", function () { drag = null; held = 0; });
    if (DS.q.get("script") || DS.q.get("mock") || DS.q.get("data")) return;
    (function loop() { DS.redraw(); setTimeout(loop, 33); })();
  }
  DS.dbg = function () { return { held: held, pend: pend, rec: [0, 1, 2, 3, 4, 5, 6, 7].map(rec).filter(Boolean), lang: V("lang"), note: note, plan: ok() ? plan().map(function (q) { return [q.i, q.eta, q.lane, q.kind, q.count, q.mod, lx(q.lane), ty(q.f)]; }) : [] }; };
  DS._test = function (o) { if (o.drag) { held = o.card; drag = { x: o.drag[0], y: o.drag[1], x0: 0, y0: 0 }; } };
  DS.start({ assets: { creatures: "assets/creatures.png" }, init: init, update: update, draw: draw, tap: tap });
})();
