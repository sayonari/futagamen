/* スーパーマリオコレクション：収録4作を見分けて，コース（全体図と中身）・たな（作品ごとのお助け）・きろく を出す．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["コース", "たな", "きろく"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") === "1", hint = true, msg = "", msgT = 0, cam = null, last = null, pick = 0, rg = 0, fly = null, wait = null, INK = "#1c1020", goal = false, dropping = null;
  var TITLE = ["", "スーパーマリオブラザーズ", "スーパーマリオブラザーズ2", "スーパーマリオUSA", "スーパーマリオブラザーズ3"], SHORT = ["", "マリオ", "マリオ2", "USA", "マリオ3"];
  var SKIN = [{ a: "#3c78a8", b: "#1c4468", hd: "#e8b018", hd2: "#a86808", on: "#ffe060", on2: "#e8a018" }, { a: "#5c94fc", b: "#2c58c0", hd: "#c84818", hd2: "#7c2408", on: "#ffd848", on2: "#f09018" }, { a: "#48a0e8", b: "#1c5490", hd: "#f0c030", hd2: "#b87808", on: "#fff068", on2: "#e8b820" }, { a: "#e85898", b: "#8c1c50", hd: "#c81828", hd2: "#780814", on: "#ffc8e0", on2: "#f07cac" }, { a: "#f0a830", b: "#a85810", hd: "#c02820", hd2: "#701008", on: "#fff0a0", on2: "#f0b828" }];
  var save = Object.assign({ shelf: [0, 0, 0, 0, 0], shelf2: [0, 0, 0, 0, 0], heart: 0, best: {}, clear: {}, w3: {} }, DS.load("smcol_ds", {}));
  function keep() { DS.save("smcol_ds", save); }
  function say(s, t) { msg = s; msgT = t || 55; }
  function sk() { return SKIN[LV.g]; }
  function shelf() { return LV.g === 2 ? save.shelf2 : save.shelf; }

  // ---- 出来事 ----
  var NM = ["", "キノコ", "フラワー", "スター"], IC = ["", "P", "F1", "S1"];      // 棚の中身．ゲームの番号は 1 引いた数
  function live(V) { return LV.g > 0 && LV.S && LV.S.on; }
  function free(V) { return V.oper === 1 && V.task === 3 && V.st === 8 && !V.puf; }      // アイテム用の枠はゴールの旗と共用．使っている間は落とさない
  function stock(t) { var s = shelf(), i = s.indexOf(0), k; if (i < 0) { for (k = 0, i = 0; k < 5; k++) if (s[k] < s[i]) i = k; if (s[i] >= t) { say("たなが いっぱい！"); return; } } s[i] = t; keep(); DS.buzz(25); fly = { i: i, t: t, k: 0, up: false }; say(NM[t] + "を しまった！"); }
  function drop(V, i) {
    var s = shelf(), t = s[i]; if (!t) { say("ここは からっぽ"); return; } if (!free(V)) { say(live(V) ? "いまは だせないよ" : "コースの中で さわると 落ちてくる"); return; }
    var x = V.ph * 256 + V.px, y = 0x28; DS.writes([[0x7E0025, 0x2E], [0x7E020C, t - 1], [0x7E0082, x >> 8], [0x7E0223, x & 255], [0x7E00C5, 1], [0x7E0241, y], [0x7E0260, 0], [0x7E0499, 3], [0x7E0067, 0], [0x7E0050, 1], [0x7E00AA, 0], [0x7E0032, 0x80], [0x7E0019, 1]]);
    if (t === 2) dropping = { y: y, wait: 3, to: Math.max(0x30, Math.min(0xB0, V.py)) }; s[i] = 0; keep(); fly = { i: i, t: t, k: 0, up: true }; DS.buzz(40); say(NM[t] + "を おとした！"); last = null;
  }
  function run12(V) {
    if (last && last.puf && last.puid === 0x2E && last.puyh === 1 && !(V.puf && V.puid === 0x2E) && V.oper === 1 && V.task === 3) {      // 取った：強いときに取った物は，たなへ
      var dx = Math.abs(last.puh * 256 + last.pux - V.ph * 256 - V.px), dy = Math.abs(last.puy - V.py); if (dx < 40 && dy < 56) { if (last.put === 0 && last.status === 2) stock(1); else if (last.put === 1 && last.status) stock(last.status); }
    }
    if (dropping) { if (dropping.wait > 0) dropping.wait--; else if (!(V.puf && V.puid === 0x2E && V.put === 1) || dropping.y >= dropping.to) dropping = null; else { dropping.y = Math.min(dropping.to, dropping.y + 8); DS.write(0x7E0241, dropping.y); } }
    last = { puf: V.puf, puid: V.puid, put: V.put, pux: V.pux, puh: V.puh, puy: V.puy, puyh: V.puyh, status: V.status };
    var end = V.oper === 1 && V.task === 3 && (V.st === 4 || V.st === 5) || V.oper === 2; if (end && !goal && LV.S.name) { goal = true; clear(LV.g + ":" + LV.S.name, V.oper === 2 ? 0 : V.t0 * 100 + V.t1 * 10 + V.t2); } if (V.oper === 1 && V.task === 3 && V.st === 8) goal = false;
  }
  function clear(k, t) { save.clear[k] = (save.clear[k] || 0) + 1; if (t && t < 1000 && (!save.best[k] || t > save.best[k])) { save.best[k] = t; say("しんきろく！ のこり " + t, 90); } else say("コース クリア！", 90); keep(); }
  var lv3 = -1, was3 = 0;
  function update(V, first) {
    var g0 = LV.g; LV.tick(V, first); if (DS.connected) LV.want(); if (first || g0 !== LV.g) { last = null; goal = false; lv3 = -1; dropping = null; wait = null; if (LV.g) rg = LV.g; } if (first) return;
    if (LV.g === 1 || LV.g === 2) run12(V);
    else if (LV.g === 3) { if (V.ulife) { if (lv3 >= 0 && V.uv === lv3 + 1) clear("3:" + ((lv3 / 3 | 0) + 1) + "-" + (lv3 % 3 + 1), 0); lv3 = V.uv; } }
    else if (LV.g === 4 && LV.S.on) { if (LV.S.map && ++was3 % 12 === 3) DS.read(0x7E1D00, 64, function (b) { if (!b || !LV.S.map) return; var n = 0, i, k; for (i = 0; i < 64; i++) for (k = 0; k < 8; k++) n += b[i] >> k & 1; if (n > (save.w3[V.w3] || 0)) { save.w3[V.w3] = n; keep(); } });
      if (wait && (V.suit === wait.suit || wait.item === 9 && V.star3 > 0)) wait.ok = true; if (wait && --wait.n < 0) { if (!wait.ok) { var a = V.inv.slice(), k = a.indexOf(0); if (k >= 0) { DS.write(0x7E1D80 + k, wait.item); say("使えなかったので もどしたよ"); } } wait = null; } }
  }

  // ---- 絵の部品 ----
  function backdrop() {
    var c = sk(), g = LV.g; DK.put("bg" + g, 0, 0, 320, 240, function (q, w, h) {
      q.fillStyle = DK.grad(q, 0, 0, 0, h, [c.a, c.b]); q.fillRect(0, 0, w, h); var R = DK.rnd(3 + g), i, j;
      if (g === 1) { for (i = 0; i < 6; i++) { cloud(q, R() * 320, 20 + R() * 130, 0.7 + R() * 0.8); } for (i = 0; i < 20; i++) { q.fillStyle = "#c84c0c"; q.fillRect(i * 16, 196, 16, 44); q.strokeStyle = "#3c1404"; q.lineWidth = 1; for (j = 0; j < 6; j++) { q.strokeRect(i * 16 + (j & 1 ? 8 : 0), 196 + j * 8, 16, 8); } } }
      else if (g === 2) { for (i = -8; i < 24; i++) { q.fillStyle = i & 1 ? "rgba(255,255,255,.06)" : "rgba(0,20,60,.08)"; q.beginPath(); q.moveTo(i * 20, 0); q.lineTo(i * 20 + 20, 0); q.lineTo(i * 20 + 140, 240); q.lineTo(i * 20 + 120, 240); q.fill(); } for (i = 0; i < 4; i++) cloud(q, 30 + i * 90, 190 + (i & 1) * 14, 1.5); }
      else if (g === 3) { for (i = 0; i < 16; i++) { q.fillStyle = DK.grad(q, i * 20, 0, i * 20 + 20, 0, ["#a00c30", "#e8385c", "#a00c30"]); q.fillRect(i * 20, 0, 20, 240); } q.fillStyle = "rgba(60,0,20,.25)"; q.fillRect(0, 0, 320, 240); }
      else if (g === 4) { for (i = 0; i < 20; i++) for (j = 0; j < 15; j++) { q.fillStyle = (i + j) & 1 ? "rgba(255,240,170,.35)" : "rgba(160,70,0,.18)"; q.fillRect(i * 16, j * 16, 16, 16); } }
      else { for (i = 0; i < 60; i++) { q.globalAlpha = 0.12; DK.rr(q, R() * 320, R() * 240, 14, 14, 3); q.fillStyle = i & 1 ? "#ffd830" : "#fff"; q.fill(); } q.globalAlpha = 1; }
    });
  }
  function cloud(q, x, y, s) { q.fillStyle = "rgba(255,255,255,.75)"; [[0, 0, 10], [12, -5, 12], [25, 0, 10], [12, 3, 12]].forEach(function (p) { q.beginPath(); q.arc(x + p[0] * s, y + p[1] * s, p[2] * s, 0, 6.3); q.fill(); }); }
  function panel(x, y, w, h, c, c2, line) { DK.card(x, y, w, h, { c: c || "#fff8e4", c2: c2 || "#f4e4bc", r: 6, line: line || INK, lw: 1.6 }); }
  function heart(x, y, s, on) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(0, 6.4); g.bezierCurveTo(-11, -1, -6, -8.6, 0, -3.6); g.bezierCurveTo(6, -8.6, 11, -1, 0, 6.4); g.fillStyle = on ? "#f03828" : "rgba(60,20,40,.35)"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.restore(); }
  function coin(x, y, s) { var g = DS.g; g.fillStyle = INK; g.beginPath(); g.ellipse(x, y, 4.6 * s, 6.2 * s, 0, 0, 6.3); g.fill(); g.fillStyle = "#ffc820"; g.beginPath(); g.ellipse(x, y, 3.6 * s, 5.2 * s, 0, 0, 6.3); g.fill(); g.fillStyle = "#fff4b0"; g.fillRect(x - 1 * s, y - 3 * s, 1.3 * s, 6 * s); }
  var WORD = { V: ["つる", "#38a030"], w: ["P", "#3060e0"], R: ["ロケット", "#e05820"], g: ["大", "#c02860"], s: ["小", "#288828"], k: ["甲", "#a04010"], b: ["弾", "#503080"], p: ["薬", "#c04010"], W: ["POW", "#202020"], B: ["爆", "#a02010"] };
  function mark(m, x, y, z) {      // 中身の印
    var g = DS.g, r = 7.2 * z, G = LV.g, ok; if (m.h) { g.setLineDash([2, 1.6]); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.strokeRect(x - 7 * z, y - 7 * z, 14 * z, 14 * z); g.setLineDash([]); }
    if (m.t === "C") { if (G === 3) { coin(x, y, z * 0.9); } else coin(x, y, z * 0.62); return; } g.fillStyle = "rgba(20,10,30,.8)"; g.beginPath(); g.arc(x, y, r + 1.4, 0, 6.3); g.fill(); g.fillStyle = "#fffbe0"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    if (G === 3) ok = LV.icon("u" + m.t, x, y, z * 0.8); else if (G === 4) ok = LV.icon({ F: "3fire", L: "3leaf", S: "3star" }[m.t] || "-", x, y, z * 0.78); else ok = LV.icon({ P: "P", S: "S1", X: "X" }[m.t] || "-", x, y, z * 0.78); if (ok) return;
    var w = m.t === "1" ? ["1UP", "#189028"] : WORD[m.t] || [m.t, "#333"]; DK.fitx(w[0], x, y - 3.4 * z, 7 * z, w[1], "center", r * 1.8, true);
  }
  function me(x, y, s) { var g = DS.g, q = DK.pulse(14); g.strokeStyle = "#fff"; g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, 5 * s + q * 2.2, 0, 6.3); g.stroke(); g.strokeStyle = "#e81818"; g.lineWidth = 1.4; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y - 6 * s); g.lineTo(x - 4 * s, y - 13 * s); g.lineTo(x + 4 * s, y - 13 * s); g.fill(); g.fillStyle = "#e81818"; g.beginPath(); g.moveTo(x, y - 7.4 * s); g.lineTo(x - 2.6 * s, y - 12 * s); g.lineTo(x + 2.6 * s, y - 12 * s); g.fill(); }
  function flag(x, y, z) { var g = DS.g; g.fillStyle = INK; g.fillRect(x - 0.8, y - 14 * z, 1.8, 16 * z); g.fillStyle = "#38b838"; g.beginPath(); g.moveTo(x, y - 14 * z); g.lineTo(x - 10 * z, y - 10 * z); g.lineTo(x, y - 6 * z); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.7; g.stroke(); }

  // ---- 上の帯 ----
  function hud(V) {
    var g = DS.g, c = sk(), G = LV.g, S = LV.S || {}; DK.card(2, 2, 316, 22, { c: c.hd, c2: c.hd2, r: 6, line: INK, lw: 1.6 }); if (!G) { DK.fitx("スーパーマリオコレクション", 160, 6, 13, "#fff", "center", 300, true); return; }
    DK.fitx(TITLE[G], 10, 7, 11, "#fff", "left", 142, true); if (S.name) { DK.rr(g, 158, 4.4, 62, 17, 5); g.fillStyle = "rgba(0,0,0,.4)"; g.fill(); DK.fitx(S.name.length > 4 ? S.name : "WORLD " + S.name, 189, 7.5, 10, "#ffe880", "center", 56, true); }
    if (G === 3) { var n = V.umax < 8 ? V.umax + 2 : 2, h = V.ulife ? (V.ulife >> 4) + 1 : 0; for (var i = 0; i < Math.min(4, n); i++) heart(230 + i * 12, 13, 0.66, i < h); DK.fitx("×" + V.ulives, 312, 7, 11.5, "#fff", "right", 34, true); }
    else { coin(230, 13, 0.85); DK.fitx("×" + (G === 4 ? V.coin3 : V.coins), 237, 7, 11.5, "#fff", "left", 26, true); if (!LV.icon("m1", 274, 13, 0.85)) DK.star(274, 13, 6, "#fff"); DK.fitx("×" + ((G === 4 ? V.lives3 : V.lives) + 1), 283, 7, 11.5, "#fff", "left", 32, true); }
  }
  function marks(V, C, x, y, w, h, s, ox, oy, z, sm) {
    var g = DS.g, p = LV.pos(V); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); if (hint) C.marks.forEach(function (m) { if (sm && m.t === "C" && C.g !== 3) return; var X = x + (m.x - ox) * s, Y = y + (m.y - oy) * s; if (X > x - 9 && X < x + w + 9 && Y > y - 9 && Y < y + h + 9) mark(m, X, Y, z); });
    if (C.flag > 0) { var fx = x + (C.flag * 16 + 8 - ox) * s; flag(fx, y + (176 - oy) * s, 1.1 * z); } var X = x + (p[0] - ox) * s, Y = y + (p[1] - oy) * s; if (X > x - 6 && X < x + w + 6) me(X, Math.max(y + 15 * z, Math.min(y + h - 6, Y - 15 * s)), z); g.restore();
  }
  function near(V, C, X, Y, W, H, s) {
    var p = LV.pos(V), vw = W / s, vh = H / s, tx = C.w < vw ? (C.w - vw) / 2 : Math.max(0, Math.min(C.w - vw, p[0] - vw * 0.36)), ty = C.h < vh ? (C.h - vh) / 2 : Math.max(0, Math.min(C.h - vh, p[1] - vh * 0.62));
    if (!cam || cam.c !== C || cam.s !== s || Math.abs(cam.x - tx) > 500) cam = { c: C, x: tx, y: ty, s: s }; cam.x += (tx - cam.x) * 0.4; cam.y += (ty - cam.y) * 0.35; var ox = Math.round(cam.x * s * 3) / 3 / s, oy = Math.round(cam.y * s * 3) / 3 / s;
    DS.rect(X - 1.6, Y - 1.6, W + 3.2, H + 3.2, INK); LV.draw(X, Y, W, H, s, ox, oy); marks(V, C, X, Y, W, H, s, ox, oy, Math.max(0.8, Math.min(1.05, s * 1.25))); return [ox, oy, vw, vh];
  }
  function strip(V, C, x, y, w, h, s, ox, oy) { DS.rect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, "#fff"); LV.draw(x, y, w, h, s, ox, oy); marks(V, C, x, y, w, h, s, ox, oy, 0.66, true); }
  function fold(V, C, X, Y, W, H) {
    var r, best = null, i; if (C.h > C.w) { for (r = 1; r <= 5; r++) { var ps = Math.ceil(C.h / r / 16) * 16, sv = Math.min((W - 6 * (r - 1)) / r / C.w, H / ps); if (!best || sv > best.s) best = { r: r, s: sv, per: ps }; } var tw = best.r * C.w * best.s + 6 * (best.r - 1); for (i = 0; i < best.r; i++) if (i * best.per < C.h) strip(V, C, X + (W - tw) / 2 + i * (C.w * best.s + 6), Y, C.w * best.s, Math.min(best.per, C.h - i * best.per) * best.s, best.s, 0, i * best.per); return; }
    for (r = 1; r <= 8; r++) { var per = Math.ceil(C.w / r / 16) * 16, s = Math.min(W / per, (H - 5 * (r - 1)) / r / C.h); if (!best || s > best.s + 0.0005) best = { r: r, s: s, per: per }; }
    var rh = C.h * best.s, gap = (H - best.r * rh) / (best.r + 1); for (i = 0; i < best.r; i++) if (i * best.per < C.w) strip(V, C, X + (W - best.per * best.s) / 2, Y + gap + i * (rh + gap), Math.min(best.per, C.w - i * best.per) * best.s, rh, best.s, i * best.per, 0);
  }
  function btns(y) { DK.btn("whole", 258, y, 56, 17, whole ? "ちかく" : "ぜんたい", false, { c: "#2868b8", c2: "#103c78", ink: "#fff", z: 10 }); DK.btn("hint", 6, y, 78, 17, hint ? "なかみ：出す" : "なかみ：出さない", hint, { c: "#605068", c2: "#3c3044", ink: "#e8dcf0", on: "#ffe068", on2: "#e8a020", inkOn: "#5c2800", z: 9.5 }); }
  function empty(V) {
    panel(20, 74, 280, 86); var s = LV.g === 0 ? "作品を えらぶと 下の画面も かわります" : live(V) ? "コースの図を 書きうつしています…" : "コースに 入ると 全体図が 出ます"; DK.fitx(s, 160, 86, 13, "#5c2008", "center", 260, true);
    ["P", "3leaf", "S1", "3tanu", "F1", "3music", "3cloud"].forEach(function (k, i) { LV.icon(k, 58 + i * 34, 130 + Math.sin(DS.tick / 8 + i) * 2, 1.5); });
  }
  function drawCourse(V) {
    backdrop(); var C = LV.course; hud(V); if (!C || !C.ready) { empty(V); return; }
    if (C.map) { fold(V, C, 5, 30, 310, 160); panel(5, 194, 310, 17); DK.fitx(LV.S.name + "の 地図", 160, 196.5, 11, "#5c2008", "center", 280, true); return; }
    if (whole) { fold(V, C, 5, 30, 310, 160); btns(194); }
    else if (C.h > C.w) { near(V, C, 5, 29, 160, 160, 0.625); panel(169, 28, 148, 162); fold(V, C, 173, 32, 140, 154); btns(194); }
    else {
      var s = C.h > 260 ? 0.6 : C.h > 220 ? 0.62 : 0.72, H = C.h > 260 ? 146 : C.h * s, v = near(V, C, 3, 29, 314, H, s), sy = 29 + H + 4, sh = 211 - sy, ss = Math.min(308 / C.w, (sh - 2) / C.h), sw = C.w * ss, sx = 160 - sw / 2; DS.rect(2, sy - 0.5, 316, sh, "rgba(20,10,30,.72)"); LV.draw(sx, sy + (sh - 1 - C.h * ss) / 2, sw, C.h * ss, ss, 0, 0);
      var g = DS.g, my = sy + (sh - 1 - C.h * ss) / 2; g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.strokeRect(sx + Math.max(0, v[0]) * ss, my + Math.max(0, v[1]) * ss, Math.min(C.w, v[2]) * ss, Math.min(C.h, v[3]) * ss); if (hint) C.marks.forEach(function (m) { if (m.t !== "C") mark(m, sx + m.x * ss, my + m.y * ss, 0.5); }); var p = LV.pos(V); me(sx + p[0] * ss, my + Math.max(4, Math.min(C.h, p[1])) * ss - 3, 0.6); if (C.flag > 0) flag(sx + C.flag * 16 * ss, my + C.h * ss * 0.85, 0.7); btns(29 + H - 20);
    } if (msgT > 0) banner(52);
  }
  function banner(y) { var g = DS.g; DK.rr(g, 40, y, 240, 26, 8); g.fillStyle = INK; g.fill(); DK.rr(g, 42, y + 2, 236, 22, 6); g.fillStyle = "#ffe040"; g.fill(); DK.fitx(msg, 160, y + 6, 13.5, "#a01800", "center", 224, true); }

  // ---- たな ----
  function drawShelf(V) {
    backdrop(); hud(V); var G = LV.g; if (G === 3) jar(V); else if (G === 4) bag(V); else if (G) boxes(V); else empty(V); if (msgT > 0) banner(G === 4 ? 144 : 106);
  }
  function boxes(V) {
    var g = DS.g, s = shelf(), i, ok = free(V), C = LV.course; for (i = 0; i < 5; i++) {
      var x = 4 + i * 63.2, y = 29, t = s[i]; DK.card(x, y, 59, 62, { c: t ? "#ffc030" : "#b87440", c2: t ? "#e88810" : "#744018", r: 6, line: INK, lw: 1.6, key: "bx", more: function (q, w, h) { [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]].forEach(function (p) { q.fillStyle = "rgba(60,20,0,.7)"; q.fillRect(p[0] - 1.6, p[1] - 1.6, 3.2, 3.2); }); } }); DK.well(x + 9, y + 9, 41, 34, t ? "#2050c0" : "#4c2408", 5);
      if (t && !(fly && fly.i === i && !fly.up && fly.k < 8)) { LV.icon(IC[t], x + 29.5, y + 26 + (ok ? Math.sin(DS.tick / 5 + i) * 1.4 : 0), 1.9); DK.fitx(NM[t], x + 29.5, y + 47, 10, "#4c1c00", "center", 50, true); } else DK.fitx("から", x + 29.5, y + 47, 9, "#e8b888", "center", 40, true); DS.hit("drop:" + i, x, y, 62, 64);
    }
    panel(4, 94, 312, 18); DK.fitx(s.some(function (t) { return t; }) ? "さわると 上から おちてくる！" : "強いときに キノコや フラワーを 取ると ここに しまえる", 160, 97, 11, "#5c2008", "center", 298, true);
    if (C && C.ready && !C.map) near(V, C, 3, 116, 314, 95, 0.6); else { panel(3, 116, 314, 95); DK.fitx("コースに 入ると この先の 図が 出ます", 160, 156, 12, "#8c5020", "center", 280, true); }
    if (fly) { var k = fly.k++, X = 33.5 + fly.i * 63.2, Y = fly.up ? 55 - k * k * 0.9 : -20 + Math.min(1, k / 8) * 75; LV.icon(IC[fly.t], X, Y, fly.up ? 2.4 : 1.9); if (k > 12) fly = null; }
  }
  var IT = ["", "3mush", "3fire", "3leaf", "3frog", "3tanu", "3hammer", "3cloud", "3pwing", "3star", "3anchor", "3tool", "3flute", "3music"], IN3 = ["", "スーパーキノコ", "ファイアフラワー", "スーパーこのは", "カエルスーツ", "タヌキスーツ", "ハンマースーツ", "ジュゲムの雲", "パタパタの羽", "スーパースター", "イカリ", "ハンマー", "ふえ", "オルゴール"], QS = [0, 2, 3, 4, 5, 6, 7];
  function bag(V) {
    var g = DS.g, a = V.inv || [], i, n = 0, on = live(V) && !LV.S.map; panel(4, 28, 312, 142); for (i = 0; i < 28; i++) if (a[i]) n++;
    for (i = 0; i < 28; i++) { var x = 10 + (i % 7) * 43.2, y = 33 + (i / 7 | 0) * 33.6, t = a[i] || 0; DK.well(x, y, 40, 30.6, t ? (pick === i + 1 ? "#ffe050" : "#58a0e8") : "rgba(120,80,30,.25)", 5); if (t && t < 14) { LV.icon(IT[t], x + 20, y + 15.4, 1.6); DS.hit("item:" + i, x, y, 42, 33); } }
    panel(4, 173, 312, 38); var t = pick && a[pick - 1] || 0; if (!t) { DK.fitx(n ? "マップで もらった 品物です．さわって えらぼう" : "キノコの家や ミニゲームの 品物が ここに ならびます", 160, 185, 11.5, "#5c2008", "center", 296, true); return; }
    LV.icon(IT[t], 26, 192, 1.7); DK.fitx(IN3[t], 46, 179, 13, "#5c2008", "left", 120, true); var can = on && (QS[t] || t === 9); DK.fitx(can ? "コースの中でも 使えます" : t > 6 && t !== 9 ? "ゲームの マップの メニューで 使う品" : "コースに 入ると ここから 使えます", 46, 196, 9.5, "#8c5020", "left", 150); DK.btn("use", 226, 178, 84, 28, "つかう", !!can, { c: "#a89070", c2: "#78603c", ink: "#e0d0b0", on: "#f05030", on2: "#b01c08", inkOn: "#fff", z: 15 });
  }
  function use(V) {
    var a = (V.inv || []).slice(0), i = pick - 1, t = a[i]; if (wait) { say("ちょっと まってね", 25); return; } if (!t || !live(V) || LV.S.map) { say("コースの中で 使えます"); return; } if (!(QS[t] || t === 9)) { say("これは マップの メニューで 使おう"); return; } if (V.goal3 || V.q3 || V.set3 > 14 || V.set3 === 7) { say("いまは 使えないよ"); return; } if (QS[t] && V.suit === QS[t] - 1) { say("もう その姿だよ"); return; }
    var w = [], k; for (k = i; k < 28; k++) { var v = k < 27 ? a[k + 1] : 0; if (v !== a[k]) w.push([0x7E1D80 + k, v]); a[k] = v; } V.inv = a; if (t === 9) w.push([0x7E0553, 0xE0]); else { w.push([t === 1 ? 0x7E0551 : t === 2 ? 0x7E0555 : 0x7E0554, t === 1 ? 0x2F : t === 2 ? 0x1F : 0x17]); w.push([0x7E0578, QS[t]]); }
    DS.writes(w); wait = { n: 25, item: t, suit: t === 9 ? -1 : QS[t] - 1 }; pick = 0; DS.buzz(40); say(IN3[t] + "を 使った！");
  }
  function jar(V) {
    var g = DS.g, h = V.ulife ? (V.ulife >> 4) + 1 : 0, mx = V.umax < 8 ? V.umax + 2 : 2, on = live(V), i; panel(4, 28, 312, 92); DK.fitx("ハートの びん", 14, 33, 14, "#a01038", "left", 120, true); DK.fitx("元気なときに 1つ ためて，ピンチに もどす", 14, 51, 10, "#5c2008", "left", 176);
    g.fillStyle = "rgba(160,210,240,.55)"; DK.rr(g, 206, 42, 100, 72, 14); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); DK.rr(g, 226, 33, 60, 11, 4); g.fillStyle = "#b87840"; g.fill(); g.stroke(); for (i = 0; i < 8; i++) heart(222 + (i % 4) * 22, 98 - (i >> 2) * 24 + Math.sin(DS.tick / 9 + i) * 0.7, 1.05, i < save.heart); 
    DK.btn("hin", 12, 86, 90, 28, "ためる", on && h > 1 && save.heart < 8, { c: "#a89098", c2: "#785c68", ink: "#f0dce4", on: "#58a8f0", on2: "#1c58a8", inkOn: "#fff", z: 14 }); DK.btn("hout", 108, 86, 90, 28, "もどす", on && h < mx && save.heart > 0, { c: "#a89098", c2: "#785c68", ink: "#f0dce4", on: "#f05878", on2: "#b01038", inkOn: "#fff", z: 14 });
    panel(4, 124, 312, 87); DK.fitx("草の なかみの 見かた", 14, 128, 12, "#a01038", "left", 160, true); [["g", "大きな やさい"], ["s", "小さな やさい"], ["C", "コイン"], ["k", "カメの こうら"], ["b", "バクダン"], ["p", "まほうの くすり"], ["1", "1UP キノコ"], ["W", "POW"], ["B", "ボムへい"]].forEach(function (q, i) { var x = 20 + (i % 3) * 102, y = 154 + (i / 3 | 0) * 21; mark({ t: q[0] }, x + 2, y, 1); DK.fitx(q[1], x + 15, y - 5.5, 10.5, "#401420", "left", 82, true); });
  }
  function hearts(V, put) {
    var h = (V.ulife >> 4) + 1, mx = V.umax < 8 ? V.umax + 2 : 2; if (!live(V) || !V.ulife) { say("コースの中で さわってね"); return; } if (put && h < 2) { say("さいごの 1つは ためられないよ"); return; } if (put && save.heart >= 8) { say("びんが いっぱい！"); return; } if (!put && !save.heart) { say("びんは からっぽだよ"); return; } if (!put && h >= mx) { say("ハートは もう いっぱい"); return; }
    var v = V.ulife + (put ? -16 : 16); DS.write(0x7E04C3, v); V.ulife = v; save.heart += put ? 1 : -1; keep(); DS.buzz(25); say(put ? "ハートを 1つ ためた！" : "ハートを 1つ もどした！");
  }

  // ---- きろく ----
  function drawRecord(V) {
    backdrop(); hud(V); var g = DS.g, G = rg || 1, i, w, l; for (i = 1; i < 5; i++) DK.btn("rg:" + i, 4 + (i - 1) * 78.4, 28, 76, 20, SHORT[i], G === i, { c: SKIN[i].hd, c2: SKIN[i].hd2, ink: "#fff", on: "#fffbe0", on2: "#ffe088", inkOn: "#5c2008", z: 11.5 }); panel(4, 52, 312, 159);
    if (G === 4) { DK.fitx("世界の地図の クリアの数", 14, 57, 11, "#5c2008", "left", 200, true); for (i = 0; i < 8; i++) { var x = 12 + (i % 4) * 75, y = 74 + (i >> 2) * 66, n = save.w3[i] || 0; DK.well(x, y, 70, 60, n ? "#c83020" : "rgba(120,70,30,.3)", 6); DK.fitx("WORLD " + (i + 1), x + 35, y + 5, 10, "#ffe8b0", "center", 62, true); DK.fitx(n ? String(n) : "—", x + 35, y + 20, 26, "#fff", "center", 60, true); } return; }
    var W = G === 1 ? 8 : G === 2 ? 13 : 7, A = G === 3 ? 3 : 4, rows = G === 2 ? 7 : W, cols = G === 2 ? 2 : 1, n = 0, rh = 132 / rows, cw = (G === 2 ? 132 : 280) / A; for (w = 0; w < W; w++) {
      var cx = 12 + (G === 2 ? (w / 7 | 0) * 152 : 0), y2 = 74 + (w % rows) * rh, nm = w > 8 ? "ABCD"[w - 9] : String(w + 1); DK.fitx(nm, cx + 6, y2 + rh / 2 - 6, 11, "#a03010", "center", 14, true); for (l = 0; l < A; l++) { if (G === 3 && w === 6 && l === 2) continue; var k = G + ":" + nm + "-" + (l + 1), c = save.clear[k], X = cx + 15 + l * cw * (G === 2 ? 0.93 : 1); if (c) n++; DK.well(X, y2 + 1, cw * (G === 2 ? 0.93 : 1) - 3, rh - 2.4, c ? "#38a040" : "rgba(120,70,30,.22)", 3); if (c) DK.fitx(save.best[k] ? String(save.best[k]) : "★", X + cw * (G === 2 ? 0.93 : 1) / 2 - 1.5, y2 + rh / 2 - 5.4, 10, "#fff", "center", cw - 6, true); } }
    DK.fitx("クリアした コース " + n, 14, 57, 11, "#5c2008", "left", 140, true); if (G < 3) DK.fitx("数字は のこりタイムの 最高", 306, 57.5, 10, "#8c5020", "right", 150);
  }

  DS.dbg = function () { var C = LV.course; return { g: LV.g, S: LV.S, C: C && { key: C.key, w: C.w, h: C.h, ready: C.ready, marks: C.marks.length, flag: C.flag, type: C.type }, icons: Object.keys(LV.icons).length, save: save, err1: DS.err1, pos: LV.pos(DS.V) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { "sel fa ty oper task st status small world lvl ptr lives coins t0 t1 t2 px ph py pyh puf puid put pux puh puy puyh hard uv ua uhor ulife umax ulives ux uxh uy uyh set3 w3 lives3 wid3 ver3 x3 xh3 y3 yh3 mx3 mxh3 suit coin3 goal3 on3 star3 q3 t30 t31 t32".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!V.inv) V.inv = []; },
    update: update, closed: keep,
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawCourse, drawShelf, drawRecord][tab](V); var c = sk(); DK.tabs([TABS[0], LV.g === 3 ? "ハート" : LV.g === 4 ? "もちもの" : TABS[1], TABS[2]], tab, { bg: "#140c18", on: c.on, on2: c.on2, off: c.hd, off2: c.hd2, inkOn: "#5c1800", inkOff: "#fff4e0", line: INK, z: 13 }); },
    tap: function (id) { var V = DS.V; if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "whole") whole = !whole; else if (id === "hint") hint = !hint; else if (id.indexOf("drop:") === 0) drop(V, +id.slice(5)); else if (id.indexOf("item:") === 0) { var i = +id.slice(5) + 1; pick = pick === i ? 0 : i; } else if (id === "use") use(V); else if (id === "hin") hearts(V, true); else if (id === "hout") hearts(V, false); else if (id.indexOf("rg:") === 0) rg = +id.slice(3); }
  });
})();
