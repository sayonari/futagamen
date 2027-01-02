/* ドラゴンズマジック：面の全体図（玉の中身・出口・ぬけ道・敵），城の見取り図（行った面から始める），そなえ（体力・時間・武器） */
(function () {
  "use strict";
  var K = window.DK, L = window.DM, TABS = ["ちず", "しろ", "そなえ"], tab = +(DS.q.get("tab") || 0), GOLD = "#f8c040", INK = "#fff0c8", DIM = "#c09868", RED = "#ff6038";
  // 城の中の場所（0 番の面からのずれ）と，道（A と B の面をつなぐ．0〜30 番）．ROM の $01:F97C，$01:F99B，$01:F1E0 と同じ
  var POS = [[0, 0], [0, 128], [0, 64], [0, -64], [16, -128], [80, -144], [112, -64], [112, 48], [192, 0], [192, -64], [224, 112], [224, -160], [288, -128], [304, -64], [304, 64], [304, 0], [304, 128], [256, 192], [112, 144], [176, 144], [112, 240], [288, 256], [16, 256], [112, 304]];
  var RA = [0, 1, 2, 2, 3, 4, 5, 7, 6, 8, 8, 10, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 18, 20, 21, 21, 22, 22, 6, 9, 0], RB = [1, 2, 0, 3, 4, 5, 6, 6, 8, 7, 9, 14, 11, 12, 13, 10, 15, 16, 17, 18, 19, 18, 20, 21, 21, 22, 20, 23, 5, 8, 3];
  // 出口の先（ROM の $01:F120，$01:F138 から）
  var OUT = [1, 2, 0, 4, 5, 6, 8, 6, 7, 11, 14, 12, 13, 10, 15, 16, 17, 18, 19, 18, 21, 22, 20, -1], ALT = { 0: 3, 2: 3, 6: 5, 8: 9, 9: 8, 18: 20, 21: 21, 22: 23 };
  var WALL = "城壁", ROOM = "城内", CAVE = "洞くつ", LORD = "番人の 間", KIND = [WALL, ROOM, CAVE, CAVE, LORD, WALL, CAVE, ROOM, ROOM, WALL, ROOM, ROOM, LORD, CAVE, WALL, CAVE, WALL, LORD, WALL, ROOM, WALL, CAVE, ROOM, "竜の 谷"];
  var ITEM = { 0x23: "ハート", 0x26: "体力", 0x24: "時計", 0x25: "コイン", 0x21: "短剣", 0x22: "手裏剣", 0x27: "オノ" }, ORDER = [0x23, 0x26, 0x24, 0x25, 0x21, 0x22, 0x27], WEP = [0x27, 0x21, 0x22];
  // 敵としかけ（置いてある物の種類）
  var FOE = {}; [0x07, 0x14, 0x32, 0x35, 0x36, 0x3E, 0x47, 0x49, 0x4C, 0x4D, 0x4F, 0x50, 0x51, 0x53, 0x54, 0x5A, 0x5E, 0x6B, 0x6C].forEach(function (t) { FOE[t] = 1; }); FOE[0x06] = 2;
  var save = Object.assign({ seen: {}, road: 0, best: {}, wep: { 0: 1 }, art: {}, castle: null, secret: {} }, DS.load("dragonsmagic_ds", {})), dirty = 0; function persist() { dirty = 20; }
  var msg = "", msgT = 0, wide = false, sel = -1, pick = null, G = null, castle = null, foes = true; function say(s) { msg = s; msgT = 50; }
  Object.keys(save.art).forEach(function (k) { var i = new Image(); i.onload = function () { if (!L.spr[k]) L.spr[k] = i; }; i.src = save.art[k]; });
  if (save.castle) { var ci = new Image(); ci.onload = function () { if (!castle) castle = ci; }; ci.src = save.castle; }
  L.onArt = function () { Object.keys(L.spr).forEach(function (k) { if (!save.art[k] && L.spr[k].toDataURL) save.art[k] = L.spr[k].toDataURL(); }); persist(); };
  L.onCastle = function (c) { castle = c; var q = K.mk(320, 320), g = q.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, 320, 320); save.castle = q.toDataURL("image/jpeg", 0.85); persist(); };

  function inStage(V) { return V.on1 === 1 && V.on2 === 1 && V.st < 24 && V.hpm > 0 && V.hpm < 12 && V.t1 < 6 && V.t2 < 10 && V.hp < 16; }
  function near(V, k) { return V.hx === 96 + POS[k][0] && V.hy === 184 + POS[k][1]; }
  function onHub(V) { return !V.on1 && V.st < 24 && V.sa === 132 && V.sb === 35 && (near(V, V.st) || V.mv !== 255 && V.mv < 4); }
  function hubIdle(V) { return onHub(V) && V.mv === 255 && near(V, V.st); }
  function bits(V) { var b = 0; for (var i = 0; i < 31; i++) if (V["r" + i] === 1) b |= 1 << i; return b; }
  function sec(V) { return V.t0 * 60 + V.t1 * 10 + V.t2; }
  function clock(s) { return Math.floor(s / 60) + ":" + DS.pad(s % 60, 2, "0"); }
  function no(st) { return st + 1; }

  function update(V, first) {
    if (inStage(V)) {
      if (!G || G.st !== V.st || !G.on) G = { st: V.st, on: true, t0: sec(V), help: false, life: V.life }; G.t = sec(V); G.life = V.life; G.hp = V.hp; if (!save.seen[V.st]) { save.seen[V.st] = 1; persist(); }
      if (V.wep < 3 && !save.wep[V.wep]) { save.wep[V.wep] = 1; persist(); }
    } else if (onHub(V)) {
      var b = bits(V); if ((save.road | b) !== save.road) { save.road |= b; persist(); } if (!save.seen[V.st] && hubIdle(V)) { save.seen[V.st] = 1; persist(); }
    }
    // 面を出て，城の絵の上を歩き出したら（$0D56 が向き），抜けたということ．やられたときは歩かない
    if (!inStage(V) && G && G.on && !V.on1) { G.on = false; G.off = DS.tick; }
    if (G && !G.on && !G.done && !V.on1 && V.st < 24 && V.mv < 4 && DS.tick - G.off > 3 && DS.tick - G.off < 200) { G.done = true; if (V.life >= G.life && !G.help && (save.best[G.st] || 0) < G.t) { save.best[G.st] = G.t; say(no(G.st) + "の間　いちばん 早い！"); persist(); } }
  }

  // ---- 部品 ----
  function txt(s, x, y, z, c, a, max) { K.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function back() { K.bg("stone", { key: "dm", c: "#6a3416", gap: "#1c0c04", bw: 64, bh: 40, seed: 5 }); }
  function pane(x, y, w, h, c) { K.card(x, y, w, h, { c: c || "#3a1c0c", c2: c || "#241006", line: "#c88838", r: 4, key: "p" + (c || "") }); }
  function sky(g, x, y, w, h, st) { var c = KIND[st] === WALL ? ["#101850", "#5868a8"] : KIND[st] === ROOM ? ["#181410", "#30281c"] : KIND[st] === CAVE ? ["#100c18", "#3c1c20"] : ["#702010", "#f0a050"]; g.fillStyle = K.grad(g, 0, y, 0, y + h, c); g.fillRect(x, y, w, h); }
  function gem(t, x, y, z) { var g = DS.g, im = L.spr[t]; if (im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, x - 8 * z, y - 8 * z, 16 * z, 16 * z); } else { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 5 * z, 0, 7); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(x, y, 3 * z, 0, 7); g.fill(); } }
  function skull(x, y, r) { var g = DS.g; g.fillStyle = "#200000"; g.beginPath(); g.arc(x, y, r + 1, 0, 7); g.fill(); g.fillStyle = "#ff4028"; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(x - r * 0.6, y - r * 0.3, r * 0.45, r * 0.5); g.fillRect(x + r * 0.15, y - r * 0.3, r * 0.45, r * 0.5); }
  function door(x, y, k, c) { var g = DS.g, q = K.pulse(24); g.fillStyle = "rgba(255,220,90," + (0.25 + 0.3 * q) + ")"; g.beginPath(); g.arc(x, y - 6, 13, 0, 7); g.fill(); g.fillStyle = "#201008"; K.rr(g, x - 7, y - 17, 14, 18, 6); g.fill(); g.fillStyle = c; K.rr(g, x - 5.5, y - 15.5, 11, 16.5, 5); g.fill(); g.fillStyle = "#201008"; g.textAlign = "center"; txt(k, x, y - 11.5, 8, "#201008", "center", 11); }
  function exits(V) { return L.exits.map(function (e) { var alt = e.t === 0x3C; return { alt: alt, x: e.x + e.w / 2, y: e.y, to: alt ? ALT[V.st] : OUT[V.st] }; }).filter(function (e) { return e.to >= 0 && e.to !== undefined; }); }
  function pencil(to) { return save.seen[to] ? String(no(to)) : "?"; }

  // ---- 1．ちず ----
  // 図の一部：画面の (X, Y) から W×H に，面の (ox, oy) から倍率 z で
  function part(V, X, Y, W, H, ox, oy, z, e, show, me) {
    var g = DS.g; g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
    var P = function (x, y) { return [X + (x - ox) * z, Y + (y - oy) * z]; }, a = P(0, 0); sky(g, a[0], a[1], V.w * z, V.h * z, V.st);
    if (L.pic) { g.imageSmoothingEnabled = true; g.drawImage(L.pic, a[0], a[1], V.w * z, V.h * z); } else txt("地図を ひろげています", X + W / 2, 96, 13, GOLD, "center", W - 20);
    var s = wide ? Math.max(0.55, Math.min(0.8, z * 2.4)) : 0.95, ql = P(V.cx, V.cy); g.strokeStyle = "#ffffff90"; g.lineWidth = 1; g.strokeRect(ql[0], ql[1], 256 * z, 224 * z);
    if (L.pic) {
      L.objs.forEach(function (o) { if (o.s === 1) return; var q = P(o.x, o.y); if (foes && FOE[o.t] && (o.s === 0 || o.s === 3)) skull(q[0], q[1] + (FOE[o.t] === 2 ? 30 * z : 8 * z), FOE[o.t] === 2 ? 5.5 : wide ? 2.6 : 3.8); });
      L.objs.forEach(function (o) { if (o.s === 1 || !ITEM[o.t]) return; var q = P(o.x, o.y); g.fillStyle = "rgba(20,8,0,.6)"; g.beginPath(); g.arc(q[0], q[1], 8 * s, 0, 7); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 0.8; g.stroke(); gem(o.t, q[0], q[1], s * 0.8); });
      e.forEach(function (q) { if (q.alt && !show) return; var p = P(q.x, q.y); door(p[0], p[1], pencil(q.to), q.alt ? "#80e8ff" : "#ffd860"); });
    }
    var m = P(me[0], me[1]), up = Math.sin(DS.tick / 3) * 1.5; g.fillStyle = "#fff"; g.strokeStyle = "#a02000"; g.lineWidth = 1.6; g.beginPath(); g.arc(m[0], m[1], wide ? 3.6 : 5, 0, 7); g.fill(); g.stroke(); g.fillStyle = RED; g.beginPath(); g.arc(m[0], m[1], wide ? 1.8 : 2.6, 0, 7); g.fill(); g.beginPath(); g.moveTo(m[0], m[1] - 9 + up); g.lineTo(m[0] - 4.5, m[1] - 16 + up); g.lineTo(m[0] + 4.5, m[1] - 16 + up); g.closePath(); g.fillStyle = "#fff"; g.fill(); g.stroke();
    g.restore();
  }
  function drawMap(V) {
    var g = DS.g; back(); if (!inStage(V)) return intro(V); if (L.boss(V.st)) return drawBoss(V); L.stage(V);
    var X = 4, Y = 4, W = 222, H = 206, me = [V.x + 16, V.y + 30], e = exits(V), show = save.secret[V.st], n = 1, z = 0.5, k;
    if (wide) { z = 0; for (k = 1; k < 6; k++) { var q = Math.min(W / (V.w / k), (H - (k - 1) * 3) / k / V.h); if (q > z + 0.01) { z = q; n = k; } } }      // 横に長い面は，折り返して大きく出す
    g.fillStyle = "#c88838"; g.fillRect(X - 1.5, Y - 1.5, W + 3, H + 3); g.fillStyle = "#0c0604"; g.fillRect(X, Y, W, H); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip();
    var vw = W / z, vh = H / z; if (!wide) part(V, X, Y, W, H, V.w <= vw ? (V.w - vw) / 2 : Math.max(0, Math.min(V.w - vw, me[0] - vw / 2)), V.h <= vh ? (V.h - vh) / 2 : Math.max(0, Math.min(V.h - vh, me[1] - vh / 2)), z, e, show, me);
    else { var sw = V.w / n, h1 = V.h * z, y0 = Y + (H - n * h1 - (n - 1) * 3) / 2, x0 = X + (W - sw * z) / 2; for (k = 0; k < n; k++) part(V, x0, y0 + k * (h1 + 3), sw * z, h1, k * sw, 0, z, e, show, me); }
    g.restore(); DS.hit("wide", X, Y, W, H); K.tag(wide ? "ぜんたい" : "ちかく", X + 3, Y + 3, { z: 8.5, bg: "#201008c0", c: GOLD }); if (msgT > 0) note(X + W / 2, 186, W - 20); side(V, e, show, me);
  }
  function note(x, y, w) { var g = DS.g; K.rr(g, x - w / 2, y, w, 18, 5); g.fillStyle = "#f8c040"; g.fill(); txt(msg, x, y + 3.5, 10.5, "#301000", "center", w - 10); }
  function arrow(x, y, a, r, c) { var g = DS.g; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.5, -r * 0.65); g.lineTo(-r * 0.15, 0); g.lineTo(-r * 0.5, r * 0.65); g.closePath(); g.fill(); g.restore(); }
  function side(V, e, show, me) {
    var x = 230, g = DS.g, w = 86; pane(x, 3, w, 32); txt(no(V.st) + "の間", x + w / 2, 6, 13, GOLD, "center", w - 8); txt(KIND[V.st], x + w / 2, 21, 9.5, INK, "center", w - 8);
    pane(x, 38, w, 74); txt("出口の 向き", x + w / 2, 41, 9, DIM, "center", w - 8); var y = 53, main = e.filter(function (q) { return !q.alt; })[0], alt = e.filter(function (q) { return q.alt; })[0];
    [main, alt].forEach(function (q, i) { if (!q) return; if (i && !show) { K.btn("secret", x + 5, 83, w - 10, 24, "ぬけ道が ある？", false, { z: 9.5, c: "#205870", c2: "#103040" }); return; } var dx = q.x - me[0], dy = q.y - me[1] - 26, far = Math.round(Math.hypot(dx, dy) / 16); arrow(x + 15, y + 12, Math.atan2(dy, dx), 9, i ? "#80e8ff" : "#ffd860"); txt(far < 4 ? "すぐ そこ" : "あと " + far + "歩", x + 29, y + 1, 10, INK, "left", w - 32); txt("つぎは " + (save.seen[q.to] ? no(q.to) + "の間" : "？"), x + 29, y + 13, 9, i ? "#80e8ff" : "#ffd860", "left", w - 32); y += 30; });
    pane(x, 115, w, 72); txt("のこりの 玉", x + w / 2, 118, 9, DIM, "center", w - 8); var n = {}; L.objs.forEach(function (o) { if (ITEM[o.t] && o.s !== 1) n[o.t] = (n[o.t] || 0) + 1; }); var l = ORDER.filter(function (t) { return n[t]; }); l.forEach(function (t, i) { var c = i & 1, r = i >> 1, cx = x + 13 + c * 40, cy = 136 + r * 14.5; gem(t, cx, cy, 0.78); txt("×" + n[t], cx + 9, cy - 5.5, 10, INK, "left", 22); }); if (!l.length && L.pic) txt("ありません", x + w / 2, 144, 10, INK, "center", w - 8);
    K.btn("foes", x, 190, w, 20, foes ? "敵の しるし　あり" : "敵の しるし　なし", foes, { z: 9 });
  }
  function intro(V) {
    var g = DS.g; if (onHub(V)) { L.hub(V, "h" + bits(V)); } pane(14, 14, 292, 186); K.num("", 0, 0, 1); txt("DRAGON'S MAGIC", 160, 30, 26, "#200800", "center", 270); txt("DRAGON'S MAGIC", 160, 28, 26, GOLD, "center", 270);
    var it = ORDER; it.forEach(function (t, i) { gem(t, 52 + i * 36, 84, 1.7); }); txt("玉の 中身と 出口が，面に 入ると この地図に 出ます", 160, 112, 11, INK, "center", 270); txt("玉は 剣で 割ると 中身が 飛び出します", 160, 130, 11, INK, "center", 270); txt("出口が 2つある 面では，行き先が 変わります", 160, 148, 11, "#ffd860", "center", 270); txt(onHub(V) ? "「しろ」で 行った面を えらべます" : "騎士の 旅が はじまるのを 待っています", 160, 172, 10.5, DIM, "center", 270);
  }
  function drawBoss(V) {
    var g = DS.g; pane(14, 14, 292, 186, "#401008"); txt(no(V.st) + "の間", 160, 30, 24, GOLD, "center"); txt("番人との たたかい", 160, 64, 18, INK, "center"); for (var i = 0; i < V.hpm; i++) arrow(160 - (V.hpm - 1) * 15 + i * 30, 112, 0, 13, i < V.hp ? "#ff8030" : "#50281c"); txt("体力", 160, 88, 10, DIM, "center"); txt("のこり時間 " + clock(sec(V)), 160, 138, 16, sec(V) < 20 ? RED : INK, "center"); txt("あぶないときは「そなえ」へ", 160, 170, 11, DIM, "center");
  }

  // ---- 2．しろ ----
  var S = 0.41, CX = 4, CY = 2;
  function at(k) { return [CX + (104 + POS[k][0]) * S, CY + (192 + POS[k][1]) * S]; }
  function drawCastle(V) {
    var g = DS.g, hub = onHub(V), i, idle = hubIdle(V); back(); L.roads(); if (hub) L.hub(V, "h" + bits(V)); if (sel < 0) sel = V.st < 24 && (hub || inStage(V)) ? V.st : 0;
    g.fillStyle = "#c88838"; g.fillRect(CX - 1.5, CY - 1.5, 213, 213); if (castle) { g.imageSmoothingEnabled = true; g.drawImage(castle, CX, CY, 210, 210); } else { sky(g, CX, CY, 210, 210, 0); g.fillStyle = "#406868"; [[24, 40, 40, 104], [144, 40, 40, 104], [64, 62, 80, 82]].forEach(function (r) { g.fillRect(CX + r[0], CY + r[1], r[2], r[3]); }); g.fillStyle = "#2c2c30"; [[44, 24], [164, 24]].forEach(function (r) { g.beginPath(); g.moveTo(CX + r[0], CY); g.lineTo(CX + r[0] - 26, CY + 40); g.lineTo(CX + r[0] + 26, CY + 40); g.fill(); }); g.fillStyle = "#382c28"; g.fillRect(CX, CY + 144, 210, 66); }
    if (L.paths) for (i = 0; i < 31; i++) if (save.road & 1 << i) { var p = at(RA[i]); g.strokeStyle = "#fff8d0"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(p[0], p[1]); L.paths[i].forEach(function (d) { p[0] += d[0] * S; p[1] += d[1] * S; g.lineTo(p[0], p[1]); }); g.stroke(); }
    for (i = 0; i < 24; i++) { var q = at(i), sn = save.seen[i], hint = !sn && open(i), on = i === sel; if (!sn && !hint) { g.fillStyle = "rgba(20,8,0,.55)"; g.beginPath(); g.arc(q[0], q[1], 3, 0, 7); g.fill(); continue; } g.fillStyle = on ? "#fff" : "#301004"; g.beginPath(); g.arc(q[0], q[1], 9.6, 0, 7); g.fill(); g.fillStyle = sn ? { "城壁": "#50b0a8", "城内": "#e08030", "洞くつ": "#58a040", "番人の 間": "#d83838", "竜の 谷": "#c040c0" }[KIND[i]] : "#807468"; g.beginPath(); g.arc(q[0], q[1], 8, 0, 7); g.fill(); txt(sn ? String(no(i)) : "?", q[0], q[1] - 6, 10.5, "#fff", "center", 14); if (sn) DS.hit("st:" + i, q[0] - 13, q[1] - 13, 26, 26); }
    if (V.st < 24 && (hub || inStage(V))) { var h = at(V.st), u = Math.sin(DS.tick / 3) * 1.5; g.fillStyle = "#fff"; g.strokeStyle = "#a02000"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(h[0], h[1] - 10 + u); g.lineTo(h[0] - 5, h[1] - 18 + u); g.lineTo(h[0] + 5, h[1] - 18 + u); g.closePath(); g.fill(); g.stroke(); }
    var x = 219, w = 97; pane(x, 3, w, 122); txt(save.seen[sel] ? no(sel) + "の間" : "？", x + w / 2, 8, 17, GOLD, "center", w - 8); txt(save.seen[sel] ? KIND[sel] : "", x + w / 2, 29, 11, INK, "center", w - 8); txt("いちばん 早い", x + w / 2, 47, 9, DIM, "center", w - 8); txt(save.best[sel] ? "のこり " + clock(save.best[sel]) : "まだ", x + w / 2, 59, 12, INK, "center", w - 8); txt("出口の 先", x + w / 2, 78, 9, DIM, "center", w - 8); txt(OUT[sel] < 0 || !save.seen[sel] ? "―" : save.seen[OUT[sel]] ? no(OUT[sel]) + "の間" : "？", x + w / 2, 90, 12, "#ffd860", "center", w - 8); if (ALT[sel] !== undefined && save.seen[sel]) txt("ぬけ道 " + (save.secret[sel] && save.seen[ALT[sel]] ? "→ " + no(ALT[sel]) + "の間" : "あり"), x + w / 2, 107, 10, "#80e8ff", "center", w - 8);
    var can = idle && save.seen[sel] && sel !== V.st; K.btn("go", x, 130, w, 34, V.st === sel && idle ? "いま ここ" : "ここから！", can, { z: 14, on: "#ffd050", on2: "#e08820", c: "#50382c", c2: "#382418", ink: "#b8a088" }); pane(x, 169, w, 42); K.wrap(msgT > 0 ? msg : hub ? "行った 面を さわって えらぶ" : "城の 絵が 上に 出ている とき えらべます", x + 6, 174, w - 12, 9.5, msgT > 0 ? "#ffd860" : INK, 11.5);
  }
  function open(k) { for (var i = 0; i < 31; i++) if (save.road & 1 << i && (RA[i] === k || RB[i] === k)) return true; return false; }
  function go() {
    var V = DS.V; if (!hubIdle(V)) return say("城の 絵が 上に 出ている ときに"); if (!save.seen[sel] || sel === V.st) return; var w = [], hx = 96 + POS[sel][0], hy = 184 + POS[sel][1]; for (var i = 0; i < 31; i++) if (save.road & 1 << i && !V["r" + i]) w.push([0x7E103A + i, 1]);
    w.push([0x7E055E, hx & 255], [0x7E055F, hx >> 8], [0x7E0561, hy & 255], [0x7E0562, hy >> 8], [0x7E1036, sel]); DS.writes(w); DS.buzz(20); say(no(sel) + "の間へ！　Bで はじまります");
  }

  // ---- 3．そなえ ----
  function drawHelp(V) {
    var g = DS.g, ok = inStage(V) && V.hp > 0, i; back(); pane(8, 5, 304, 58); txt("体力", 20, 10, 11, DIM); for (i = 0; i < (ok ? V.hpm : 4); i++) arrow(34 + i * 25, 40, 0, 12, ok && i < V.hp ? "#ff8030" : "#50281c"); K.btn("hp", 176, 16, 126, 36, "満タンに する", ok && V.hp < V.hpm, { z: 14, on: "#ffd050", on2: "#e08820", c: "#50382c", c2: "#382418", ink: "#b8a088" });
    pane(8, 68, 304, 50); txt("のこり時間", 20, 73, 11, DIM); txt(ok ? clock(sec(V)) : "-:--", 34, 88, 21, ok && sec(V) < 20 ? RED : INK); K.btn("time", 176, 75, 126, 36, "1分 ふやす", ok && V.t0 < 8, { z: 14, on: "#ffd050", on2: "#e08820", c: "#50382c", c2: "#382418", ink: "#b8a088" });
    pane(8, 123, 304, 62); txt("投げる 武器", 20, 128, 11, DIM); WEP.forEach(function (t, k) { var x = 92 + k * 72, on = ok && V.wep === k, had = save.wep[k]; K.card(x, 129, 66, 50, { c: on ? "#ffd050" : had ? "#6a4020" : "#30201a", c2: on ? "#e08820" : had ? "#4a2810" : "#241812", line: "#c88838", r: 5, key: "w" + on + had }); if (had) { gem(t, x + 33, 148, 1.5); txt(ITEM[t], x + 33, 164, 10, on ? "#301000" : INK, "center", 60); } else txt("？", x + 33, 141, 20, "#806850", "center"); DS.hit("wep:" + k, x, 129, 66, 50); });
    pane(8, 189, 304, 22); txt(msgT > 0 ? msg : "手にした 武器に いつでも 持ちかえ．使った 面は 記録に のりません", 160, 194, 10.5, msgT > 0 ? "#ffd860" : INK, "center", 292);
  }
  function help(id) {
    var V = DS.V; if (!inStage(V) || V.hp < 1 || sec(V) < 1) return say("面を 歩いている ときに さわってね"); if (id === "hp") { if (V.hp >= V.hpm) return say("もう 満タンです"); DS.write(0x7E1038, V.hpm); say("体力が もどった！"); }
    else if (id === "time") { if (V.t0 >= 8) return say("もう じゅうぶん あります"); DS.write(0x7E1033, V.t0 + 1); say("時間が ふえた！"); } else { var k = +id.slice(4); if (!save.wep[k]) return say("まだ 手にしていない 武器です"); if (V.wep === k) return; DS.write(0x7E1037, k); say(ITEM[WEP[k]] + "に 持ちかえた！"); } if (G) G.help = true; DS.buzz(20);
  }
  DS.dbg = function () { var V = DS.V; return { st: V.st, stage: inStage(V), hub: onHub(V), idle: hubIdle(V), sa: V.sa, sb: V.sb, mv: V.mv, hx: V.hx, hy: V.hy, pic: !!L.pic, objs: L.objs.length, exits: L.exits, castle: !!castle, spr: Object.keys(L.spr), seen: Object.keys(save.seen), best: save.best, road: save.road }; };
  var IDS = ["st", "x", "y", "w", "h", "cx", "cy", "hp", "hpm", "life", "wep", "c1", "c0", "t0", "t1", "t2", "on1", "on2", "sa", "sb", "hx", "hy", "rp", "mv", "md"]; for (var ii = 0; ii < 31; ii++) IDS.push("r" + ii);
  if (DS.q.get("wide")) wide = true;
  DS.start({
    assets: {}, font: { rows: [], daku: "none" }, init: function (V) { IDS.forEach(function (k) { if (!(k in V)) V[k] = k === "st" ? 255 : 0; }); }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (dirty && !--dirty) DS.save("dragonsmagic_ds", save); [drawMap, drawCastle, drawHelp][tab](V); if (tab && inStage(V)) L.stage(V); K.tabs(TABS, tab, { bg: "#1c0c04", on: "#ffd050", on2: "#e08820", off: "#7a4420", off2: "#54290f", inkOn: "#301000", inkOff: "#ffe8b0", line: "#200c02", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 1) sel = DS.V.st < 24 && save.seen[DS.V.st] ? DS.V.st : 0; } else if (id === "wide") wide = !wide; else if (id === "foes") foes = !foes; else if (id === "secret") { save.secret[DS.V.st] = 1; persist(); } else if (id.indexOf("st:") === 0) sel = +id.slice(3); else if (id === "go") go(); else help(id); }
  });
})();
