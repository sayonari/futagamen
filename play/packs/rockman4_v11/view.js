/* ロックマン3〜6 の見た目（4本で同じ物を置く）．中身の仕組み（持ち替え・パスワード）は app.js．色は いまの武器から作る
 *  RV.make(M) … M は app.js が渡す「見るための口」： order，weapons（s＝短い名前），own，energy，max，cur，inPlay，life，lives，etank，mtank，stage，stages，pos（[画面, x, y]），
 *    boss（ボス戦なら {id,name,hp,weak:[[武器,減る体力]]}），bosses（name, weak, get, letter），done，route（おすすめの順），msg，pending，request，useE，useM，charge，pw，save，extra
 *  面の図は window.RM_MAP（build.py が ROM から作る）：st[面]＝{s: 画面の中身, o: 画面の並び, p: 置き場所, b: 置いてある物}
 */
window.RV = (function () {
  "use strict";
  var R = {}, M, tab = +(DS.q.get("tab") || 0), pick = -1, zoom = 0, shown = -1, wipe = null, armE = 0, armM = 0, flash = 0, INK = "#080c18", GOLD = "#ffe14a";
  var KIND = { E: ["E缶", "#2a7af0"], M: ["M缶", "#e03a5a"], "1": ["1UP", "#30b0f0"], L: ["体力 大", "#ff9a2a"], l: ["体力", "#ff9a2a"], W: ["武器エネルギー 大", "#30c8f8"], w: ["武器エネルギー", "#30c8f8"], V: ["文字板", "#ffd23c"], S: ["とくべつ", "#ff5ad0"] };
  // ---- 色 ----
  function rgb(w, n) { var h = window.RM_ROM && RM_ROM.rgb[w] ? RM_ROM.rgb[w][n || 0] : "#2878e8"; return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function mix(c, d, t) { return "rgb(" + c.map(function (v, i) { return Math.round(v + (d[i] - v) * t); }).join(",") + ")"; }
  function vivid(w) { var a = rgb(w, 0), b = rgb(w, 1), s = function (c) { return Math.max.apply(0, c) - Math.min.apply(0, c); }; return s(a) >= s(b) ? a : b; }
  function tone(w, t) { var c = vivid(w); return t < 0 ? mix(c, [6, 8, 20], -t) : mix(c, [255, 255, 255], t); }
  function grad(g, x0, y0, x1, y1, L) { var q = g.createLinearGradient(x0, y0, x1, y1); if (!q) return L[0]; L.forEach(function (c, i) { q.addColorStop(i / (L.length - 1), c); }); return q; }
  function paint(w) {
    K.draw(K.cache("bg" + w, 320, 240, function (g) {
      var i, x; g.fillStyle = grad(g, 0, 0, 320, 240, [tone(w, 0.15), tone(w, -0.22), tone(w, -0.6)]); g.fillRect(0, 0, 320, 240); g.fillStyle = "#fff"; for (i = -3; i < 9; i++) { g.globalAlpha = i & 1 ? 0.07 : 0.14; x = i * 50; g.beginPath(); g.moveTo(x, 240); g.lineTo(x + 24, 240); g.lineTo(x + 164, 0); g.lineTo(x + 140, 0); g.fill(); }
      g.globalAlpha = 0.25; g.strokeStyle = g.fillStyle = tone(w, 0.6); g.lineWidth = 0.8; for (i = 0; i < 22; i++) { x = (i * 71 % 40) * 8; var y = (i * 47 % 28) * 8, a = 16 + (i * 13 % 5) * 8, b = i & 1 ? 8 : -8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + a, y); g.lineTo(x + a + 8, y + b); g.lineTo(x + a + 30, y + b); g.stroke(); g.beginPath(); g.arc(x, y, 1.7, 0, 6.3); g.fill(); }
    }, 2), 0, 0);
  }
  function ground(V) {                    // 武器が替わると，さわった札から新しい色が広がる
    var w = M.cur(V), g = DS.g; if (shown < 0) shown = w; if (shown !== w) { var c = R.at && R.at[w] || [160, 120]; wipe = { from: shown, t: 0, at: c }; shown = w; } if (!wipe) return paint(w);
    var t = ++wipe.t / 8; paint(wipe.from); g.save(); g.beginPath(); g.arc(wipe.at[0], wipe.at[1], 12 + t * 340, 0, 6.3); g.clip(); paint(w); g.restore(); if (t >= 1) wipe = null;
  }
  // ---- 部品 ----
  function plate(x, y, w, h, line, fill, lw) { K.box(x, y + 1.4, w, h, 6, "rgba(0,0,0,.35)"); K.box(x, y, w, h, 6, fill || "rgba(6,10,26,.82)", line || "rgba(255,255,255,.6)", lw || 1.2); }
  function rock(w, x, y, z, al) { var im = DS.img.rock, g = DS.g; if (!im || !im.width) return; var a = g.globalAlpha; g.globalAlpha = a * (al === undefined ? 1 : al); g.imageSmoothingEnabled = false; g.drawImage(im, w * 24, 0, 24, 24, x, y, z, z); g.globalAlpha = a; }
  function face(i, x, y, z, dim, line) { var g = DS.g, im = DS.img.faces; g.fillStyle = INK; g.fillRect(x - 2, y - 2, z + 4, z + 4); g.fillStyle = line || "#fff"; g.fillRect(x - 1, y - 1, z + 2, z + 2); g.fillStyle = "#101a38"; g.fillRect(x, y, z, z); if (i >= 0 && i < 8 && im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, i * 32, 0, 32, 32, x, y, z, z); } else K.t(M.badge(i), x + z / 2, y + z * 0.12, z * 0.72, "#ff5a40", { a: "c", o: "#fff", ow: z / 14, f: "serif" }); if (dim) { g.fillStyle = "rgba(6,8,20,.62)"; g.fillRect(x, y, z, z); } }
  function bar(x, y, w, h, v, max, c) { var g = DS.g, q = (w - 3) / max, i; g.fillStyle = INK; g.fillRect(x, y, w, h); g.fillStyle = "#fff"; g.fillRect(x + 0.7, y + 0.7, w - 1.4, h - 1.4); g.fillStyle = "#0a0e1c"; g.fillRect(x + 1.3, y + 1.3, w - 2.6, h - 2.6); for (i = 0; i < v && i < max; i++) { g.fillStyle = c; g.fillRect(x + 1.7 + i * q, y + 1.7, q - 0.5, h - 3.4); g.fillStyle = "rgba(255,255,255,.45)"; g.fillRect(x + 1.7 + i * q, y + 1.7, q - 0.5, (h - 3.4) * 0.35); } }
  function can(k, x, y, z, on) { var g = DS.g, c = KIND[k][1]; g.save(); g.translate(x, y); g.scale(z, z); K.box(-1, -1, 13, 17, 3.2, INK); K.box(0, 0, 11, 15, 2.4, on === false ? "#4c5464" : "#dce8f4"); g.fillStyle = on === false ? "#30384a" : c; g.fillRect(0, 3, 11, 9.4); K.t(k, 5.5, 2.6, 9.4, on === false ? "#6c7484" : "#fff", { a: "c" }); g.restore(); }
  function item(k, x, y, z) {             // 面の図に置く絵．z＝大きさ
    var g = DS.g, s = z / 16; if (k === "E" || k === "M") return can(k, x - 5.5 * s, y - 7.5 * s, s); g.lineWidth = 1.2; g.strokeStyle = INK;
    if (k === "1") { rock(0, x - z * 0.62, y - z * 0.62, z * 1.24); return; } var big = k === "L" || k === "W" || k === "V" || k === "S", r = z * (big ? 0.42 : 0.26); g.fillStyle = KIND[k][1]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, 7); g.fill(); if (k === "V") K.t("字", x, y - z * 0.3, z * 0.56, "#7a3a00", { a: "c" }); if (k === "S") K.t("!", x, y - z * 0.36, z * 0.66, "#fff", { a: "c" });
  }
  // ---- 面の図 ----
  function map(s) { return window.RM_MAP && RM_MAP.st[s] && RM_MAP.st[s].p.length ? RM_MAP.st[s] : null; }
  function cell(s, k, z) {
    var S = map(s), id = S.o[k]; if (!S.s[id]) return null; return K.cache("c" + [s, id, z], 256 * z, 240 * z, function (g) { var q = S.s[id], y0 = RM_MAP.y[s]; g.scale(z, z); g.imageSmoothingEnabled = true; for (var i = 0; i < 240; i++) { var t = q.charCodeAt(i) - 256; g.drawImage(DS.img.tiles, (t & 15) * 16, y0 + (t >> 4) * 16, 16, 16, (i & 15) * 16, (i >> 4) * 16, 16.4, 16.4); } }, z < 0.12 ? 4 : 2.6);
  }
  function box(S) { if (!S.box) { var a = S.p.map(function (q) { return q[0]; }), b = S.p.map(function (q) { return q[1]; }); S.box = [Math.min.apply(0, a), Math.min.apply(0, b), Math.max.apply(0, a) + 1, Math.max.apply(0, b) + 1]; } return S.box; }
  function area(s, V, x0, y0, w, h, cx, cy, z, small) {      // (cx, cy)＝図の中心に来る場所（画面を 1 とする）
    var S = map(s), g = DS.g, X = function (v) { return x0 + w / 2 + (v - cx) * 256 * z; }, Y = function (v) { return y0 + h / 2 + (v - cy) * 240 * z; }, t = DS.tick, P = M.pos(V), here = M.inPlay(V) && M.stage(V) === s && S.p[P[0]];
    g.save(); K.path(g, x0, y0, w, h, 5); g.clip(); g.fillStyle = "#0a1028"; g.fillRect(x0, y0, w, h); g.strokeStyle = "rgba(120,160,255,.14)"; g.lineWidth = 1; for (var i = 0; i < w; i += 16) { g.beginPath(); g.moveTo(x0 + i, y0); g.lineTo(x0 + i, y0 + h); g.stroke(); }
    S.p.forEach(function (q, k) { var u = X(q[0]), v = Y(q[1]); if (u > x0 + w || u + 256 * z < x0 || v > y0 + h || v + 240 * z < y0) return; var c = cell(s, k, z); if (c) K.draw(c, u, v); if (!c) { g.fillStyle = "#223"; g.fillRect(u, v, 256 * z, 240 * z); } });
    var last = S.p[S.p.length - 1], end = S.e; last = S.p[end] || last;        // e＝-1 は，ボスの場所を決められない面（カプセルの部屋）
    S.b.forEach(function (o) { var q = S.p[o[0]]; if (!q) return; var u = X(q[0] + o[1] / 256), v = Y(q[1] + o[2] / 240); if (u < x0 - 8 || u > x0 + w + 8 || v < y0 - 8 || v > y0 + h + 8) return; if (o[3] === "e") { if (small) return; g.fillStyle = "#ff4a2a"; g.strokeStyle = "#fff"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(u, v - 4); g.lineTo(u + 4, v + 3); g.lineTo(u - 4, v + 3); g.closePath(); g.fill(); g.stroke(); } else if (!small || "EM1VS".indexOf(o[3]) >= 0) item(o[3], u, v, small ? 12.5 : o[3] === "l" || o[3] === "w" ? 11 : 15); });
    var f = Math.max(13, Math.min(26, 120 * z)); if (end >= 0) face(s, X(last[0] + 0.55) - f / 2, Y(last[1] + 0.5) - f / 2, f, s < 8 && M.done(V, s), GOLD);
    if (S.x) { var o2 = S.p[S.x], ox = X(o2[0] + 0.55), oy = Y(o2[1] + 0.5); face(s, ox - f / 2, oy - f / 2, f, true, "#8a92b0"); K.t("×", ox, oy - f * 0.62, f * 1.1, "#ff5a40", { a: "c", o: "#fff", ow: 2 }); item("V", X(last[0] + 0.55) + f * 0.55, Y(last[1] + 0.5) - f * 0.55, Math.max(12, f * 0.7)); }      // ボスの部屋が2つある面（6）：文字板がもらえる方に印
    if (small) { K.box(X(S.p[0][0]) + 1, Y(S.p[0][1]) + 1, 12, 12, 6, "#2ad05a", "#fff", 1); K.t("S", X(S.p[0][0]) + 7, Y(S.p[0][1]) + 2, 9, "#fff", { a: "c" }); }
    if (here) { var u2 = X(here[0] + P[1] / 256), v2 = Y(here[1] + P[2] / 240), r = small ? 15 : 21; g.strokeStyle = GOLD; g.lineWidth = 2; g.beginPath(); g.arc(u2, v2, r * 0.6 + (t >> 1 & 3), 0, 7); g.stroke(); rock(M.cur(V), u2 - r / 2, v2 - r * 0.62, r); }
    // 次の画面が 上・下・右 のどこか（いまいる部屋の出口）
    if (here && !small) { var n = P[0], a = S.p[n], nx; while (S.p[n + 1] && S.p[n + 1][1] === a[1] && S.p[n + 1][0] >= S.p[n][0] && S.p[n + 1][0] - S.p[n][0] <= 1) n++; nx = S.p[n + 1]; if (nx && S.p[n]) { var ex = X(S.p[n][0] + 0.5), ey = Y(S.p[n][1]), up = nx[1] < S.p[n][1], dn = nx[1] > S.p[n][1]; if (up || dn) { ex = Math.max(x0 + 12, Math.min(x0 + w - 12, ex)); K.box(ex - 11, up ? y0 + 2 : y0 + h - 20, 22, 18, 6, GOLD, "#a01010", 1.6); K.arrow(g, ex, (up ? y0 + 12 : y0 + h - 12) + (t >> 2 & 1), up ? -1.57 : 1.57, 6, "#a01010"); } } }
    g.restore(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; K.path(g, x0, y0, w, h, 5); g.stroke();
  }
  // ---- 見出し ----
  function header(V) {
    var w = M.cur(V), g = DS.g, play = M.inPlay(V), e = M.etank(V), x, hot = play && M.life(V) < 12 && M.life(V) > 0; rock(w, 3, 2, 28); K.t(M.weapons[w].name, 34, 2, 15.5, "#fff", { o: INK, ow: 3.2, w: 146 }); K.t(play || M.onStage(V) ? M.stageName(V) : M.title, 35, 19, 10, tone(w, 0.8), { o: INK, ow: 2.4, w: 146 });
    x = M.mtank ? 184 : 206; tank("E", "tank:E", x, e, armE, hot); if (M.mtank) tank("M", "tank:M", x + 46, M.mtank(V), armM, false); plate(276, 3, 41, 25); rock(0, 277, 4, 19); K.t("" + M.lives(V), 313, 7, 16, "#fff", { a: "r" });
    function tank(k, id, x, n, arm, hot) { var W = M.mtank ? 43 : 66; plate(x, 3, W, 25, arm > 0 ? GOLD : hot && n && DS.tick & 4 ? "#ff6040" : n ? "#a8d0ff" : 0, arm > 0 ? "rgba(150,110,0,.9)" : 0, arm > 0 || hot && n ? 2.2 : 1.2); can(k, x + 6, 8, 1, n > 0); K.t(M.mtank ? "" : k + "缶", x + 22, 9.5, 11, n ? "#fff" : "#8a92a8", { w: 22 }); K.t("" + n, x + W - 5, 7, 16, n ? "#fff" : "#8a92a8", { a: "r" }); DS.hit(id, x - 2, 0, W + 4, 31); }
  }
  // ---- 武器 ----
  function weapons(V) {
    var n = M.order.length, cols = n > 12 ? 5 : 4, w = (316 - (cols - 1) * 3) / cols, rows = Math.ceil(n / cols), h = (110 - (rows - 1) * 3) / rows, g = DS.g, c = M.cur(V), B = M.boss(V), good = {}, i; R.at = {}; if (B) B.weak.forEach(function (q, j) { if (q[1] >= 2 && j < 3) good[q[0]] = q[1]; });
    M.order.forEach(function (k, j) {
      var x = 2 + j % cols * (w + 3), y = 102 + (j / cols | 0) * (h + 3), own = M.own(V, k), on = k === c, W = M.weapons[k], e = M.energy(V, k), wait = M.pending() === k, demo = !M.onStage(V); R.at[k] = [x + w / 2, y + h / 2];
      K.box(x, y + 1.4, w, h, 6, "rgba(0,0,0,.4)"); K.box(x, y, w, h, 6, own || demo ? grad(g, 0, y, 0, y + h, [tone(k, 0.35), tone(k, -0.12), tone(k, -0.45)]) : "rgba(20,24,44,.75)", on ? "#fff" : wait && DS.tick & 2 ? GOLD : good[k] && own ? "#ff5a3a" : own ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.2)", on || good[k] && own ? 2.6 : 1.2);
      if (!own && !demo) { rock(k, x + 2, y + (h - 24) / 2, 24, 0.22); K.t(W.s, x + 26, y + h / 2 - 7, 11.5, "#8a92b0", { w: w - 30 }); } else { rock(k, x + 1, y + (h - 25) / 2 - 1, 25, demo && !own ? 0.85 : 1); K.t(W.s, x + 26, y + 5, 12.5, "#fff", { o: "rgba(0,0,0,.65)", ow: 2.6, w: w - 30 }); if (own && W.gauge !== false && k) bar(x + 26, y + h - 12, w - 31, 8, e, M.max, e < 6 ? "#ff5a3a" : GOLD); else K.t(k ? "∞" : M.charge ? "" : "∞", x + w - 6, y + h - 16, 14, "#fff", { a: "r", o: INK, ow: 2 }); if (!k && M.charge && own) bar(x + 26, y + h - 12, w - 31, 8, Math.round(M.charge(V) * 14), 14, M.charge(V) >= 1 ? DS.tick & 2 ? "#fff" : GOLD : "#5ad0ff"); }
      if (on) { g.save(); g.globalAlpha = 0.6 + 0.4 * Math.sin(DS.tick * 0.35); K.box(x - 1, y - 1, w + 2, h + 2, 7, null, GOLD, 1.8); g.restore(); } if (good[k] && own && !on) { K.box(x + w - 19, y - 3, 21, 13, 6, "#ff3a1a", "#fff", 1); K.t("効く", x + w - 8.5, y - 1, 8.5, "#fff", { a: "c" }); } DS.hit("w:" + k, x - 1, y - 1, w + 2, h + 2);
    });
  }
  function battle(V, B) {
    var g = DS.g, hp = M.life(V), i, W = B.weak.slice(0, 4); plate(2, 33, 316, 65, "#ff6a4a", "rgba(40,6,20,.88)", 2); face(B.face, 8, 39, 40); K.t(B.name, 54, 36, 14, "#fff", { w: 97 }); K.t("" + B.hp, 176, 34, 18, GOLD, { a: "r" }); bar(54, 53, 123, 10, B.hp, M.max, "#ff5a3a"); K.t("じぶん", 8, 83.5, 10, "#a8d0ff", { w: 40 }); bar(50, 83, 104, 10, hp, M.max, hp < 9 && DS.tick & 4 ? "#ff5a3a" : "#ffe14a"); K.t("" + hp, 177, 79, 16, hp < 9 ? "#ff7a5a" : "#fff", { a: "r" });
    K.t(W.length ? "効く 武器（さわると 持ち替え）" : B.hp < M.max ? "もうすぐ はじまる！" : "効く 武器の 表が ない 相手", 184, 36, 9.5, "#ffc8a8", { w: 130 }); W.forEach(function (q, j) { var x = 183 + (j & 1) * 67, y = 48 + (j >> 1) * 24.5, own = M.own(V, q[0]), on = M.cur(V) === q[0]; K.box(x, y, 65, 22.5, 5, own ? tone(q[0], -0.15) : "rgba(30,34,54,.9)", on ? GOLD : own ? "#fff" : "#556", on ? 2.2 : 1); rock(q[0], x + 1, y + 1, 20, own ? 1 : 0.35); K.t(M.weapons[q[0]].s, x + 21, y + 5.5, 10, own ? "#fff" : "#8a92b0", { w: 27 }); K.t(q[1] === 99 ? "止" : "-" + q[1], x + 62, y + 4.5, 12, own ? GOLD : "#8a92b0", { a: "r" }); DS.hit("w:" + q[0], x, y - 1, 65, 25); });
  }
  function next(V) { for (var i = 0; i < M.route.length; i++) if (!M.done(V, M.route[i])) return M.route[i]; return -1; }
  function rest(V) { if (!M.fill) return; var n = M.order.length, cols = n > 12 ? 5 : 4, w = (316 - (cols - 1) * 3) / cols, rows = Math.ceil(n / cols), h = (110 - (rows - 1) * 3) / rows, j = n % cols; if (j) M.fill(V, 2 + j * (w + 3), 102 + (rows - 1) * (h + 3), 316 - j * (w + 3), h); }
  function note() { var L = M.msg(); if (L) { K.box(20, 84, 280, 21, 9, "rgba(8,12,24,.93)", GOLD, 1.6); K.t(L, 160, 87.5, 13, GOLD, { a: "c", w: 268 }); } }
  function play(V) { strip(V); rest(V); note(); }
  function strip(V) {
    var B = M.boss(V), s = M.stage(V), P = M.pos(V), S = map(s), q = S && S.p[P[0]]; weapons(V);
    if (B) return battle(V, B); if (M.inPlay(V) && q) { var z = 0.271; area(s, V, 2, 33, 316, 65, q[0] + P[1] / 256 + 1.05, q[1] + 0.5, z, false); return; }
    var n = next(V); plate(2, 33, 316, 65, GOLD); if (n < 0) { K.t(M.extra ? "8体 すべて たおした！" : "", 160, 56, 18, GOLD, { a: "c" }); return; } var b = M.bosses[n]; face(n, 10, 41, 46, false, GOLD); K.t("つぎの おすすめ", 66, 38, 11, "#a8d0ff", { w: 120 }); K.t(b.name, 66, 52, 19, "#fff", { w: 128 }); var own = M.own(V, b.weak); rock(b.weak, 66, 73, 20, own ? 1 : 0.5); K.t((own ? "" : "（まだ）") + M.weapons[b.weak].s + "が 効く", 88, 76.5, 12, own ? GOLD : "#c8d0e8", { w: 108 }); K.arrow(DS.g, 206, 65, 0, 9, GOLD); K.t("もらえる", 222, 38, 11, "#a8d0ff", { w: 90 }); b.get.forEach(function (w, j) { rock(w, 220, 50 + j * 23, 22); K.t(M.weapons[w].s, 244, 54 + j * 23, 12.5, "#fff", { w: 70 }); });
  }
  // ---- 面の図のページ ----
  function stagePage(V) {
    var s = pick >= 0 ? pick : M.onStage(V) ? M.stage(V) : Math.max(0, next(V)), i, N = RM_MAP ? RM_MAP.st.length : 0, S = map(s); for (i = 0; i < 8; i++) { var x = 5 + i * 31; face(i, x, 5, 23, M.done(V, i), i === s ? GOLD : "#8a92b0"); if (i === s) { DS.g.strokeStyle = GOLD; DS.g.lineWidth = 2.4; DS.g.strokeRect(x - 2.5, 2.5, 28, 28); } DS.hit("st:" + i, x - 4, 0, 31, 33); }
    var f = s >= 8; K.box(254, 3, 63, 27, 6, f ? GOLD : "rgba(6,10,26,.85)", "#fff", 1.4); K.t(f ? M.stageShort(s) : "おく ▶", 285, 9, 13, f ? "#7a1010" : "#fff", { a: "c", w: 56 }); DS.hit("st:+", 252, 0, 68, 33);
    if (!S) { plate(2, 35, 316, 177); K.t("この面の 図は ありません", 160, 116, 14, "#fff", { a: "c" }); return; } var b = box(S), W = b[2] - b[0], H = b[3] - b[1], z = Math.min(312 / (W * 256), 174 / (H * 240), 0.4), P = M.pos(V), here = M.onStage(V) && M.stage(V) === s && S.p[P[0]];
    if (zoom) { z = Math.min(0.36, z * 2.4); var cx = here ? here[0] + P[1] / 256 : b[0] + zoomAt[0] * W, cy = here ? here[1] + P[2] / 240 : b[1] + zoomAt[1] * H, hw = 158 / 256 / z, hh = 88 / 240 / z; cx = W * 256 * z < 316 ? (b[0] + b[2]) / 2 : Math.max(b[0] + hw, Math.min(b[2] - hw, cx)); cy = H * 240 * z < 176 ? (b[1] + b[3]) / 2 : Math.max(b[1] + hh, Math.min(b[3] - hh, cy)); area(s, V, 2, 35, 316, 177, cx, cy, z, z < 0.16); }
    else area(s, V, 2, 35, 316, 177, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, z, true);
    DS.hit("zoom", 2, 35, 316, 177); K.box(262, 190, 53, 19, 7, "rgba(6,10,26,.85)", "#fff", 1.2); K.t(zoom ? "ぜんたい" : "大きく", 288.5, 193.5, 11, "#fff", { a: "c", w: 48 });
    if (S.x) { K.box(118, 190, 140, 19, 7, "rgba(6,10,26,.85)", GOLD, 1.2); K.t("文字板は 印のある ボスの 部屋", 188, 193.5, 11, GOLD, { a: "c", w: 132 }); }
    var c = {}; S.b.forEach(function (o) { c[o[3]] = (c[o[3]] || 0) + 1; }); var x2 = 6; "EM1VS".split("").forEach(function (k) { if (!c[k]) return; K.box(x2, 190, 36, 19, 7, "rgba(6,10,26,.85)", "#fff", 1.2); item(k, x2 + 10, 199.5, 14); K.t("×" + c[k], x2 + 32, 193, 12, "#fff", { a: "r" }); x2 += 39; });
  }
  var zoomAt = [0, 0];
  // ---- ボス ----
  function bosses(V) {
    var n = next(V); M.route.forEach(function (id, j) {
      var x = 2 + (j & 3) * 79.4, y = 3 + (j >> 2) * 84, b = M.bosses[id], d = M.done(V, id), on = id === n, own = M.own(V, b.weak); K.box(x, y + 1.5, 77, 81, 7, "rgba(0,0,0,.4)"); K.box(x, y, 77, 81, 7, d ? "rgba(28,44,60,.92)" : "rgba(8,12,34,.86)", on ? GOLD : d ? "#5ad07a" : "rgba(255,255,255,.65)", on ? 2.6 : 1.3); face(id, x + 23, y + 7, 34, d, on ? GOLD : 0); K.box(x + 3, y + 3, 17, 17, 8.5, on ? GOLD : d ? "#5ad07a" : "#fff", INK, 1.2); K.t("" + (j + 1), x + 11.5, y + 4.6, 13, "#101a38", { a: "c" }); if (d) K.t("たおした", x + 40, y + 18, 11.5, "#8affa0", { a: "c", o: INK, ow: 3, w: 40 });
      K.t(b.name, x + 38.5, y + 45, 11.5, d ? "#a8b8c8" : "#fff", { a: "c", w: 71 }); K.box(x + 3, y + 59.5, 71, 18.5, 5, tone(b.weak, -0.2), "rgba(255,255,255,.4)", 0.8); rock(b.weak, x + 4, y + 60, 17, own ? 1 : 0.5); K.t(M.weapons[b.weak].s, x + 23, y + 63, 11, own ? GOLD : "#e8ecff", { w: 49 }); var de = M.save().deaths[id]; if (de) K.t("×" + de, x + 74, y + 5, 11, "#ff8a6a", { a: "r", w: 18 }); if (M.badgeOf) M.badgeOf(V, id, x + 60, y + 24); DS.hit("st:" + id, x, y, 77, 83);
    });
    plate(2, 171, 316, 41, GOLD); if (n < 0) K.t("8体 すべて たおした！", 12, 177, 15, GOLD, { w: 200 }); else { var b = M.bosses[n]; K.t("つぎは " + b.name, 12, 176, 15, GOLD, { w: 190 }); K.t(M.weapons[b.weak].s + "が 効く", 12, 194, 12, "#fff", { w: 190 }); }
    var sv = M.save(); K.t("ミス " + sv.total, 311, 176, 12, "#ffb0a0", { a: "r", w: 96 }); K.t("持ち替え " + sv.switches + "回", 311, 194, 12, "#a8d0ff", { a: "r", w: 100 }); if (M.extra) M.extra(V, 205, 176);
  }
  // ---- パスワード ----
  function pass(V) {
    var P = M.pw(V), g = DS.g, gx = 28, gy = 24, s = 29.6, i, c = P.cells; K.box(2, 4, 208, 208, 8, "rgba(0,0,0,.4)"); K.box(2, 2, 208, 209, 8, grad(g, 0, 0, 0, 210, ["#c8d0dc", "#8a94a8", "#5a6478"]), "#fff", 1.4); for (i = 0; i < 6; i++) { K.t("" + (i + 1), gx + i * s + s / 2, 6, 14, "#101a38", { a: "c" }); K.t("ABCDEF"[i], 15, gy + i * s + 7, 14, "#101a38", { a: "c" }); }
    for (i = 0; i < 36; i++) { var x = gx + i % 6 * s, y = gy + (i / 6 | 0) * s; K.box(x + 0.7, y + 0.7, s - 1.4, s - 1.4, 2, "#1c3f8c", "#4a78d0", 1); if (c && c[i]) { var r = c[i] === 2 ? ["#bfe8ff", "#30a0f0", "#0a4a9a"] : ["#ffc8b0", "#f04028", "#8a1408"], q = g.createRadialGradient(x + s * 0.4, y + s * 0.36, 1, x + s / 2, y + s / 2, s * 0.42); r.forEach(function (v, j) { q.addColorStop(j / 2, v); }); g.fillStyle = q; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.39, 0, 7); g.fill(); } }
    plate(214, 2, 104, 209); K.t("いまの パスワード", 266, 8, 11.5, GOLD, { a: "c", w: 96 }); var y1 = 26; P.lines.forEach(function (l) { if (l[1]) { g.fillStyle = l[1]; g.beginPath(); g.arc(224, y1 + 6, 4.5, 0, 7); g.fill(); } K.p(l[0], l[1] ? 232 : 221, y1 - 1, l[1] ? 82 : 92, 28, 12.5, "#fff", { lh: 1.15 }); y1 += l[0].length > 12 ? 30 : 17; });
    y1 = Math.max(y1 + 4, 92); P.info.forEach(function (l) { K.t(l, 221, y1, 11.5, "#c8e0ff", { w: 92 }); y1 += 16; }); K.p(P.note, 221, y1 + 2, 92, 34, 10.5, "#b8c0d8", { lh: 1.2 }); if (P.prev) { K.t("ひとつ前", 221, 176, 10, "#a8d0ff", { w: 90 }); K.p(P.prev, 221, 188, 92, 21, 10, "#c8d0e0", { lh: 1.1 }); }
  }
  R.plate = plate; R.item = item;
  R.make = function (m) { M = m; };
  R.dbg = function (V) { return { tab: tab, boss: M.boss(V), pos: M.pos(V), stage: M.stage(V), play: M.inPlay(V), cur: M.cur(V), next: next(V) }; };
  R.draw = function (g, V) {
    if (armE > 0) armE--; if (armM > 0) armM--; K.begin(); ground(V); if (tab === 0) { header(V); play(V); } else [0, stagePage, bosses, pass][tab](V);
    var w = M.cur(V); K.tabs([["武器"], ["面の図"], ["ボス"], ["パスワード"]], tab, { bg: tone(w, -0.75), on: "#fff", onT: tone(w, -0.45), off: tone(w, -0.3), offT: "#fff", line: "rgba(255,255,255,.7)" });
  };
  R.tap = function (id, x, y) {
    var V = DS.V; if (!id) return; if (id !== "tank:E") armE = 0; if (id !== "tank:M") armM = 0;
    if (id.indexOf("tab:") === 0) { tab = +id.slice(4); pick = -1; zoom = 0; } else if (id.indexOf("w:") === 0) M.request(V, +id.slice(2)); else if (id === "zoom") { zoomAt = [Math.max(0, Math.min(1, (x - 2) / 316)), Math.max(0, Math.min(1, (y - 35) / 177))]; zoom ^= 1; }
    else if (id === "st:+") { pick = pick >= 8 ? pick + 1 : 8; if (pick >= RM_MAP.st.length) pick = 0; zoom = 0; } else if (id.indexOf("st:") === 0) { pick = +id.slice(3); tab = 1; zoom = 0; }
    else if (id === "tank:E") { if (M.useE(V, armE > 0)) armE = 45; else armE = 0; } else if (id === "tank:M" && M.useM) { if (M.useM(V, armM > 0)) armM = 45; else armM = 0; }
  };
  return R;
})();
