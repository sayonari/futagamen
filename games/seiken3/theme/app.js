/* 聖剣伝説3：たたかい（3人の体力とゲージ，敵の体力と弱点）・ちず（いまの場所と世界）・クラス（次に覚える魔法，分かれ道）・もちもの（リングと曜日）・みちしるべ．中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var D = window.S3, TABS = ["たたかい", "ちず", "クラス", "もちもの", "みちしるべ"], ICONS = [0, 1, 2, 3, 4], tab = +(DS.q.get("tab") || 0), near = DS.q.get("far") !== "1", world = DS.q.get("world") === "1", back = -1, wasBoss = false, who = +(DS.q.get("who") || 0), fork = +(DS.q.get("fork") || 0), pick = -1;
  var save = Object.assign({ open: {}, peek: {} }, DS.load("seiken3_ds", {}));
  function keep() { DS.save("seiken3_ds", save); }
  var ELC = D.ECOL, W1 = "#ffffff", YE = "#ffe070", SO = "#c8e8c8";

  // ---- 部品 ----
  function win(x, y, w, h, o) {      // ゲームの会話の窓：緑の地に 白と黒の二重のふち
    o = o || {}; DK.card(x, y, w, h, { c: o.c || "#0c6c1c", c2: o.c2 || "#043408", r: 2, line: "#04100a", key: "w3" + (o.key || "") + (o.c || ""), more: function (g) { g.strokeStyle = o.rim || "#f8f8f8"; g.lineWidth = 1.3; g.strokeRect(1.7, 1.7, w - 3.4, h - 3.4); g.strokeStyle = "rgba(0,0,0,.75)"; g.lineWidth = 0.7; g.strokeRect(2.9, 2.9, w - 5.8, h - 5.8); } });
  }
  function ruin() {      // 地：苔むした石だたみ
    DK.put("ruin", 0, 0, 320, 240, function (g, w, h) {
      var R = DK.rnd(31), i, c = ["#34401e", "#3c4a22", "#2c381a", "#46542a", "#263014"]; g.fillStyle = "#303c1c"; g.fillRect(0, 0, w, h);
      for (i = 0; i < 2600; i++) { g.fillStyle = c[i % 5]; g.fillRect(R() * w, R() * h, 1 + R() * 2.4, 0.8 + R()); }
      for (i = 0; i < 15; i++) { var x = R() * w - 10, y = R() * h - 8, a = 20 + R() * 26, b = 14 + R() * 12; g.fillStyle = "#101408"; g.fillRect(x + 1.5, y + 2, a, b); g.fillStyle = DK.grad(g, 0, y, 0, y + b, ["#8c9480", "#646c58"]); g.fillRect(x, y, a, b); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(x, y, a, 0.8); g.globalAlpha = 0.3; for (var k = 0; k < 14; k++) { g.fillStyle = k & 1 ? "#3c4a22" : "#a8b09c"; g.fillRect(x + R() * a, y + R() * b, R() * 4, R() * 2); } g.globalAlpha = 1; }
      g.fillStyle = DK.rad(g, w / 2, h / 2, 90, 220, ["rgba(0,0,0,.15)", "rgba(0,0,0,.6)"]); g.fillRect(0, 0, w, h);
    });
  }
  function T(s, x, y, h, c, a, max, e) { return LV.text(s, x, y, h, c || W1, { a: a, max: max, edge: e === undefined ? "#021006" : e || null }); }
  function img(im, x, y, w, h, a) { if (!im || !im.width) return; var g = DS.g; g.save(); if (a !== undefined) g.globalAlpha = a; g.imageSmoothingEnabled = w < im.width; g.drawImage(im, x, y, w, h); g.restore(); }
  function fit(im, cx, by, w, h, max) { if (!im || !im.width) return; var s = Math.min(w / im.width, h / im.height, max || 2); if (s > 1) s = Math.floor(s * 3) / 3; img(im, Math.round((cx - im.width * s / 2) * 3) / 3, Math.round((by - im.height * s) * 3) / 3, im.width * s, im.height * s); }
  function bar(x, y, w, h, v, m, c, c2) { var g = DS.g, r = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; g.fillStyle = "#e8f0e8"; g.fillRect(x, y, w, h); g.fillStyle = "#081008"; g.fillRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); if (r > 0) { var q = Math.max(1.5, (w - 1.6) * r); g.fillStyle = DK.grad(g, 0, y, 0, y + h, [c, c2 || c]); g.fillRect(x + 0.8, y + 0.8, q, h - 1.6); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + 0.8, y + 0.8, q, Math.max(0.7, (h - 1.6) * 0.28)); } }
  function hpc(h) { var r = h.hp / h.mhp; return r > 0.5 ? ["#78f070", "#209830"] : r > 0.25 ? ["#f8e060", "#c08010"] : ["#ff7860", "#c01808"]; }
  function btn(id, x, y, w, s, on, o) { o = o || {}; DK.btn(id, x, y, w, o.h || 20, s, on, { c: o.c || "#3c6888", c2: o.c2 || "#1c3850", ink: "#fff", on: "#ffe070", on2: "#e0a030", inkOn: "#302000", z: o.z || 11 }); }
  function el(k, x, y, s, o) {      // 精霊の札：色の付いた丸に 1 文字
    o = o || {}; var g = DS.g, c = ELC[k]; g.save(); if (o.a) g.globalAlpha = o.a; g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, 6.3); g.fillStyle = "#fff"; g.fill(); g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2 - Math.max(0.8, s / 16), 0, 6.3); g.fillStyle = c; g.fill(); g.restore(); var z = s * 0.64; z = z >= 14 ? 14 * Math.max(1, Math.round(z / 14 * 3) / 3) : z; if (DS.lang === "ja") LV.text(D.EL[k], x + s / 2, y + s / 2 - z / 2, z, W1, { a: "center", edge: "#101010" }); else DK.fitx(D.EL[k], x + s / 2, y + s * 0.27, s * 0.46, W1, "center", s * 0.86, true);
    if (o.no) { g.strokeStyle = "#fff"; g.lineWidth = s / 6; g.beginPath(); g.moveTo(x + s * 0.12, y + s * 0.88); g.lineTo(x + s * 0.88, y + s * 0.12); g.stroke(); g.strokeStyle = "#e02010"; g.lineWidth = s / 10; g.stroke(); }
  }
  function els(m) { var o = [], i; for (i = 0; i < 8; i++) if (m >> i & 1) o.push(i); return o; }
  function face(i, x, y, s, a) { var f = LV.face[i], g = DS.g; g.fillStyle = "#101808"; g.fillRect(x - 1, y - 1, s + 2, s + 2); if (f) img(f.c, x, y, s, s, a); else { g.fillStyle = "#58705c"; g.beginPath(); g.arc(x + s / 2, y + s * 0.42, s * 0.24, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(x + s / 2, y + s * 0.95, s * 0.36, s * 0.3, 0, 3.14, 6.3); g.fill(); } g.strokeStyle = "#f0f0f0"; g.lineWidth = 0.9; g.strokeRect(x - 0.6, y - 0.6, s + 1.2, s + 1.2); }
  function ico(n, x, y, s, a) {
    var im = LV.icon("item", n); if (im) { img(im, x, y, s, s, a); return; } var g = DS.g; g.save(); if (a !== undefined) g.globalAlpha = a;      // 絵の場所が分からない品は，形だけ：小びんと 像と 札
    if (n >= 17 && n <= 20) { g.fillStyle = ["#58a8f0", "#f0f0f0", "#909090", "#d02828"][n - 17]; g.beginPath(); g.arc(x + s / 2, y + s * 0.62, s * 0.3, 0, 6.3); g.fill(); g.fillStyle = "#d8b070"; g.fillRect(x + s * 0.4, y + s * 0.1, s * 0.2, s * 0.26); g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.beginPath(); g.arc(x + s / 2, y + s * 0.62, s * 0.3, 0, 6.3); g.stroke(); }
    else { var k = { 38: 1, 56: 4, 68: 6, 75: 7 }[n]; if (k !== undefined) el(k, x + 1, y + 1, s - 2); else if (n === 82) { g.fillStyle = "#f08820"; g.beginPath(); g.ellipse(x + s / 2, y + s * 0.58, s * 0.38, s * 0.3, 0, 0, 6.3); g.fill(); g.fillStyle = "#308828"; g.fillRect(x + s * 0.45, y + s * 0.14, s * 0.1, s * 0.18); g.strokeStyle = "#a04808"; g.lineWidth = 0.8; g.beginPath(); g.ellipse(x + s / 2, y + s * 0.58, s * 0.16, s * 0.3, 0, 0, 6.3); g.stroke(); } else { g.fillStyle = "#a07838"; DK.rr(g, x + s * 0.16, y + s * 0.16, s * 0.68, s * 0.68, 2); g.fill(); g.strokeStyle = "#f0e0b0"; g.lineWidth = 0.9; g.stroke(); } } g.restore();
  }
  // ---- 時間：1 日は 16 時×32 きざみ．1 きざみは 地上で 120 コマ（2 秒），フラミーの上では 16 コマ．5〜12 時が昼，残りが夜 ----
  function clock(V) { var t = V.hour % 16 * 32 + V.min % 32, day = t >= 160 && t < 416, left = day ? 416 - t : t >= 416 ? 672 - t : 160 - t; return { t: t, day: day, left: Math.round(left * (flying(V) ? 16 : 120) / 60), stop: V.hold > 0 && V.hold < 128 }; }
  function mmss(s) { return Math.floor(s / 60) + ":" + DS.pad(s % 60, 2, "0"); }
  function timeBar(V, x, y, w) {      // 曜日と 昼夜の帯
    var c = clock(V), d = D.DAY[V.day % 7], g = DS.g; win(x, y, w, 22, { c: c.day ? "#2868a8" : "#202858", c2: c.day ? "#103868" : "#0c1030", key: c.day ? "d" : "n" });
    if (d[1] >= 0) el(d[1], x + 5, y + 3, 16); else { g.fillStyle = "#f060a0"; DK.star(x + 13, y + 11, 8, "#ff90c0"); } T(d[0], x + 25, y + 6, 11, W1, "left", 100); DS.hit("day", x, y, 128, 22);
    var bx = x + 132, bw = w - 132 - 84; g.fillStyle = "#101828"; g.fillRect(bx - 1, y + 7, bw + 2, 8); g.fillStyle = "#283070"; g.fillRect(bx, y + 8, bw, 6); g.fillStyle = "#58b0f0"; g.fillRect(bx + bw * 160 / 512, y + 8, bw / 2, 6); var px = bx + bw * c.t / 512; g.beginPath(); g.arc(px, y + 11, 5, 0, 6.3); g.fillStyle = c.day ? "#ffd840" : "#f0f0d0"; g.fill(); g.strokeStyle = "#402800"; g.lineWidth = 0.8; g.stroke(); if (!c.day) { g.beginPath(); g.arc(px + 2, y + 10, 3.6, 0, 6.3); g.fillStyle = "#283070"; g.fill(); }
    T(c.stop ? "時が とまっている" : c.day ? "夜まで" : "朝まで", x + w - 80, y + 6, 11, SO, "left", c.stop ? 74 : 34); if (!c.stop) T(mmss(c.left), x + w - 6, y + 4, 14, YE, "right", 40);
  }

  // ---- 値が届いたとき ----
  function update(V, first) {
    LV.tick(V, first); if (first) { back = -1; wasBoss = false; pick = -1; } if (LV.where === "title") { back = -1; wasBoss = false; return; }
    var b = LV.foes.some(function (e) { return e.boss; }); if (b && !wasBoss) { wasBoss = true; back = tab; tab = 0; } else if (!b && wasBoss && LV.lit && !LV.foes.length) { wasBoss = false; if (tab === 0 && back >= 0) tab = back; back = -1; }
    if (tab === 1 || tab === 4) LV.wake(); if (LV.hero[0] && !LV.hero[who]) who = 0;
  }

  // ---- 1．たたかい ----
  function ail(h) { var o = []; if (h.hp === 0) return ["たおれた"]; var a = h.a2, b = h.a1; if (a & 0x40) o.push("ねむり"); if (a & 8) o.push("毒"); if (a & 2) o.push("火だるま"); if (a & 4) o.push("ちびっこ"); if (a & 16) o.push("モーグリ"); if (b & 0x20) o.push("声が 出ない"); if (a & 0xA1) o.push("異常"); return o; }
  function buffs(h) { var o = [], u = h.up, v = h.up2; if (u & 0x40) o.push(["攻", 1]); if (u & 0x80) o.push(["攻", 0]); if (v & 4) o.push(["防", 1]); if (v & 8) o.push(["防", 0]); if (v & 0x50) o.push(["魔", 1]); if (v & 0xA0) o.push(["魔", 0]); if (u & 0x14) o.push(["素", 1]); if (u & 0x28) o.push(["素", 0]); return o; }
  function none(x, y, w, h) { win(x, y, w, h, { c: "#28301c", c2: "#14180e", key: "no", rim: "#707868" }); }
  function hero(i, x, y, w, h) {
    var q = LV.hero[i], g = DS.g; if (!q) { none(x, y, w, h); return; }
    var dead = q.hp === 0, low = q.hp / q.mhp <= 0.25, p = DK.pulse(8); win(x, y, w, h, dead ? { c: "#585c58", c2: "#2c302c", key: "dead" } : low ? { c: p > 0.5 ? "#b03020" : "#982818", c2: "#480c08", key: "low" } : { key: "h" });
    face(i, x + 7, y + 7, 28, dead ? 0.45 : 1); if (q.sab) { var sb = els(q.sab)[0]; el(sb, x + 26, y + 24, 14); }
    T(q.nm || "", x + 41, y + 5, 10, SO, "left", 32, null); T("L" + q.lv, x + w - 6, y + 5, 10, SO, "right", 24, null);
    T("" + q.hp, x + w - 6, y + 16, 23.33, dead ? "#c0c4c0" : low ? "#ffd8c8" : q.hp / q.mhp <= 0.5 ? YE : W1, "right", 60); bar(x + 6, y + 42, w - 12, 8, q.hp, q.mhp, hpc(q)[0], hpc(q)[1]);
    T("MP", x + 5, y + 54, 8.4, "#98d0ff", "left", 15, null); T("" + q.mp, x + 48, y + 51, 14, q.mp < 3 ? "#90a0a0" : W1, "right", 28); bar(x + 50, y + 54, w - 56, 7, q.mp, q.mmp, "#70b8ff", "#2858c8");
    var n = q.gm || 4, gw = (w - 12 - (n - 1) * 1.5) / n, k, full = q.g >= n, can = q.g >= 4; for (k = 0; k < n; k++) { g.fillStyle = "#081008"; g.fillRect(x + 6 + k * (gw + 1.5), y + 66, gw, 10); if (k < q.g) { g.fillStyle = full ? (p > 0.5 ? "#fff8c0" : "#ffb030") : k < 4 ? (can ? "#ffd040" : "#48a8f0") : k < 7 ? "#ff9030" : "#ff5040"; g.fillRect(x + 6 + k * (gw + 1.5) + 0.7, y + 66.7, gw - 1.4, 8.6); } g.strokeStyle = "#e0e8e0"; g.lineWidth = 0.6; g.strokeRect(x + 6 + k * (gw + 1.5), y + 66, gw, 10); }
    var s = ail(q), b = buffs(q); if (s.length) { g.fillStyle = dead ? "#303030" : "#8c1058"; g.fillRect(x + 4, y + 64, w - 8, 15); g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.strokeRect(x + 4, y + 64, w - 8, 15); T(s[0], x + 9, y + 66.5, 10.5, W1, "left", 52); var cu = dead ? 89 : q.a2 & 0xFF ? 87 : 0, ha = cu ? LV.have(cu) : 0; if (cu) { ico(cu, x + w - 34, y + 64.5, 14, ha ? 1 : 0.35); T("×" + ha, x + w - 7, y + 66.5, 10, ha ? YE : "#c0a0a0", "right", 20, null); } }
    else b.slice(0, 3).forEach(function (c, j) { var X = x + 7 + j * 15, Y = y + 64; g.fillStyle = c[1] ? "#d05010" : "#3050a0"; g.fillRect(X, Y, 14, 14); T(c[0], X + 1, Y + 1.5, 9.33, W1, "left", 9, null); g.fillStyle = "#fff"; g.beginPath(); if (c[1]) { g.moveTo(X + 11.5, Y + 3); g.lineTo(X + 13.5, Y + 8); g.lineTo(X + 9.5, Y + 8); } else { g.moveTo(X + 11.5, Y + 11); g.lineTo(X + 13.5, Y + 6); g.lineTo(X + 9.5, Y + 6); } g.fill(); });
  }
  function drawFight(V) {
    ruin(); timeBar(V, 2, 1, 316); var i; for (i = 0; i < 3; i++) hero(i, 2 + i * 106, 25, 104, 82);
    var F = LV.foes, boss = F.filter(function (e) { return e.boss; })[0];
    if (boss) { giant(boss, F.filter(function (e) { return e.boss && e !== boss; }), 2, 109, 316, 103); return; }
    if (F.length) { var kinds = {}, L = []; F.forEach(function (e) { var k = kinds[e.kind]; if (k) { k.n++; return; } kinds[e.kind] = { e: e, n: 1 }; L.push(kinds[e.kind]); }); for (i = 0; i < 3; i++) if (L[i]) foe(L[i].e, L[i].n, 2 + i * 106, 109, 104, 103); else none(2 + i * 106, 109, 104, 103); return; }
    calm(V, 2, 109, 316, 103);
  }
  function weakRow(e, x, y, s, max) {
    var wk = els(e.weak), X = x; if (!wk.length) { T("弱点 なし", x, y + s / 2 - 6, 12, "#c8d0c8", "left", 60); return x + 62; }
    wk.slice(0, max).forEach(function (k) { el(k, X, y, s); X += s + 3; }); return X;
  }
  function foe(e, n, x, y, w, h) {
    var c = hpc(e), pic = LV.pics[e.kind]; win(x, y, w, h, { c: "#7c2c38", c2: "#300c14", key: "foe" }); T(LV.name("mon", e.kind), x + 6, y + 6, 11.67, W1, "left", w - (n > 1 ? 32 : 12)); if (n > 1) T("×" + n, x + w - 6, y + 6, 11.67, YE, "right", 24);
    if (pic) fit(pic.c, x + 23, y + 55, 36, 33, 1.34); T("" + e.hp, x + w - 6, y + 21, 18.67, W1, "right", 58); bar(x + 43, y + 42, w - 49, 9, e.hp, e.mhp, c[0], c[1]);
    T("弱点", x + 7, y + 60, 10, YE, "left", 24, null); if (els(e.weak).length) weakRow(e, x + 33, y + 58, 28, 2); else T("なし", x + 36, y + 62, 14, "#d8d0d0", "left", 40);
    var no = els((e.none | e.drain | e.half) & ~e.weak); if (no.length) { T("きかない", x + 7, y + 90, 8.5, "#ffb8a8", "left", 32, null); no.slice(0, 4).forEach(function (k, j) { el(k, x + 41 + j * 14, y + 87, 12, { no: true }); }); }
  }
  function known(k) { var o = []; LV.hero.forEach(function (h, i) { if (!h || !h.hp) return; h.sp.forEach(function (s) { if (D.ATK[k].indexOf(s) >= 0 || D.SABER[k] === s) o.push({ s: s, i: i, sab: D.SABER[k] === s }); }); }); o.sort(function (a, b) { return (a.sab ? 1 : 0) - (b.sab ? 1 : 0) || D.ATK[k].indexOf(a.s) - D.ATK[k].indexOf(b.s); }); return o; }
  function giant(e, more, x, y, w, h) {
    var c = hpc(e), pic = LV.pics[e.kind], g = DS.g, wk = els(e.weak); win(x, y, w, h, { c: "#802028", c2: "#280408", key: "boss" }); DK.well(x + 6, y + 6, 84, h - 12, "#180408", 2); if (pic) fit(pic.c, x + 48, y + h - 9, 78, h - 18, 1.34); else { var ow = els(e.drain)[0]; if (ow === undefined) ow = els(e.none)[0]; if (ow === undefined) ow = els(e.half)[0]; if (ow !== undefined) el(ow, x + 26, y + 30, 44, { a: 0.6 }); else T("？", x + 48, y + 34, 28, "#806068", "center"); }
    T(LV.name("mon", e.kind), x + 96, y + 7, 14, W1, "left", 118); T("" + e.hp, x + w - 8, y + 5, 18.67, W1, "right", 92); bar(x + 96, y + 26, w - 104, 12, e.hp, e.mhp, c[0], c[1]); var pc = Math.max(1, Math.ceil(e.hp * 100 / e.mhp)); T(pc + "%", x + w - 12, y + 27, 9.33, W1, "right");
    T("弱点", x + 96, y + 50, 12, YE, "left", 28); var X = wk.length ? weakRow(e, x + 126, y + 42, 32, 2) : (T("なし", x + 128, y + 48, 16, "#d8d0d0"), x + 160);
    var ok = []; wk.forEach(function (k) { ok = ok.concat(known(k)); }); ok.slice(0, 2).forEach(function (q, j) { var Y = y + 42 + j * 17, nx = Math.max(X + 2, x + 198); DK.well(nx, Y, x + w - 7 - nx, 16, "#0008", 2); face(q.i, nx + 3, Y + 2, 12); T(LV.name("spell", q.s), nx + 19, Y + 3, 10.5, W1, "left", x + w - 28 - nx, null); });
    if (!ok.length) T(wk.length ? "セイバーか 武器で" : "武器と 必殺技で", x + w - 8, y + 52, 10.5, SO, "right", 92);
    var X2 = x + 96, Y2 = y + 82, no = els(e.none), dr = els(e.drain & ~e.none), hf = els(e.half & ~(e.none | e.drain)); [[dr, "吸収"], [no, "無効"], [hf, "半減"]].forEach(function (q) { if (!q[0].length || X2 > x + w - 44) return; T(q[1], X2, Y2 + 2.5, 10, "#ffb8a8", "left", 22, null); X2 += 23; q[0].slice(0, 5).forEach(function (k) { if (X2 > x + w - 18) return; el(k, X2, Y2, 15, { no: true }); X2 += 16.5; }); X2 += 7; }); if (X2 === x + 96) T("どの精霊の 魔法も ふつうに 効く", X2, Y2 + 2.5, 10, SO, "left", w - 106, null);
    if (more.length) { var m = more[0]; T(LV.name("mon", m.kind) + " " + m.hp, x + w - 8, Y2 + 3, 9.33, YE, "right", 70); }
  }
  function nexts(h) { var L = LV.learn(h.ch, h.tier, h.dk), o = []; L.forEach(function (q) { var up = h.sp.indexOf(q.s) >= 0; if (up && !(h.sl[q.s] < q.t)) return; var e = D.elOf(q.s), got = e < 0 || (e < 4 ? LV.f(0xEA) >> e & 1 : LV.fh(0xEA) >> (e - 4) & 1); o.push({ s: q.s, k: q.k, v: q.v, need: Math.max(0, q.v - h.st[q.k - 1]), el: e, got: got, up: up }); }); o.some(function (n) { return !n.need && n.got && (n.first = true); });      /* 条件を満たした物は，1回のレベルアップで 表の上から1つずつ覚える．覚えている魔法が強くなるのも1回に数える */ o.sort(function (a, b) { return a.need - b.need || (b.got ? 1 : 0) - (a.got ? 1 : 0); }); return o; }
  function calm(V, x, y, w, h) {      // 敵がいないとき：次に覚える魔法と，クラスチェンジまで
    for (var i = 0; i < 3; i++) { var q = LV.hero[i], X = x + i * 106, W = 104; if (!q) { none(X, y, W, h); continue; } win(X, y, W, h, { key: "calm" }); T(LV.name("class", LV.classNo(q.ch, q.tier, q.dk)), X + 6, y + 6, 11, YE, "left", W - 12); DS.hit("who:" + i, X, y, W, h);
      var L = nexts(q), a = L[0]; T("つぎの 魔法", X + 6, y + 23, 9.33, SO, "left", 90, null);
      if (a) { T(LV.name("spell", a.s), X + 6, y + 35, 11, W1, "left", W - 12); if (a.need) { T(D.STAT[a.k - 1], X + 6, y + 51, 11, "#a8e8ff", "left", 40); T("あと " + a.need, X + W - 6, y + 48, 14, YE, "right", 52); } else T(a.got ? (a.up ? "レベルが 上がると 強くなる" : "レベルが 上がると おぼえる") : a.el >= 0 ? D.ENAME[a.el] + "の 力が いる" : "", X + 6, y + 52, 9.33, "#a8e8ff", "left", W - 12, null); } else T(LV.learn(q.ch, q.tier, q.dk).length ? "ぜんぶ おぼえた" : "いまのクラスには ない", X + 6, y + 38, 10, "#c8d8c8", "left", W - 12);
      var need = q.tier === 0 ? 18 : q.tier === 1 ? 38 : 0; if (need) { var r = q.lv >= need; DS.g.fillStyle = r ? "#c87010" : "#0006"; DS.g.fillRect(X + 5, y + 68, W - 10, 29); T("クラスチェンジ", X + 9, y + 71, 9.33, r ? W1 : SO, "left", W - 18, null); T(r ? "できる!" : "あと レベル " + (need - q.lv), X + W - 9, y + 82, 12, r ? "#fff8c0" : YE, "right", W - 18); } else { T("最後の クラス", X + W / 2, y + 78, 10, SO, "center", W - 12, null); } }
  }

  // ---- 2．ちず ----
  function placeName(i) { return LV.ready && i >= 0 && i < 52 ? i === 15 ? "" : LV.name("place", i) : ""; }
  function here(V) { var a = D.area(LV.loc); return a >= 0 ? a : V.area < 52 ? V.area : -1; }
  function flying() { return !!LV.fly; }
  function drawMap(V) {
    ruin(); var fl = flying(V), g = DS.g, M = LV.map, a = here(V); if (world || fl) { drawWorld(V, fl); return; }
    win(2, 2, 316, 22, { key: "t" }); T(placeName(a) || "いまいる所", 9, 6, 14, W1, "left", 170); var G = goal(); T(G.t, 311, 7.5, 11, YE, "right", 124); DS.hit("tab:4", 186, 2, 130, 22);
    var X = 4, Y = 27, W = 312, H = 161; DK.well(X - 1, Y - 1, W + 2, H + 2, "#080c08", 1); if (!M) { T("地図を ひろげています", 160, 100, 12, SO, "center"); } else {
      var me = LV.sprites[0], S = near ? 1 : Math.min(W / M.w, H / M.h), cw = M.w * S, ch = M.h * S; if (S > 1) { S = Math.min(1.34, S); cw = M.w * S; ch = M.h * S; } var mx = me ? me.x : M.w / 2, my = me ? me.y : M.h / 2, ox = cw <= W ? X + (W - cw) / 2 : X - Math.max(0, Math.min(cw - W, mx * S - W / 2)), oy = ch <= H ? Y + (H - ch) / 2 : Y - Math.max(0, Math.min(ch - H, my * S - H / 2)); ox = Math.round(ox * 3) / 3; oy = Math.round(oy * 3) / 3;
      g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.imageSmoothingEnabled = S !== 1; g.drawImage(M.c, ox, oy, cw, ch); g.fillStyle = "rgba(0,8,0,.1)"; g.fillRect(X, Y, W, H);
      var lab = []; LV.exits.forEach(function (e) { var ex = ox + e.x * 16 * S, ey = oy + e.y * 16 * S; if (ex < X - 4 || ey < Y - 4 || ex > X + W + 4 || ey > Y + H + 4) return; var px = Math.max(X + 7, Math.min(X + W - 7, ex)), py = Math.max(Y + 7, Math.min(Y + H - 7, ey)), p = 4.4 + DK.pulse(16) * 1.2, to = D.area(e.to); g.beginPath(); g.arc(px, py, p, 0, 6.3); g.fillStyle = "#30d8ff"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.stroke(); if (to >= 0 && to !== a && hide(to) < 1) lab.push([placeName(to), px, py]); });
      LV.foes.forEach(function (e) { var ex = ox + e.x * S, ey = oy + e.y * S; g.beginPath(); g.arc(ex, ey - 3, e.boss ? 7 : 4, 0, 6.3); g.fillStyle = "#f03020"; g.fill(); g.strokeStyle = "#300"; g.lineWidth = 1; g.stroke(); });
      for (var i = 2; i >= 0; i--) { var s = LV.sprites[i]; if (!s || !LV.hero[i]) continue; var sx = ox + s.x * S, sy = oy + s.y * S, z = i ? 12 : 17; if (i) { g.globalAlpha = 0.95; } var f = LV.face[i]; g.globalAlpha = 1; if (i && me && Math.hypot(s.x - me.x, s.y - me.y) * S < 15) continue; var fy = sy - z / 2 - 4; if (!i) { g.beginPath(); g.moveTo(sx - 5, fy + z / 2 + 1); g.lineTo(sx + 5, fy + z / 2 + 1); g.lineTo(sx, fy + z / 2 + 7); g.fillStyle = "#fff"; g.fill(); } g.fillStyle = i ? "#e0e0e0" : DK.pulse(12) > 0.4 ? "#ffe040" : "#fff"; g.fillRect(sx - z / 2 - 1.3, fy - z / 2 - 1.3, z + 2.6, z + 2.6); if (f) img(f.c, sx - z / 2, fy - z / 2, z, z); else { g.fillStyle = "#c83018"; g.fillRect(sx - z / 2, fy - z / 2, z, z); } }
      var used = []; lab.forEach(function (l) { var w = Math.min(104, LV.textW(l[0], 10.5)) + 8, x = Math.max(X + 2, Math.min(X + W - w - 2, l[1] - w / 2)), y = l[2] > Y + H - 26 ? l[2] - 22 : l[2] + 8, t = 0; while (t++ < 6 && used.some(function (u) { return x < u[0] + u[2] && x + w > u[0] && y < u[1] + 15 && y + 15 > u[1]; })) y += l[2] > Y + H / 2 ? -15 : 15; if (y < Y + 1 || y > Y + H - 15) return; if (used.some(function (u) { return u[3] === l[0] && Math.abs(u[0] - x) < 60 && Math.abs(u[1] - y) < 40; })) return; used.push([x, y, w, l[0]]); g.fillStyle = "rgba(4,32,12,.9)"; g.fillRect(x, y, w, 14); g.strokeStyle = "#30d8ff"; g.lineWidth = 0.8; g.strokeRect(x, y, w, 14); LV.text(l[0], x + w / 2, y + 1.8, 10.5, W1, { a: "center", max: 104 }); });
      g.restore();
    }
    btn("near", 4, 191, 76, near ? "ぜんたい" : "ちかく"); btn("world", 84, 191, 88, "世界の地図"); var c = clock(V); g.beginPath(); g.arc(188, 201, 6, 0, 6.3); g.fillStyle = c.day ? "#ffd840" : "#e8e8c8"; g.fill(); if (!c.day) { g.beginPath(); g.arc(191, 199, 4.6, 0, 6.3); g.fillStyle = "#202c18"; g.fill(); } T(c.stop ? c.day ? "昼" : "夜" : (c.day ? "夜まで " : "朝まで ") + mmss(c.left), 199, 195, 12, W1, "left", 70); g.beginPath(); g.arc(277, 201, 4, 0, 6.3); g.fillStyle = "#30d8ff"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke(); T("出入り口", 284, 196, 10, W1, "left", 33);
  }
  // 話が進むまで 名前を出さない所：0＝出してよい
  function hide(i) { var n = count(), b = LV.f(0xC6), q; for (q = 0; q < D.PLACE.length; q++) if (D.PLACE[q][0] === i) { var lv = D.PLACE[q][3] || 0; return lv === 1 && n < 3 || lv === 2 && !b && LV.fh(0xE0) < 4 ? 1 : 0; } return i >= 42 && i <= 50 && i !== 47 && !b && LV.fh(0xE0) < 4 ? 1 : 0; }
  function drawWorld(V, fl) {
    var g = DS.g, X = 4, Y = 27, W = 312, H = 161, Z = fl ? 1.2 : near ? 0.9 : H / 512, a = here(V); win(2, 2, 316, 22, { key: "t" }); var G = goal(), pl = G.p || []; T(G.t, 9, 6, 13, YE, "left", 216); T("赤い輪が 目当て", 311, 8, 10, pl.length ? "#ffb0a0" : "#0000", "right", 80, null); DS.hit("tab:4", 2, 2, 220, 22); DK.well(X - 1, Y - 1, W + 2, H + 2, "#103c90", 1); LV.wake();
    if (!LV.world) { T("地図を ひろげています", 160, 100, 12, W1, "center"); } else {
      var me = null, i; if (fl && !V.holy) me = [(V.fx & 2047) / 4, (V.fy & 2047) / 4]; else D.PLACE.forEach(function (p) { if (p[0] === a) me = me || [p[1] * 2, p[2] * 2]; }); var c = me || [256, 256], S = Z, cw = 512 * S, ox = cw <= W ? X + (W - cw) / 2 : X - Math.max(0, Math.min(cw - W, c[0] * S - W / 2)), oy = Y - Math.max(0, Math.min(cw - H, c[1] * S - H / 2)); if (cw <= H + 1) oy = Y + (H - cw) / 2;
      g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.imageSmoothingEnabled = S < 1; g.drawImage(LV.world, ox, oy, cw, cw); var used = [];
      D.PLACE.forEach(function (p) { if (hide(p[0])) return; var x = ox + p[1] * 2 * S, y = oy + p[2] * 2 * S, go = pl.indexOf(p[0]) >= 0; if (x < X - 10 || x > X + W + 10 || y < Y - 10 || y > Y + H + 10) return; g.beginPath(); g.arc(x, y, near || fl ? 3.2 : 1.8, 0, 6.3); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#102010"; g.lineWidth = 1; g.stroke(); if (go) { g.beginPath(); g.arc(x, y, (near || fl ? 8 : 5) + DK.pulse(14) * 2, 0, 6.3); g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.stroke(); g.strokeStyle = "#f02818"; g.lineWidth = 2; g.stroke(); } if (!near && !fl) return; var n = placeName(p[0]), w = Math.min(92, LV.textW(n, 10)) + 4, lx = Math.max(X + 1, Math.min(X + W - w - 1, x - w / 2)), ly = y + 5, t = 0; while (t++ < 5 && used.some(function (u) { return lx < u[0] + u[2] && lx + w > u[0] && ly < u[1] + 12 && ly + 12 > u[1]; })) ly += t === 1 ? -22 : t === 2 ? 34 : -46; if (ly < Y || ly > Y + H - 12 || used.some(function (u) { return lx < u[0] + u[2] && lx + w > u[0] && ly < u[1] + 11 && ly + 11 > u[1]; })) return; used.push([lx, ly, w]); LV.text(n, lx + 2, ly, 10, go ? "#ffe070" : W1, { max: 92, edge: "#08180c" }); });
      if (me) { var mx = ox + me[0] * S, my = oy + me[1] * S, p = DK.pulse(10); g.beginPath(); g.moveTo(mx, my - 2); g.lineTo(mx - 6, my - 13 - p * 2); g.lineTo(mx + 6, my - 13 - p * 2); g.closePath(); g.fillStyle = "#ffe040"; g.fill(); g.strokeStyle = "#402000"; g.lineWidth = 1.2; g.stroke(); } g.restore();
    }
    if (!fl) { btn("world", 4, 191, 88, "ここの地図"); btn("near", 96, 191, 76, near ? "ぜんたい" : "ちかく"); } else T("空の上", 10, 196, 12, W1); T("黄色の しるしが いまいる所", 312, 196, 10, SO, "right", 130);
  }

  // ---- 3．クラス ----
  function drawClass(V) {
    ruin(); var h = LV.hero[who], i, g = DS.g; for (i = 0; i < 3; i++) { var q = LV.hero[i], X = 2 + i * 106; win(X, 2, 104, 24, i === who ? { c: "#a07018", c2: "#503000", key: "on" } : { key: "off" }); if (q) { face(i, X + 6, 5, 18); T(q.nm || "", X + 28, 4.5, 10.5, W1, "left", 46); T(LV.name("class", LV.classNo(q.ch, q.tier, q.dk)), X + 28, 16, 7.6, YE, "left", 70, null); T("L" + q.lv, X + 98, 4.5, 9.33, SO, "right", 24, null); DS.hit("who:" + i, X, 2, 104, 24); } }
    if (!h) { win(2, 28, 316, 184); T("仲間が まだ いない", 160, 110, 14, SO, "center"); return; } if (fork) { drawFork(h); return; }
    // 能力値と，いまのクラスでの上限
    win(2, 28, 128, 184, { key: "st" }); var M = LV.maxes(h.ch, h.tier, h.dk), N = nexts(h); T("能力", 9, 33, 11, YE); T("最大", 122, 33, 10, SO, "right", 30, null);
    var want = {}; N.forEach(function (n) { if (n.need && !(n.k in want)) want[n.k] = n; }); for (i = 0; i < 6; i++) { var Y = 47 + i * 22, top = h.st[i] >= M[i], wn = want[i + 1]; if (wn) { g.fillStyle = "rgba(255,224,112,.22)"; g.fillRect(6, Y - 1, 120, 21); } T(D.STAT[i], 9, Y + 3, 12, wn ? YE : W1, "left", 36); T("" + h.st[i], 72, Y, 16.33, top ? "#90ffa0" : W1, "right", 26); bar(76, Y + 6, 28, 7, h.st[i], M[i], top ? "#60e070" : "#58b0f0", top ? "#208030" : "#2058a0"); T("" + M[i], 122, Y + 3, 11, top ? "#90ffa0" : SO, "right", 18, null); }
    var next = h.tier === 0 ? 18 : h.tier === 1 ? 38 : 0, rdy = next && h.lv >= next; if (next) btn("fork", 7, 183, 118, rdy ? "クラスチェンジ できる!" : "分かれ道を 見る", rdy, { h: 24, z: 11 }); else T("最後の クラス", 66, 190, 11, SO, "center");
    // 次に覚える魔法
    win(132, 28, 186, 184, { key: "sp" }); T(N.length || !h.sp.length ? "これから おぼえる魔法" : "おぼえた魔法", 139, 33, 11, YE, "left", 120); if (!N.length) { T(LV.learn(h.ch, h.tier, h.dk).length ? "これで ぜんぶ" : "いまのクラスには ない", h.sp.length ? 311 : 225, h.sp.length ? 34 : 100, h.sp.length ? 9.33 : 12, SO, h.sp.length ? "right" : "center", h.sp.length ? 70 : 170, null); var two = h.sp.length > 7; h.sp.forEach(function (q, j) { var n = two ? Math.ceil(h.sp.length / 2) : 7, cx = 138 + (j / n | 0) * 89, Y = 49 + j % n * 22, e = D.elOf(q); DK.well(cx, Y, two ? 87 : 176, 20, "#0006", 2); if (e >= 0) el(e, cx + 2, Y + 2, 16); T(LV.name("spell", q), cx + (e >= 0 ? 21 : 5), Y + 4.5, two ? 10 : 12, W1, "left", (two ? 86 : 174) - (e >= 0 ? 23 : 8)); }); }
    N.slice(0, 7).forEach(function (n, j) { var Y = 48 + j * 20.5; DK.well(137, Y, 176, 19, "#0006", 2); if (n.el >= 0) el(n.el, 139, Y + 1.5, 16, n.got ? {} : { a: 0.5 }); T(LV.name("spell", n.s), 159, Y + 4, 10.5, n.up ? "#a8e8ff" : W1, "left", n.up ? 66 : 88); if (n.up) T("強化", 228, Y + 5, 9.33, "#a8e8ff", "left", 22, null); if (n.need) { T(D.STAT[n.k - 1], 284, Y + 4.5, 10, "#a8e8ff", "right", 32, null); T("+" + n.need, 310, Y + 2, 14, YE, "right", 25); } else T(n.first ? "次の レベル" : n.got ? "そのあと" : "精霊が まだ", 310, Y + 4.5, 9.33, n.got ? "#90ffa0" : "#ffc0a0", "right", 58, null); }); if (N.length > 7) T("ほか " + (N.length - 7), 312, 196, 9.33, SO, "right", 60, null);
  }
  function drawFork(h) {      // 光と闇の 分かれ道
    var t = h.tier + 1, g = DS.g, base = h.ch * 8 + (h.tier ? 2 + (h.dk & 1) : 0), seal = h.tier === 1 && !save.peek[base]; [0, 1].forEach(function (b) {
      var X = 2 + b * 159, W = 157, d = h.tier === 0 ? b : h.dk & 1 | b << 1, L = LV.learn(h.ch, t, d), M = LV.maxes(h.ch, t, d); win(X, 28, W, 162, b ? { c: "#402060", c2: "#180828", key: "dk" } : { c: "#907020", c2: "#3c2c04", key: "lt" }); T(b ? "闇" : "光", X + 7, 33, 18.67, b ? "#d0a8ff" : "#fff0a0");
      if (seal) { T("？？？", X + W / 2 + 8, 36, 14, W1, "center"); } else T(LV.name("class", LV.classNo(h.ch, t, d)), X + 31, 36, 14, W1, "left", W - 38);
      if (h.tier === 1) { var n = D.proof(h.ch, h.dk & 1, b), c = LV.have(n); if (!seal) { ico(n, X + 7, 54, 18, c ? 1 : 0.5); T(LV.name("item", n), X + 28, 57, 10.5, c ? "#90ffa0" : W1, "left", 96); T(c ? "ある" : "まだ", X + W - 7, 57, 10.5, c ? "#90ffa0" : "#ffb0a0", "right", 24); } }
      if (seal) return; var y0 = h.tier === 1 ? 75 : 55; if (!L.length) T("魔法は ない", X + W / 2, y0 + 20, 11, SO, "center"); var two = L.length > 6; L.forEach(function (q, j) { var r = two ? 6 : 6, cx = X + 6 + (j / r | 0) * 74, cy = y0 + (j % r) * 14.5, e = D.elOf(q.s); if (e >= 0) el(e, cx, cy, 12.5); T(LV.name("spell", q.s), cx + (e >= 0 ? 15 : 2), cy + 1.8, 9.33, h.sp.indexOf(q.s) >= 0 ? "#a8b8a8" : q.t === 3 ? "#ffe8a0" : W1, "left", (two ? 72 : 144) - (e >= 0 ? 16 : 3), null); });
      var now = LV.maxes(h.ch, h.tier, h.dk); M.forEach(function (v, i) { var cx = X + 6 + i * 24.6; T(D.ST1[i + 1], cx + 11, 163, 9.33, SO, "center", 12, null); T("" + v, cx + 11, 174, 11.67, v >= now[i] + 6 ? YE : W1, "center", 22); });
    });
    if (seal) { win(46, 70, 228, 98, { key: "seal" }); btn("peek", 62, 78, 196, "最後の クラスを ひらいて 見る", true, { h: 30, z: 12 }); T("マナストーンか 女神像で 品物を 1つ 使う", 160, 116, 11, W1, "center", 214); ico(29, 56, 138, 20); T("？？？の種を うえきばちに 植える", 80, 143, 10, SO, "left", 150, null); T("×" + LV.have(29), 264, 141, 14, LV.have(29) ? YE : SO, "right", 30); }
    btn("fork", 4, 191, 76, "もどる"); T(h.tier === 0 ? "レベル 18 から．マナストーンか 女神像で" : "レベル 38 から．うすい黄色は 全体に かけられる", 314, 196, 10, SO, "right", 228, null);
  }

  // ---- 4．もちもの ----
  function drawItems(V) {
    ruin(); timeBar(V, 2, 1, 316); var d = D.DAY[V.day % 7], i, g = DS.g; win(2, 25, 316, 101, { key: "ring" }); T("リング", 9, 30, 11, YE); T(V.money + " ルク", 311, 30, 11.67, W1, "right", 90);
    for (i = 0; i < 10; i++) { var r = LV.ring.filter(function (q) { return q.i === i; })[0], X = 7 + i % 5 * 61.6, Y = 43 + (i / 5 | 0) * 33; DK.well(X, Y, 59, 30, pick === i && r ? "#c0901880" : "#0006", 3); if (!r) continue; ico(r.n, X + 3, Y + 3, 24); T("" + r.c, X + 55, Y + 7, 18.67, r.c === 1 ? "#ffb090" : W1, "right", 26); DS.hit("ring:" + i, X, Y, 59, 30); }
    var s = LV.ring.filter(function (q) { return q.i === pick; })[0] || LV.ring[0]; T(s ? LV.name("item", s.n) + "  " + (DS.lang === "ja" ? D.USE[s.n] || "" : "") : "リングは からっぽ", 9, 111, 10.5, SO, "left", 300, null); if (s && DS.lang !== "ja" && D.USE[s.n]) DK.fitx(D.USE[s.n], 312, 112, 10, SO, "right", 190);
    // 倉庫に残っている 回復と，種
    win(2, 128, 156, 84, { key: "st2" }); T("倉庫の 残り", 9, 133, 11, YE); [83, 84, 85, 86, 87, 89].forEach(function (n, k) { var X = 7 + k % 3 * 49.5, Y = 146 + (k / 3 | 0) * 21, c = LV.store ? LV.store[n] : 0; ico(n, X, Y, 18, c ? 1 : 0.35); T("" + c, X + 45, Y + 4, 12.5, c ? W1 : "#90a890", "right", 24); }); var seeds = 0; for (i = 25; i <= 30; i++) seeds += LV.have(i); ico(29, 7, 189, 18, seeds ? 1 : 0.35); T("まだ 植えていない種", 28, 193, 10, seeds ? W1 : "#90a890", "left", 96, null); T("" + seeds, 151, 191, 12.5, seeds ? YE : "#90a890", "right", 24);
    // 一週間
    win(160, 128, 158, 84, { c: "#284878", c2: "#0c1838", key: "wk" }); T("曜日", 167, 133, 11, YE); for (i = 0; i < 7; i++) { var X = 168 + i * 20.6, on = i === V.day % 7, e = D.DAY[i][1]; if (on) { g.fillStyle = "#ffe070"; DK.rr(g, X - 2, 145, 21, 21, 4); g.fill(); } if (e >= 0) el(e, X, 147, 17, on ? {} : { a: 0.55 }); else DK.star(X + 8.5, 155.5, 8.5, on ? "#f05090" : "#a05878"); }
    LV.wrap(d[2], 167, 170, 146, 10.5, W1, 13); T(clock(V).day ? "夜は 闇の魔法が 強い" : "いまは 夜．闇の魔法が 強い", 167, 197, 10, SO, "left", 146, null);
  }

  // ---- 5．みちしるべ ----
  function count() { var a = LV.f(0xEA) | LV.fh(0xEA) << 4, n = 0; for (var i = 0; i < 8; i++) n += a >> i & 1; return n; }
  function goal() {
    var V = DS.V, G = D.GOAL, a = LV.f(0xEA) | LV.fh(0xEA) << 4, has = function (i) { return a >> i & 1; }, v32 = LV.f(0x32), e0 = LV.fh(0xE0), c6 = LV.f(0xC6), hero = V.c0, k, o;
    if (e0 >= 9) k = "end"; else if (e0 >= 6) k = "castle"; else if (e0 >= 4 || c6 > 0) k = c6 >= 7 ? "dark" : "beast"; else if (count() === 8) k = "holy"; else if (!has(5)) k = v32 === 0 ? hero === 4 ? "start4" : "start" : v32 === 1 ? "fall" : "wisp"; else if (!has(0)) k = LV.f(0x3C) >= 6 ? "gnome" : "king"; else if (!has(1)) k = "jinn"; else if (!has(4)) k = "shade"; else if (!LV.have(94) && !LV.have(95) && !has(2) && !has(3) && !has(6)) k = "buk"; else if (!(has(2) && has(3) && has(6))) k = "four"; else k = LV.have(95) ? "dryad" : "wing";
    o = { id: k, t: G[k].t, h: G[k].h.slice(), p: G[k].p }; if (k === "four") o.p = [2, 3, 6].filter(function (i) { return !has(i); }).map(function (i) { return D.SPOT[i]; }); if (k === "beast") o.p = D.BEAST.filter(function (b) { return b[2] >= 0 && LV.f(b[1]) !== 15; }).map(function (b) { return b[2]; }); var f = hero % 3; if (k === "dark") { o.h[2] = D.DARKAT[f]; o.p = save.open[k] >= 3 ? [D.DARKP[f]] : []; } if (k === "castle") { o.h[2] = D.LAST[f]; o.p = save.open[k] >= 3 ? [D.DARKP[f]] : []; } return o;
  }
  function drawGuide(V) {
    ruin(); var G = goal(), n = Math.min(3, save.open[G.id] || 0), g = DS.g, i; win(2, 2, 316, 32, { c: "#a07018", c2: "#503000", key: "g" }); T("目当て", 9, 6, 9.33, "#fff0c0", "left", 40, null); T(G.t, 12, 16, 14, W1, "left", 296);
    for (i = 0; i < 3; i++) { var Y = 36 + i * 40, op = i < n; win(2, Y, 316, 38, op ? { key: "op" } : { c: "#34402c", c2: "#1a2214", key: "cl", rim: "#a0a898" }); if (op) LV.wrap(G.h[i], 32, Y + 6, 280, 12, W1, 14.5); else if (i === n) { T(["ヒントを 見る", "もう少し くわしく", "くわしい 行き方"][i], 166, Y + 12, 14, YE, "center"); DS.hit("hint", 2, Y, 316, 38); } else T("？", 166, Y + 12, 14, "#808878", "center"); g.beginPath(); g.arc(17, Y + 19, 10, 0, 6.3); g.fillStyle = op ? "#f0c030" : "#606858"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); T("" + (i + 1), 17, Y + 12, 14, W1, "center"); }
    // 精霊と 神獣
    var a = LV.f(0xEA) | LV.fh(0xEA) << 4, late = LV.fh(0xE0) >= 4 || LV.f(0xC6) > 0; win(2, 157, 316, 55, { key: "sp" }); T(late ? "神獣" : "8つの 精霊", 9, 162, 11, YE, "left", 70); T(late ? "たおした神獣は 明るく" : "出会った精霊は 明るく", 312, 163, 9.33, SO, "right", 130, null);
    for (i = 0; i < 8; i++) { var q = late ? D.BEAST[i] : null, k = late ? q[0] : [5, 0, 1, 4, 2, 3, 6, 7][i], on = late ? LV.f(q[1]) === 15 : a >> k & 1, X = 10 + i * 38.6; el(k, X + 4, 176, 24, on ? {} : { a: 0.28 }); if (on) T(D.ENAME[k], X + 16, 201, 8.4, SO, "center", 37, null); }
  }

  // ---- まとめ ----
  function tabs() {
    var g = DS.g, i; g.fillStyle = "#0c100a"; g.fillRect(0, 214, 320, 26); for (i = 0; i < 5; i++) { var x = i * 64, on = i === tab; g.fillStyle = on ? DK.grad(g, 0, 214, 0, 240, ["#f8f0d0", "#d8c080"]) : DK.grad(g, 0, 214, 0, 240, ["#586850", "#343e2c"]); g.fillRect(x + 1, on ? 214 : 216, 62, on ? 26 : 24); g.strokeStyle = on ? "#fff" : "#98a488"; g.lineWidth = 0.9; g.strokeRect(x + 1.5, (on ? 214 : 216) + 0.5, 61, 27); T(TABS[i], x + 32, 221.5, 11.67, on ? "#302408" : W1, "center", 56, on ? null : "#101808"); DS.hit("tab:" + i, x, 212, 64, 28); }
  }
  function title() {
    ruin(); win(30, 52, 260, 96, { key: "ti" }); T("聖剣伝説3", 160, 66, 28, W1, "center", 230); T("旅が 始まると ここに 地図と 仲間が 出ます", 160, 112, 11, SO, "center", 244); for (var i = 0; i < 8; i++) el(i, 36 + i * 32, 164, 22 + (i === (DS.tick >> 3) % 8 ? 3 : 0));
  }
  function draw(g, V) {
    if (LV.where === "title" || !LV.ready) { title(); return; } if (!LV.flags) { ruin(); tabs(); return; }
    [drawFight, drawMap, drawClass, drawItems, drawGuide][tab](V); tabs();
  }
  function tap(id) {
    if (!id || LV.where === "title") return; var m = id.split(":"), n = +m[1]; if (m[0] === "tab") { tab = n; back = -1; fork = 0; if (n === 1 || n === 4) LV.wake(); } else if (id === "near") near = !near; else if (id === "world") { world = !world; near = true; } else if (m[0] === "who") { who = n; fork = 0; if (tab === 0) tab = 2; } else if (id === "fork") fork = fork ? 0 : 1; else if (id === "peek") { var h = LV.hero[who]; if (h) { save.peek[h.ch * 8 + 2 + (h.dk & 1)] = 1; keep(); } } else if (m[0] === "ring") pick = n; else if (id === "day") tab = 3; else if (id === "hint") { var G = goal(); save.open[G.id] = Math.min(3, (save.open[G.id] || 0) + 1); keep(); }
  }
  DS.dbg = function () { return { where: LV.where, loc: LV.loc, tab: tab, foes: LV.foes.map(function (e) { return [e.kind, e.hp, e.weak, e.x, e.y]; }), hero: LV.hero.map(function (h) { return h && [h.ch, h.lv, h.hp, h.mhp, h.tier, h.dk, h.g, h.gm, h.sp.length]; }), goal: LV.flags ? goal().id : "", map: LV.map && [LV.map.w, LV.map.h], ex: LV.exits.length, err: DS.err, miss: Object.keys(DS.missing) }; };
  DS.start({ init: function () { LV.init(); }, update: update, draw: draw, tap: tap });
})();
