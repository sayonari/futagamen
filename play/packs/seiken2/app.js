/* 聖剣伝説2：たたかい（3人の体力とゲージ，近くの敵の弱点）・ちず（いまの場所と世界）・そだてる（武器と魔法の熟練度，オーブ）・もちもの・みちしるべ．中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var D = window.S2, TABS = ["たたかい", "ちず", "そだてる", "もちもの", "みちしるべ"], tab = +(DS.q.get("tab") || 0), near = DS.q.get("far") !== "1", world = DS.q.get("world") === "1", signs = true, view = null, wview = null, magic = DS.q.get("magic") === "1", open = -1, pick = -1, way = 0, back = -1, page = 0, shown = {}, place = -1, wsel = -1, wasBoss = false;
  var save = Object.assign({ open: {}, tab: 0 }, DS.load("seiken2_ds", {})), pics = DS.load("seiken2_pic", {});
  function keep() { DS.save("seiken2_ds", save); }
  LV.keep = function (k, c) { try { pics[k] = c.toDataURL(); DS.save("seiken2_pic", pics); } catch (e) {} };
  Object.keys(pics).forEach(function (k) { var im = new Image(); im.onload = function () { if (!LV.pics[k]) LV.pics[k] = im; }; im.src = pics[k]; });
  var HERO = ["#f0a050", "#f8a0c0", "#90d870"], HN = ["ランディ", "プリム", "ポポイ"];

  // ---- 部品 ----
  function win(x, y, w, h, o) {      // ゲームの窓：紺のしま模様に，白い二重のふち
    o = o || {}; DK.card(x, y, w, h, { c: o.c || "#2c3c90", c2: o.c2 || "#141c50", r: 5, line: "#080c20", key: "win" + (o.key || "") + (o.c || ""), more: function (g) { g.save(); DK.rr(g, 2, 2, w - 4, h - 4, 4); g.clip(); g.strokeStyle = "rgba(0,0,0,.16)"; g.lineWidth = 0.7; for (var i = 0; i < h; i += 2) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } g.restore(); DK.rr(g, 1.5, 1.5, w - 3, h - 3, 4.2); g.strokeStyle = o.rim || "#f4f6ff"; g.lineWidth = 1.5; g.stroke(); DK.rr(g, 3.1, 3.1, w - 6.2, h - 6.2, 3); g.strokeStyle = o.rim2 || "rgba(150,160,210,.75)"; g.lineWidth = 0.6; g.stroke(); } });
  }
  function forest() {      // 地：深い森
    DK.put("forest", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0e3420", "#16482a", "#0c2c1c"]); g.fillRect(0, 0, w, h); var R = DK.rnd(23), i, k, c = ["#1c5a30", "#26703a", "#185028", "#2f8244", "#123c22"];
      for (i = 0; i < 620; i++) { var x = R() * w, y = R() * h, r = 3 + R() * 4, a = R() * 6.28; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c[i % 5]; for (k = 0; k < 3; k++) { g.rotate(0.9); g.beginPath(); g.ellipse(r * 0.7, 0, r * 0.8, r * 0.34, 0, 0, 6.3); g.fill(); } g.restore(); }
      for (i = 0; i < 26; i++) { g.globalAlpha = 0.25; g.fillStyle = "#e8ffb0"; g.beginPath(); g.arc(R() * w, R() * h, R() * 1.4 + 0.5, 0, 6.3); g.fill(); } g.globalAlpha = 1;
    });
  }
  function T(s, x, y, h, c, a, max, e) { return LV.text(s, x, y, h, c, { a: a, max: max, edge: e === undefined ? "#0a1030" : e || null }); }
  function img(im, x, y, w, h, o) { if (!im || !im.width) return; o = o || {}; var g = DS.g; g.save(); if (o.a !== undefined) g.globalAlpha = o.a; g.imageSmoothingEnabled = !!o.soft; g.drawImage(im, x, y, w, h); g.restore(); }
  function fit(im, cx, by, w, h, max) { if (!im || !im.width) return; var s = Math.min(w / im.width, h / im.height, max || 2); if (s > 1) s = Math.floor(s * 3) / 3; img(im, Math.round((cx - im.width * s / 2) * 3) / 3, Math.round((by - im.height * s) * 3) / 3, im.width * s, im.height * s, { soft: s < 1 }); }
  function ico(k, n, x, y, s, a) { img(LV.icon(k, n), x, y, s, s, { a: a, soft: s * 3 % 16 !== 0 }); }
  function bar(x, y, w, h, v, m, c, c2) { var g = DS.g, r = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; DK.rr(g, x, y, w, h, h / 2.4); g.fillStyle = "#060a18"; g.fill(); if (r > 0) { g.save(); DK.rr(g, x + 1, y + 1, w - 2, h - 2, (h - 2) / 2.4); g.clip(); g.fillStyle = DK.grad(g, 0, y, 0, y + h, [c, c2 || c]); g.fillRect(x + 1, y + 1, Math.max(1.5, (w - 2) * r), h - 2); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(x + 1, y + 1, Math.max(1.5, (w - 2) * r), Math.max(0.8, (h - 2) * 0.28)); g.restore(); } DK.rr(g, x, y, w, h, h / 2.4); g.strokeStyle = "#e8ecff"; g.lineWidth = 0.7; g.stroke(); }
  function chip(id, x, y, w, s, on, o) { o = o || {}; DK.btn(id, x, y, w, o.h || 20, s, on, { c: o.c || "#3c50b0", c2: o.c2 || "#1c2870", ink: o.ink || "#fff", on: "#ffe070", on2: "#f0a830", inkOn: "#402000", z: o.z || 11 }); }
  function el(k, x, y, s, o) {      // 精霊のしるし：丸い地に，リングの精霊の絵
    o = o || {}; var g = DS.g; g.beginPath(); g.arc(x + s / 2, y + s / 2, s / 2, 0, 6.3); g.fillStyle = "#101838"; g.fill(); g.strokeStyle = D.ECOL[k]; g.lineWidth = Math.max(1, s / 12); g.stroke(); ico("magic", k, x + s * 0.1, y + s * 0.1, s * 0.8); if (o.no) { g.strokeStyle = "#f04830"; g.lineWidth = s / 8; g.beginPath(); g.moveTo(x + s * 0.15, y + s * 0.15); g.lineTo(x + s * 0.85, y + s * 0.85); g.stroke(); }
  }
  function bits(m) { var o = [], i; for (i = 0; i < 8; i++) if (m >> i & 1) o.push(D.BIT[i]); return o; }
  function nameOf(i) { var h = LV.hero[i]; return h && h.nm || HN[i]; }
  function face(i, cx, by, w, h) { if (LV.pics["h" + i]) fit(LV.pics["h" + i], cx, by, w, h, 2); else { var g = DS.g; g.fillStyle = HERO[i]; g.beginPath(); g.arc(cx, by - h * 0.6, h * 0.2, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(cx, by - h * 0.18, h * 0.22, h * 0.2, 0, 0, 6.3); g.fill(); } }
  function hpc(h) { var r = h.hp / h.mhp; return r > 0.5 ? ["#70e878", "#209840"] : r > 0.25 ? ["#f8e060", "#c08010"] : ["#ff7860", "#c01808"]; }
  function level(k, who) { var h = LV.hero[who]; return h ? h.msk[k] : 0; }
  function knows(n) { var who = D.SPELL[n][0], h = LV.hero[who], e = n / 6 | 0, q = n % 6; if (e > 7) return false; var s = ELEMOF(n); return h ? who === 2 ? h.sp[s] >> (q % 3) & 1 : h.sp[s] >> (3 + q % 3) & 1 : 0; }
  // 魔法の番号（6 つずつ．地・水・火・風・月・木・闇 3＋光 3）→ 精霊の番号（記録の並び：地 水 火 風 月 木 闇 光）
  function ELEMOF(n) { return n < 36 ? n / 6 | 0 : n < 39 ? 6 : 7; }

  // ---- 値が届いたとき ----
  function update(V, first) {
    LV.tick(V, first); if (first) { back = -1; wasBoss = false; view = null; open = pick = -1; } var a = LV.where === "map" ? D.areaOf[V.map] : undefined; if (a !== undefined) place = a; if (LV.where === "title") { place = -1; back = -1; wasBoss = false; }
    var b = LV.foes.some(function (e) { return e.boss; }); if (b && !wasBoss) { wasBoss = true; back = tab; tab = 0; open = -1; } else if (!b && wasBoss && LV.where === "map" && LV.lit) { wasBoss = false; if (tab === 0 && back >= 0) tab = back; back = -1; }
    if (tab === 1 || tab === 4) LV.wake();
  }
  function done(q) { return q.ok.some(function (c) { var v = LV.f(c[0]); return v >= c[1] && v <= (c[2] || 15); }); }
  function goal() { var G = D.GOALS, i, j, last = -1, d = G.map(done); for (i = 0; i < G.length; i++) if (d[i]) last = i; for (i = 0; i < G.length; i++) { if (d[i]) continue; var later = false; for (j = i + 1; j < G.length; j++) if (d[j] && !(G[i].g && G[j].g === G[i].g)) later = true; if (!later) return i; } return G.length - 1; }

  // ---- 1．たたかい ----
  function drawFight(V) {
    forest(); var i, hs = LV.hero;
    for (i = 0; i < 3; i++) hero(i, 2 + i * 106, 2, 104, 92);
    items(2, 97, 316);
    var F = LV.foes, boss = F.filter(function (e) { return e.boss; })[0];
    if (boss) { giant(boss, 2, 121, 316, 91); return; }
    if (F.length && LV.where === "map") { F.forEach(function (e) { foe(e, 2 + (e.i - 3) * 106, 121, 104, 91); }); [3, 4, 5].forEach(function (k) { if (!F.some(function (e) { return e.i === k; })) { win(2 + (k - 3) * 106, 121, 104, 91, { c: "#20301f", c2: "#101a12", key: "no", rim: "#7c9484", rim2: "#0000" }); } }); return; }
    calm(V, 2, 121, 316, 91);
  }
  function hero(i, x, y, w, h) {
    var q = LV.hero[i], g = DS.g; if (!q) { win(x, y, w, h, { c: "#20301f", c2: "#101a12", key: "no", rim: "#7c9484", rim2: "#0000" }); DK.fitx("？", x + w / 2, y + h / 2 - 12, 22, "#7c9484", "center", 40, true); return; }
    var low = q.hp / q.mhp <= 0.25, dead = q.hp === 0 || q.st & 0x8000, p = DK.pulse(8); win(x, y, w, h, dead ? { c: "#585c68", c2: "#2c2e38", key: "dead" } : low ? { c: "#a03030", c2: "#4c1020", key: "low" } : { key: "h" });
    g.save(); if (dead) g.globalAlpha = 0.55; face(i, x + 17, y + 46, 25, 40); g.restore(); T(q.nm || HN[i], x + 31, y + 6, 11, "#ffffff", "left", 34); T("" + q.lv, x + w - 6, y + 6, 11, "#ffe070", "right", 22); DK.fitx("L", x + w - 8 - ("" + q.lv).length * 11, y + 8.5, 8, "#c8d0f8", "right", 8);
    // 体力：大きな数字
    var c = dead ? "#c0c4d0" : low ? (p > 0.5 ? "#ffffff" : "#ffb0a0") : q.hp / q.mhp <= 0.5 ? "#ffe878" : "#ffffff"; T("" + q.hp, x + w - 7, y + 18, 21, c, "right", 66);
    bar(x + 32, y + 41, w - 38, 7, q.hp, q.mhp, hpc(q)[0], hpc(q)[1]);
    if (q.mmp) { DK.fitx("MP", x + 6, y + 51, 9, "#90c8ff", "left", 14, true); T("" + q.mp, x + 47, y + 50, 13, q.mp < 3 ? "#8890b0" : "#ffffff", "right", 26); bar(x + 50, y + 53, w - 56, 6, q.mp, q.mmp, "#70b8ff", "#2858c8"); } else { ico("weapon", q.wp, x + 6, y + 49, 13); T(wname(q.wp), x + 21, y + 51, 9, "#e8ecff", "left", w - 27); }
    // ゲージ：ふりかぶる力（%）と ため
    var y2 = y + 65, full = q.pow >= 100, ch = !q.re && (q.chg > 0 || q.step > 1); if (dead) { T("せんとうふのう", x + w / 2, y2 + 6, 11, "#ffffff", "center", w - 10); return; }
    if (ch) { g.fillStyle = "#402008"; DK.rr(g, x + 5, y2, w - 10, 22, 4); g.fill(); bar(x + 42, y2 + 3, w - 50, 16, q.chg > 0 && q.chg >= q.skill ? 1 : q.step / 44, 1, "#ffb840", "#e05810"); DK.fitx("ため", x + 8, y2 + 5, 10, "#ffd890", "left", 20, true); T("" + q.chg, x + 34, y2 + 2, 17, "#ffffff", "center", 16); }
    else { bar(x + 5, y2 + 2, w - 42, 18, q.pow, 100, full ? "#ffe878" : "#58a8f0", full ? "#d89010" : "#2050a8"); T(q.pow + "%", x + w - 6, y2 + 5, 13, full ? "#ffe878" : "#a8c8ff", "right", 33); }
    var s = ail(q.st); if (s.length) { g.fillStyle = "#96143c"; DK.rr(g, x + 4, y2 - 1, w - 8, 24, 4); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.stroke(); T(D.AIL[s[0]], x + 8, y2 + 5, 12, "#ffffff", "left", w - 34); var cu = D.CURE[s[0]]; if (cu !== undefined) { var have = cu > 90 ? 0 : LV.bag && LV.bag.item[cu]; ico("item", cu, x + w - 25, y2 + 2, 18, have ? 1 : 0.3); } }
    var b = []; if (q.up[0]) b.push(28); if (q.up[2]) b.push(4); if (q.up[3]) b.push(5); if (q.up[1]) b.push(29); if (q.shield & 0x40) b.push(34); if (q.shield & 0x10) b.push(41); if (q.elLeft) { var sb = { 1: 3, 2: 21, 4: 9, 8: 15, 32: 39, 64: 27 }[q.el & 127]; if (sb) b.push(sb); } b.slice(0, 4).forEach(function (n, k) { ico("spell", n, x + 4 + k * 12, y + 2 + (k & 1) * 0, 11); });
  }
  function ail(st) { var o = [], k; [14, 13, 9, 8, 7, 6, 5, 4, 3, 10, 11, 12, 2].forEach(function (b) { if (st >> b & 1) o.push(b); }); return o; }
  function items(x, y, w) {
    var it = LV.bag ? LV.bag.item : {}; win(x, y, w, 23, { c: "#4a3418", c2: "#281a0a", key: "it", rim: "#f0d8a0", rim2: "#0000" }); for (var k = 0; k < 6; k++) { var n = it[k] || 0, X = x + 7 + k * 51.5; ico("item", k, X, y + 3.5, 16, n ? 1 : 0.28); T(n ? "" + n : "0", X + 20, y + 4, 15, n ? n === 1 ? "#ffb878" : "#ffffff" : "#907858"); DS.hit("item:" + k, X - 3, y, 50, 23); }
  }
  function wname(n) { var k = (n - n % 9) / 9; return DS.lang === "ja" ? LV.thing(50 + n) : DS.tr(D.KIND[k] || "") + " " + (n % 9 + 1); }
  function weakRow(e, x, y, w, big) {
    var wk = bits(e.weak), hf = bits(e.half), g = DS.g, s = big ? 30 : 24; if (e.shield & 0x40) { T("魔法を はね返す", x + w / 2, y + s / 2 - 6, big ? 13 : 11, "#ffb0a0", "center", w); return; }
    if (wk.length) { DK.fitx("弱点", x, y + s / 2 - (big ? 7 : 5.5), big ? 13 : 10, "#ffe070", "left", 28, true); wk.slice(0, 2).forEach(function (k, i) { var X = x + (big ? 32 : 24) + i * (s + 3); el(k, X, y, s); DS.hit("mag:" + k, X, y, s, s); if (i === 0 && wk.length < 2) T(D.ELEM[k], X + s + 3, y + s / 2 - (big ? 9 : 7.5), big ? 18 : 15, D.ECOL[k], "left", 28); }); }
    else DK.fitx("弱点 なし", x, y + s / 2 - (big ? 7 : 5.5), big ? 13 : 10, "#c8d0e8", "left", 50, true);
    if (hf.length && !big) { hf.slice(0, 1).forEach(function (k) { el(k, x + w - 15, y + s - 15, 15, { no: true }); }); }
  }
  function foe(e, x, y, w, h) {
    var c = hpc(e), g = DS.g; win(x, y, w, h, { c: "#5c2c48", c2: "#2a1228", key: "foe" }); T(LV.mon(e.kind), x + 6, y + 6, 11, "#ffffff", "left", w - 12);
    fit(LV.pics["m" + e.kind], x + 19, y + 54, 30, 34, 1.34); T("" + e.hp, x + w - 6, y + 20, 17, "#ffffff", "right", 64); bar(x + 38, y + 39, w - 44, 8, e.hp, e.mhp, c[0], c[1]); DK.fitx("L" + e.lv, x + w - 6, y + 50, 9, "#ffd0e0", "right", 24); weakRow(e, x + 7, y + 60, w - 14);
    var s = ail(e.st); if (s.length) { DK.tag(D.AIL[s[0]], x + 37, y + 48.5, { z: 7, w: 44, bg: "#7030a0", c: "#fff" }); }
  }
  function best(k) { var o = []; (D.BEST[k] || []).forEach(function (n) { if (knows(n)) o.push(n); }); return o; }
  function giant(e, x, y, w, h) {
    var c = hpc(e); win(x, y, w, h, { c: "#70202c", c2: "#2c0814", key: "boss" }); DK.well(x + 6, y + 6, 76, h - 12, "#1a0610", 4); DS.g.save(); DK.rr(DS.g, x + 6, y + 6, 76, h - 12, 4); DS.g.clip(); if (LV.pics["m" + e.kind]) fit(LV.pics["m" + e.kind], x + 44, y + h - 9, 72, h - 18, 1.34); else ico("magic", bits(e.half)[0] === undefined ? 6 : bits(e.half)[0], x + 28, y + 28, 32, 0.5); DS.g.restore();
    T(LV.mon(e.kind), x + 88, y + 7, 15, "#ffffff", "left", 130); DK.fitx("L" + e.lv, x + w - 8, y + 9, 10, "#ffd0c0", "right", 30, true);
    bar(x + 88, y + 26, 150, 12, e.hp, e.mhp, c[0], c[1]); T("" + e.hp, x + w - 8, y + 23, 17, "#ffffff", "right", 62); weakRow(e, x + 88, y + 43, 92, true);
    var ok = []; bits(e.weak).forEach(function (k) { ok = ok.concat(best(k)); }); if (!bits(e.weak).length && !(e.shield & 0x40)) { ok = best(5).concat(best(6)).filter(function (n) { return !(bits(e.half).indexOf(ELEMOF(n)) >= 0); }); }
    ok.slice(0, 2).forEach(function (n, i) { var Y = y + 43 + i * 21, who = D.SPELL[n][0], q = LV.hero[who]; DK.well(x + 184, Y, w - 191, 19, "#0006", 3); ico("spell", n, x + 186, Y + 1.5, 16); T(LV.thing(n), x + 204, Y + 4, 11, q && q.mp >= LV.cost(n) ? "#ffffff" : "#98a0b8", "left", 76); DK.fitx("MP" + LV.cost(n), x + w - 10, Y + 5, 9, "#90c8ff", "right", 24, true); });
    if (!ok.length) DK.wrap(bits(e.weak).length ? "この弱点の 攻撃魔法は まだ おぼえていない" : "ゲージ 100% の 武器で", x + 186, y + 48, w - 196, 10.5, "#ffe0c8", 14);
    var hf = bits(e.half); if (hf.length) { DK.fitx("ききにくい", x + 88, y + 76, 9, "#ffb0a0", "left", 50, true); hf.slice(0, 2).forEach(function (k, i) { el(k, x + 138 + i * 15, y + 74, 13, { no: true }); }); }
  }
  function calm(V, x, y, w, h) {      // 敵がいないとき：次のレベルまで，いちばん よくきく回復
    win(x, y, w, h, { key: "calm" }); var i, n = 0; for (i = 0; i < 3; i++) { var q = LV.hero[i], X = x + 6 + i * 104; if (!q) continue; n++; DK.fitx("次のレベルまで", X + 2, y + 8, 9.5, "#c8d0f8", "left", 92); var need = Math.max(0, q.next - q.xp); T("" + need, X + 94, y + 19, 15, "#ffe070", "right", 92); var pv = q.lv > 1 ? LV.u16(LV.R.lexp, (q.lv - 2) * 3) | LV.R.lexp[(q.lv - 2) * 3 + 2] << 16 : 0; bar(X + 2, y + 37, 92, 6, q.xp - pv, Math.max(1, q.next - pv), "#ffe070", "#c08818"); ico("weapon", q.wp, X + 2, y + 47, 16); T(wname(q.wp), X + 21, y + 50, 10.5, "#ffffff", "left", 74); DK.fitx("わざ", X + 2, y + 68, 9.5, "#c8d0f8", "left", 22); T("" + q.skill, X + 30, y + 65, 14, "#ffffff", "center", 14); bar(X + 40, y + 69, 54, 6, q.wpt[q.wt], 100, "#90e0a0", "#288848"); }
    if (LV.where === "fly") return;
  }

  // ---- 2．ちず ----
  function areaName(i, full) { var a = D.AREA[i]; return a ? a[1] >= 0 && LV.place(a[1]) ? LV.place(a[1]) : a[0] : ""; }
  function drawMap(V) {
    forest(); var fly = LV.where === "fly"; if (world || fly) { drawWorld(V, fly); return; } var g = DS.g, M = LV.map, X = 4, Y = 27, W = 312, H = 162, a = D.areaOf[V.map], next = guide(V.map);
    win(2, 2, 316, 22, { key: "h" }); var old = V.map >= 176 && V.map <= 180 || V.map < 8; T(old ? "ものがたり" : a !== undefined ? areaName(a) : place >= 0 ? areaName(place) : "いまいる所", 11, 6.5, 13, "#ffffff", "left", 176); var box = LV.marks.filter(function (m) { return m.kind === 235; });
    if (box.length) { chestIco(205, 13, 11); T("宝箱 " + box.length, 214, 7, 12, "#ffe070", "left", 90); } else { var G = D.GOALS[goal()]; DK.fitx("目当て", 196, 8.5, 9, "#c8d0f8", "left", 28); DK.fitx(G.t, 226, 7, 11, "#ffe070", "left", 86, true); DS.hit("tab:4", 192, 2, 124, 22); }
    win(X - 2, Y - 2, W + 4, H + 4, { key: "m", c: "#101828", c2: "#101828" }); X += 2; Y += 2; W -= 4; H -= 4;
    if (!M) { T("地図を ひろげています", 160, 100, 13, "#ffffff", "center", 260); }
    else {
      var full = Math.min(W / M.w, H / M.h), s = near ? Math.max(0.6667, Math.min(full, 1)) : Math.min(full, 1), led = V.led === 0x200 ? 1 : V.led === 0x400 ? 2 : 0, me = { x: V["x" + led] - M.ox, y: V["y" + led] - M.oy }, vw = W / s, vh = H / s; function clamp(p, v, m) { return m <= v ? (m - v) / 2 : Math.max(0, Math.min(m - v, p - v / 2)); }
      var tx = clamp(me.x, vw, M.w), ty = clamp(me.y, vh, M.h); if (!view || view.id !== M.id || view.s !== s) view = { id: M.id, s: s, x: tx, y: ty }; view.x += (tx - view.x) * 0.4; view.y += (ty - view.y) * 0.4; var ox = Math.round(view.x * s * 3) / 3, oy = Math.round(view.y * s * 3) / 3, q = DK.pulse(18);
      g.save(); DK.rr(g, X, Y, W, H, 3); g.clip(); g.fillStyle = "#000"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = true; g.drawImage(M.c, X - ox, Y - oy, M.w * s, M.h * s);
      var P = function (x, y) { return [X + (x - M.ox) * s - ox, Y + (y - M.oy) * s - oy]; }, used = [], mp = P(V["x" + led], V["y" + led]); used.push([mp[0] - 10, mp[1] - 24, 20]);
      if (signs) { LV.exits.forEach(function (e) { var p = P(e.x * 16, e.y * 16); if (!inn(p, X, Y, W, H, 6)) return; var hot = next !== null && e.to === next, b = D.areaOf[e.to], t = D.INSIDE[e.to] || (b !== undefined && b !== a && D.AREA[b][4] <= goal() ? areaName(b) : ""); door(p, hot, q); if (t || hot) label(t || "こっち", p, hot, used, X, Y, W, H); });
        LV.marks.forEach(function (m) { var p = P(m.x * 16, m.y * 16), r = D.ROLE[m.ev]; if (!inn(p, X, Y, W, H, 8)) return; if (m.kind === 85) { var o = D.ORB[m.ev]; if (o !== undefined) el(o, p[0] - 9, p[1] - 9, 18); return; } if (r) label(D.ROLENAME[r], p, false, used, X, Y, W, H, r); }); }
      box.forEach(function (m) { var p = P(m.x * 16, m.y * 16); g.strokeStyle = "rgba(255,232,96," + (0.5 + q * 0.5) + ")"; g.lineWidth = 1.8; g.beginPath(); g.arc(p[0], p[1], 10 + q * 3, 0, 6.3); g.stroke(); chestIco(p[0], p[1], 13); });
      LV.foes.forEach(function (e) { var p = P(e.x, e.y); if (!inn(p, X, Y, W, H, 4)) return; g.fillStyle = "#ff4028"; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.moveTo(p[0], p[1] - 5); g.lineTo(p[0] + 4, p[1]); g.lineTo(p[0], p[1] + 5); g.lineTo(p[0] - 4, p[1]); g.closePath(); g.fill(); g.stroke(); });
      LV.hero.forEach(function (h, i) { if (!h || i === led) return; var p = P(V["x" + i], V["y" + i]); g.fillStyle = HERO[i]; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(p[0], p[1] - 2, 3, 0, 6.3); g.fill(); g.stroke(); }); if (!old) pin(mp, q, led, Y);
      if (next !== null && !LV.exits.some(function (e) { return e.to === next && inn(P(e.x * 16, e.y * 16), X, Y, W, H, 0); })) { var t = LV.exits.filter(function (e) { return e.to === next; })[0]; if (t) arrow(P(V["x" + led], V["y" + led]), P(t.x * 16, t.y * 16), X, Y, W, H); } g.restore();
    }
    chip("near", 4, 193, 76, near ? "ぜんたい" : "ちかく"); chip("world", 84, 193, 76, "世界の地図", false, { c: "#2c7c88", c2: "#123c48" }); chip("signs", 164, 193, 76, signs ? "しるしを 消す" : "しるしを 出す"); if (LV.map && LV.exits.length) DK.fitx(next !== null ? "黄色の出口へ" : "○ は 出入り口", 280, 198, 9.5, "#e8f4d8", "center", 74);
  }
  function inn(p, X, Y, W, H, m) { return p[0] > X - m && p[0] < X + W + m && p[1] > Y - m && p[1] < Y + H + m; }
  function chestIco(x, y, s) { var g = DS.g, k = s / 10; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "#301804"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = "#e84838"; g.fillRect(-6, -5, 12, 4); g.fillStyle = "#a82018"; g.fillRect(-6, 0, 12, 5); g.fillStyle = "#ffc0a0"; g.fillRect(-6, -5, 12, 1.2); g.fillStyle = "#ffe060"; g.fillRect(-1.6, -2, 3.2, 4); g.restore(); }
  function door(p, hot, q) { var g = DS.g; g.fillStyle = hot ? "#ffe040" : "#ffffff"; g.strokeStyle = hot ? "#a02010" : "#2838a0"; g.lineWidth = 1.4; g.beginPath(); g.arc(p[0], p[1], hot ? 5 + q * 2 : 3.2, 0, 6.3); g.fill(); g.stroke(); }
  function label(s, p, hot, used, X, Y, W, H, r) {
    var g = DS.g, w = Math.min(96, LV.textW(s, 9) + 8), x = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), y = p[1] - 18 < Y ? p[1] + 7 : p[1] - 18, i, n; for (n = 0; n < 2; n++) { var hit = false; for (i = 0; i < used.length; i++) { var u = used[i]; if (x < u[0] + u[2] && u[0] < x + w && y < u[1] + 13 && u[1] < y + 13) hit = true; } if (!hit) break; y = p[1] + 7; if (n) return; } if (y > Y + H - 13) return;
    used.push([x, y, w]); g.fillStyle = hot ? "rgba(200,60,10,.95)" : r ? "rgba(20,96,64,.92)" : "rgba(24,32,104,.9)"; DK.rr(g, x, y, w, 12.5, 3); g.fill(); g.strokeStyle = hot ? "#ffe060" : "#e8ecff"; g.lineWidth = 0.7; g.stroke(); T(s, x + w / 2, y + 2, 9, "#ffffff", "center", w - 6, null);
  }
  function pin(p, q, i, top) { var g = DS.g, x = p[0], y = p[1]; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 7 + q * 2, 3.6 + q, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#e82818"; g.lineWidth = 1.6; g.stroke(); var im = LV.pics["h" + i]; if (im && im.width) { var k = 22 / im.height; img(im, x - im.width * k / 2, y - 22, im.width * k, 22, { soft: true }); } var t = y - 24 - q * 2; if (t < top + 8) return; g.fillStyle = "#ffe040"; g.strokeStyle = "#a02010"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, t); g.lineTo(x - 5, t - 7); g.lineTo(x + 5, t - 7); g.closePath(); g.fill(); g.stroke(); }
  function arrow(a, b, X, Y, W, H) { var g = DS.g, an = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(an), s = Math.sin(an), k = 1e9; if (c > 0) k = Math.min(k, (X + W - 14 - a[0]) / c); if (c < 0) k = Math.min(k, (X + 14 - a[0]) / c); if (s > 0) k = Math.min(k, (Y + H - 14 - a[1]) / s); if (s < 0) k = Math.min(k, (Y + 14 - a[1]) / s); k = Math.max(0, k); g.save(); g.translate(a[0] + c * k, a[1] + s * k); g.rotate(an); g.fillStyle = "#ffe040"; g.strokeStyle = "#a02010"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  // 3段目の手がかりを開いたとき：ROM の出入り口の表をたどり，目当ての場所へ近づく出口を1つ選ぶ
  var routes = {}; function guide(id) {
    var n = goal(); if (!(save.open[n] > 2) || !LV.ready || LV.where !== "map") return null; var to = D.GOALS[n].to; if (!to) return null; if (n === 16 && id >= 49 && id <= 55) return null; var shut = LV.f(0x14) < 7 ? 288 : -1, k = id + ">" + n + shut; if (k in routes) return routes[k]; if (to.indexOf(id) >= 0) return (routes[k] = null);
    var from = {}, q = [id], i, hit = -1; from[id] = -1; while (q.length && hit < 0) { var m = q.shift(); LV.events(m).forEach(function (e) { var t = LV.to(e); if (t === null || t === shut || t in from || hit >= 0) return; from[t] = m; if (to.indexOf(t) >= 0) hit = t; else q.push(t); }); } if (hit < 0) return (routes[k] = null); i = hit; while (from[i] !== id) i = from[i]; return (routes[k] = i);
  }
  function drawWorld(V, fly) {
    var g = DS.g, n = goal(), G = D.GOALS[n], X = 4, Y = 27, W = 312, H = 162, full = H / 512, s = near ? 1.6667 : full, pl = fly ? null : place >= 0 ? D.AREA[place] : null, me = fly ? { x: V.wx / 8, y: V.wy / 8 } : pl && pl[2] >= 0 ? { x: pl[2], y: pl[3] } : null, q = DK.pulse(18), tg = save.open[n] > 2 ? D.AREA[G.at] : null; if (tg && tg[2] < 0) tg = null;
    win(2, 2, 316, 22, { key: "h" }); T(wsel >= 0 ? areaName(wsel) : fly ? "フラミーで 空の上" : "世界の地図", 11, 6.5, 13, "#ffffff", "left", 176); DK.fitx("目当て", 196, 8.5, 9, "#c8d0f8", "left", 28); DK.fitx(G.t, 226, 7, 11, "#ffe070", "left", 86, true); DS.hit("tab:4", 192, 2, 124, 22);
    win(X - 2, Y - 2, W + 4, H + 4, { key: "m", c: "#101828", c2: "#101828" }); X += 2; Y += 2; W -= 4; H -= 4; if (!LV.world) { T("地図を ひろげています", 160, 100, 13, "#ffffff", "center", 260); LV.wake(); }
    else {
      var vw = W / s, vh = H / s, cx = me ? me.x : 270, cy = me ? me.y : 380, vx = near ? Math.max(0, Math.min(512 - vw, cx - vw / 2)) : (512 - vw) / 2, vy = near ? Math.max(0, Math.min(512 - vh, cy - vh / 2)) : 0; if (!wview || wview.s !== s) wview = { s: s, x: vx, y: vy }; wview.x += (vx - wview.x) * 0.4; wview.y += (vy - wview.y) * 0.4; var ox = wview.x * s, oy = wview.y * s;
      g.save(); DK.rr(g, X, Y, W, H, 3); g.clip(); g.fillStyle = "#2860d0"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = s < 1; g.drawImage(LV.world, X - ox, Y - oy, 512 * s, 512 * s); var P = function (x, y) { return [X + x * s - ox, Y + y * s - oy]; }, used = [], list = D.AREA.map(function (a, i) { return i; }).filter(function (i) { var a = D.AREA[i]; return a[2] >= 0 && a[4] <= n; });
      if (me) { var mp = P(me.x, me.y); used.push([mp[0] - 9, mp[1] - 20, 18]); }
      if (signs) list.sort(function (a, b) { return (b === G.at ? 1 : 0) - (a === G.at ? 1 : 0) || (D.AREA[b][1] >= 0) - (D.AREA[a][1] >= 0); }).forEach(function (i) { var a = D.AREA[i], p = P(a[2], a[3]); if (!inn(p, X, Y, W, H, 2)) return; g.fillStyle = i === wsel ? "#ffe040" : a[1] >= 0 ? "#ffffff" : "#c8e8ff"; g.strokeStyle = "#601010"; g.lineWidth = 1; g.beginPath(); g.arc(p[0], p[1], near ? 3 : 1.8, 0, 6.3); g.fill(); g.stroke(); if (near) DS.hit("area:" + i, p[0] - 10, p[1] - 10, 20, 20); });
      if (signs && near) list.forEach(function (i) { var a = D.AREA[i], p = P(a[2], a[3]); if (a[1] >= 0 && inn(p, X, Y, W, H, 0)) small(areaName(i), p, used, X, Y, W, H); });
      if (tg) { var p = P(tg[2], tg[3]); if (inn(p, X, Y, W, H, -6)) { g.strokeStyle = "#fff"; g.lineWidth = 3.6; g.beginPath(); g.arc(p[0], p[1], 9 + q * 4, 0, 6.3); g.stroke(); g.strokeStyle = "#f03020"; g.lineWidth = 2; g.stroke(); } else if (me) arrow(P(me.x, me.y), p, X, Y, W, H); }
      if (me) { var m = P(me.x, me.y); if (fly) { var an = V.head / 1024 * 6.2832 - 1.5708; g.save(); g.translate(m[0], m[1]); g.rotate(an); g.fillStyle = "#ffffff"; g.strokeStyle = "#c02818"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); } else pin(m, q, 0, Y); } g.restore();
    }
    chip("near", 4, 193, 76, near ? "ぜんたい" : "ちかく"); if (!fly) chip("world", 84, 193, 76, "ここの 地図", false, { c: "#2c7c88", c2: "#123c48" }); chip("signs", 164, 193, 76, signs ? "しるしを 消す" : "しるしを 出す"); DK.fitx(tg ? "赤い輪が 目当て" : "点は 行ける場所", 280, 198, 9.5, "#e8f4d8", "center", 74);
  }
  function small(s, p, used, X, Y, W, H) { var w = Math.min(84, LV.textW(s, 9)), g = DS.g, at = [[p[0] - w / 2, p[1] + 5], [p[0] - w / 2, p[1] - 14], [p[0] + 6, p[1] - 4], [p[0] - w - 6, p[1] - 4]], i, j; for (i = 0; i < 4; i++) { var x = at[i][0], y = at[i][1], bad = x < X + 1 || x + w > X + W - 1 || y < Y + 1 || y > Y + H - 11; for (j = 0; j < used.length && !bad; j++) { var u = used[j]; if (x < u[0] + u[2] + 5 && u[0] < x + w + 5 && y < u[1] + (u[3] || 20) && u[1] < y + 10) bad = true; } if (bad) continue; used.push([x, y, w, 10]); T(s, x, y, 9, "#ffffff", "left", w, "#102040"); return; } }

  // ---- 3．そだてる ----
  function drawGrow(V) {
    forest(); var g = DS.g, i, k; chip("sub:0", 3, 3, 62, "武器", !magic, { h: 22, z: 13 }); chip("sub:1", 68, 3, 62, "魔法", magic, { h: 22, z: 13 });
    if (magic) { drawMagic(V); return; } for (i = 0; i < 3; i++) { if (LV.hero[i]) { face(i, 178 + i * 52, 27, 22, 25); T(nameOf(i), 190 + i * 52, 9, 8.5, HERO[i], "left", 34); } }
    for (k = 0; k < 8; k++) {
      var w = LV.bag && LV.bag.weapon[k], y = 29 + k * 23, lv = w ? w.lv : 0, orb = LV.f(0xB8 + k), can = w ? Math.max(0, orb - lv) : 0, top = Math.min(8, lv + (k === 1 ? 0 : 0)); win(3, y, 314, 22, can ? { c: "#8c5c10", c2: "#48280a", key: "can" } : { key: "r" }); if (!w) { T("？", 14, y + 5, 12, "#8890b8"); DK.fitx(D.KIND[k], 32, y + 5.5, 11, "#8890b8", "left", 90); continue; }
      ico("weapon", k * 9 + lv, 7, y + 3, 16); T(wname(k * 9 + lv), 26, y + 4, 9.5, "#ffffff", "left", 82); for (i = 0; i < 9; i++) { g.fillStyle = i <= lv ? "#ffe070" : i <= orb ? "#ff8040" : "rgba(255,255,255,.18)"; g.fillRect(26 + i * 6, y + 15.5, 4.6, 3); } if (can) { DK.tag("きたえる", 110, y + 3, { z: 8.5, w: 42, bg: "#d84818" }); }
      for (i = 0; i < 3; i++) { var h = LV.hero[i]; if (!h) continue; cell(158 + i * 52, y + 2, h.wsk[k], h.wpt[k], h.wsk[k] >= Math.min(8, lv + 1), w.who === i, HERO[i]); } DS.hit("weapon:" + k, 3, y, 314, 22);
    }
    if (open >= 0) popWeapon(open);
  }
  function cell(x, y, lv, pt, max, hold, c) { var g = DS.g; DK.rr(g, x, y, 49, 18, 3); g.fillStyle = hold ? "rgba(255,255,255,.24)" : "rgba(0,0,0,.28)"; g.fill(); if (hold) { g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); } T("" + lv, x + 10, y + 2, 14, max ? "#ffe070" : "#ffffff", "center", 16); if (max) DK.fitx("上限", x + 33, y + 4.5, 10, "#ffe8a0", "center", 28, true); else { bar(x + 19, y + 9, 27, 6, pt, 100, "#90e0a0", "#288848"); DK.fitx(pt + "%", x + 46, y + 0.8, 7.5, "#c8f0d0", "right", 26); } }
  function popWeapon(k) {
    var w = LV.bag && LV.bag.weapon[k]; if (!w) { open = -1; return; } var n = k * 9 + w.lv, orb = LV.f(0xB8 + k), can = orb - w.lv; DS.g.fillStyle = "rgba(0,10,20,.6)"; DS.g.fillRect(0, 0, 320, 214); win(20, 34, 280, 156, { key: "pop" }); ico("weapon", n, 30, 42, 32); T(wname(n), 68, 44, 15, "#ffffff", "left", 220); DK.fitx(D.KIND[k] + "　" + (w.lv + 1) + "段め", 68, 62, 11, "#c8d0f8", "left", 120);
    T(can > 0 ? "オーブが " + can + "こ ある．ワッツで きたえよう" : "きたえられる オーブは もう 使った", 30, 84, 11.5, can > 0 ? "#ffe070" : "#e8ecff", "left", 260); var left = chests().filter(function (c) { return c[5] === k; }); DK.fitx("まだ 取っていない オーブの 宝箱", 30, 106, 10.5, "#a8f0c0", "left", 250, true);
    if (!left.length) DK.fitx("いま 行ける所には ない．主を たおすと もらえる", 36, 124, 11, "#e8ecff", "left", 250); left.slice(0, 3).forEach(function (c, i) { chestIco(42, 131 + i * 17, 10); T(areaName(D.areaOf[c[0]]), 54, 125 + i * 17, 12, "#ffffff", "left", 230); }); DK.fitx("さわると とじる", 160, 176, 8.5, "#9098c0", "center", 120); DS.hit("close", 0, 0, 320, 214);
  }
  function chests() { var n = goal(); return D.CHEST.filter(function (c) { return n >= c[4] && LV.inspan(c[1], c[2], c[3]); }); }
  function drawMagic(V) {
    var g = DS.g, cap = Math.min(8, LV.f(0xFC)), i, k; DK.fitx("マナのちから", 138, 3, 9, "#e8f4d8", "left", 62, true); T("" + cap, 168, 13.5, 13, "#ffe070", "center", 20); [1, 2].forEach(function (i) { if (LV.hero[i]) { face(i, 212 + (i - 1) * 58, 27, 22, 25); T(nameOf(i), 224 + (i - 1) * 58, 9, 9, HERO[i], "left", 36); } });
    for (k = 0; k < 8; k++) {
      var y = 29 + k * 23, a = LV.hero[1] && LV.hero[1].sp[k], b = LV.hero[2] && LV.hero[2].sp[k], got = a || b; win(3, y, 314, 22, got ? { key: "r" } : { c: "#20301f", c2: "#101a12", key: "no", rim: "#7c9484", rim2: "#0000" }); if (!got) { T("？", 14, y + 5, 12, "#8890b8"); DK.fitx("まだ 会っていない 精霊", 32, y + 5.5, 10.5, "#90a898", "left", 130); continue; }
      el(k, 6, y + 2, 18); T(LV.thing(42 + [0, 1, 2, 3, 4, 5, 6, 7][k]), 29, y + 6, 11, "#ffffff", "left", 96); T(D.ELEM[k], 136, y + 4, 14, D.ECOL[k], "left");
      [1, 2].forEach(function (i) { var h = LV.hero[i], X = 192 + (i - 1) * 61; if (!h || !h.sp[k]) { DK.fitx("―", X + 28, y + 5, 11, "#7880a8", "center", 20); return; } cell(X, y + 2, h.msk[k], h.mpt[k], h.msk[k] >= cap, false, HERO[i]); }); DS.hit("spirit:" + k, 3, y, 314, 22);
    }
    if (open >= 0) popSpirit(open);
  }
  function popSpirit(k) {
    DS.g.fillStyle = "rgba(0,10,20,.6)"; DS.g.fillRect(0, 0, 320, 214); win(8, 22, 304, 184, { key: "pop" }); el(k, 15, 28, 24); T(LV.thing(42 + k), 46, 33, 14, "#ffffff", "left", 130); DK.fitx(D.PAIR[k] === null ? "弱点に なる敵は いない" : "よくきく あいて：" + D.ELEM[D.PAIR[k]] + "の 敵", 300, 36, 9.5, "#ffe070", "right", 118);
    var list = k < 6 ? [k * 6, k * 6 + 1, k * 6 + 2, k * 6 + 3, k * 6 + 4, k * 6 + 5] : k === 6 ? [36, 37, 38] : [39, 40, 41]; list = list.filter(knows); list.forEach(function (n, i) { var y = 56 + i * 23, s = D.SPELL[n], h = LV.hero[s[0]], ok = h && h.mp >= LV.cost(n); ico("spell", n, 16, y, 18); DS.g.fillStyle = HERO[s[0]]; DS.g.fillRect(12, y, 2.4, 18); T(LV.thing(n), 38, y + 1, 11, ok ? "#ffffff" : "#98a0b8", "left", 112); DK.fitx("MP " + LV.cost(n), 38, y + 12, 8.5, "#90c8ff", "left", 40); DK.fitx(s[2], 154, y + 4, 11, "#e8ecff", "left", 150); });
    if (!list.length) DK.fitx("まだ 使える魔法が ない", 160, 110, 12, "#fff", "center", 240); DK.fitx("さわると とじる", 160, 195, 8.5, "#9098c0", "center", 120); DS.hit("close", 0, 0, 320, 214);
  }
  D.PAIR = [3, 2, 1, 0, null, null, 7, 6];

  // ---- 4．もちもの ----
  function drawBag(V) {
    forest(); var g = DS.g, B = LV.bag || { item: {}, gear: [], weapon: [] }, k; win(3, 3, 200, 104, { c: "#4a3418", c2: "#281a0a", key: "it", rim: "#f0d8a0", rim2: "rgba(240,216,160,.4)" });
    for (k = 0; k < 11; k++) { var x = 8 + k % 4 * 48, y = 8 + (k / 4 | 0) * 32, n = B.item[k] || 0, on = pick === k, max = D.ITEM[k][1]; DK.rr(g, x, y, 46, 30, 3); g.fillStyle = on ? "rgba(255,224,112,.35)" : "rgba(0,0,0,.25)"; g.fill(); if (on) { g.strokeStyle = "#ffe070"; g.lineWidth = 1.2; g.stroke(); } ico("item", k, x + 3, y + 4, 21.333, n ? 1 : 0.22); if (max > 1) { T("" + n, x + 35, y + 3, 15, n === max ? "#a8f0b0" : n ? "#ffffff" : "#907858", "center", 16); for (var j = 0; j < max; j++) { g.fillStyle = j < n ? "#ffe070" : "rgba(255,255,255,.2)"; g.fillRect(x + 28 + j * 4, y + 22, 3, 3); } } else if (n) DK.fitx("ある", x + 35, y + 9, 9, "#fff0c8", "center", 18, true); DS.hit("item:" + k, x, y, 46, 30); }
    win(206, 3, 111, 104, { key: "say" }); if (pick >= 0) { ico("item", pick, 213, 10, 21.333); T(LV.thing(186 + pick), 237, 15, 10.5, "#ffffff", "left", 75); DK.wrap(D.ITEM[pick][0], 213, 38, 97, 11, "#e8ecff", 15); } else { DK.fitx("お金", 214, 11, 11, "#c8d0f8", "left", 40, true); T("" + (LV.money || 0), 309, 26, 16, "#ffe070", "right", 92); DK.fitx("ルク", 309, 45, 10, "#ffe8a0", "right", 30); var full = [0, 1, 2, 3, 4, 5].filter(function (k) { return !(B.item[k] > 0); }); DK.wrap(full.length ? "きれた物が " + full.length + "つ\nさわると 使いみち" : "品物を さわると\n使いみちが 出ます", 214, 62, 96, 10, "#e8ecff", 14); }
    // 防具：持っている中で，いまより強い物
    for (k = 0; k < 3; k++) { var h = LV.hero[k], x = 3 + k * 105.5; win(x, 110, 103, 102, { key: "g" }); if (!h) { DK.fitx("？", x + 51, 150, 16, "#7c88b8", "center", 30, true); continue; } face(k, x + 15, 134, 20, 22); T(h.nm || HN[k], x + 28, 117, 11, HERO[k], "left", 68); var base = [0, 21, 42]; for (var s = 0; s < 3; s++) { var y = 137 + s * 24, now = h.gear[s], up = better(h, k, s, now, B.gear); ico("armor", now, x + 5, y, 18, now === base[s] ? 0.25 : 1); if (up) { var q = DK.pulse(14); DK.rr(g, x + 25, y - 1, 74, 21, 3); g.fillStyle = "rgba(216,96,24," + (0.7 + q * 0.3) + ")"; g.fill(); ico("armor", up, x + 27, y + 1, 16); DK.fitx("もっと強い！", x + 45, y + 1, 7.5, "#fff0a0", "left", 52, true); T(LV.thing(122 + up), x + 45, y + 10, 8.5, "#ffffff", "left", 52); } else { T(now === base[s] ? "なし" : LV.thing(122 + now), x + 27, y + 2, 9.5, now === base[s] ? "#98a0c8" : "#ffffff", "left", 72); DK.fitx("守り " + LV.arm(now).def, x + 27, y + 12, 7.5, "#a8f0c0", "left", 50); } } }
  }
  function better(h, who, slot, now, gear) { var b = null, d = LV.arm(now).def + LV.arm(now).mdef; gear.forEach(function (e) { if (e.who >= 0 || (e.n / 21 | 0) !== slot) return; var a = LV.arm(e.n); if (!(a.who & [4, 2, 1][who])) return; if (a.def + a.mdef > d) { d = a.def + a.mdef; b = e.n; } }); return b; }

  // ---- 5．みちしるべ ----
  function drawWay(V) {
    forest(); var g = DS.g, n = goal(), G = D.GOALS[n], op = save.open[n] || 0, i; win(3, 3, 314, 131, { key: "w" }); T("つぎの 目当て", 12, 9, 10, "#c8d0f8", "left", 100); T(G.t, 12, 22, 17, "#ffe070", "left", 214); if (D.AREA[G.at][4] <= n || op > 1) { DK.fitx("場所", 308, 9, 9, "#c8d0f8", "right", 40); T(op > 1 || n > 24 ? areaName(G.at) : "？？？", 308, 23, 12, "#a8f0c0", "right", 88); }
    for (i = 0; i < 3; i++) { var y = 44 + i * 29; if (i < op) { DK.well(9, y, 302, 27, "#0006", 4); DK.fitx("" + (i + 1), 18, y + 7, 12, "#ffe070", "center", 12, true); DK.wrap(G.h[i], 28, y + (DS.lang === "ja" && DS.sysW(G.h[i], 11) <= 278 ? 7.5 : 2), 280, 11, "#ffffff", 12); } else if (i === op) chip("hint", 9, y, 302, ["さわって 手がかりを 見る", "もっと くわしく", "こたえに 近い 手がかり（地図に しるしも 出る）"][i], false, { h: 26, z: 12, c: ["#2c7c88", "#8c5c10", "#a03c20"][i], c2: ["#123c48", "#48280a", "#501408"][i] }); else { DK.well(9, y, 302, 26, "#0004", 4); DK.fitx("・・・", 160, y + 7, 11, "#7880a8", "center", 60); } }
    // 8つの種子
    win(3, 137, 156, 75, { c: "#2c6840", c2: "#103020", key: "seed" }); DK.fitx("マナの種子", 12, 143, 10.5, "#e8ffe0", "left", 80, true); var on = 0; for (i = 0; i < 8; i++) { var e = [1, 0, 3, 2, 7, 6, 4, 5][i], v = LV.f(0x90 + i), lit = v === 1, seal = v === 2; if (lit || seal) on++; var x = 11 + i % 4 * 36, y2 = 157 + (i >> 2) * 27; if (lit || seal) el(e, x, y2, 24); else { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(x + 12, y2 + 12, 11, 0, 6.3); g.fill(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = 1; g.stroke(); T(D.ELEM[e], x + 12, y2 + 6, 12, "#7c9484", "center", 19); } if (seal) { g.fillStyle = "rgba(16,24,40,.55)"; g.beginPath(); g.arc(x + 12, y2 + 12, 12, 0, 6.3); g.fill(); } } T(on + "/8", 150, 142, 11, "#ffe070", "right");
    // 取り残し
    var c = chests(), by = {}, ks = []; c.forEach(function (q) { var a = D.areaOf[q[0]]; if (!by[a]) { by[a] = [0, 0]; ks.push(a); } by[a][0]++; if (q[5] !== undefined) by[a][1]++; }); win(162, 137, 155, 75, { c: "#6c2c38", c2: "#301018", key: "left" }); DK.fitx("まだ 取っていない 宝箱", 170, 143, 10.5, "#ffe8d8", "left", 138, true); if (!c.length) DK.fitx("いま 行ける所は ぜんぶ 取った", 239, 172, 10, "#ffe8d8", "center", 140);
    var pg = Math.max(1, Math.ceil(ks.length / 3)), at = page % pg; ks.slice(at * 3, at * 3 + 3).forEach(function (a, i) { var y = 156 + i * 15.5; chestIco(176, y + 7, 9); T(areaName(a), 186, y + 2, 11, "#ffffff", "left", by[a][1] ? 76 : 104); DK.fitx("×" + by[a][0], 309, y + 2, 10.5, "#ffe070", "right", 18, true); if (by[a][1]) DK.fitx("オーブ", 290, y + 3, 8, "#a8f0ff", "right", 26, true); }); if (pg > 1) { DK.fitx((at + 1) + "/" + pg + "　さわると 次へ", 311, 202.5, 7, "#ffc8b8", "right", 90); DS.hit("page", 162, 137, 155, 75); }
  }

  // ---- まだ始まっていないとき ----
  function drawTitle() {
    forest(); var g = DS.g, q = DK.pulse(40); g.save(); g.translate(160, 96); for (var i = 0; i < 8; i++) { g.rotate(0.7854); g.fillStyle = "rgba(200,255,190," + (0.06 + q * 0.05) + ")"; g.beginPath(); g.moveTo(-6, 0); g.lineTo(-22, -110); g.lineTo(22, -110); g.lineTo(6, 0); g.fill(); } g.restore();
    DK.put("tree", 90, 20, 140, 120, function (g, w) { g.fillStyle = "#4a3018"; g.beginPath(); g.moveTo(58, 118); g.quadraticCurveTo(64, 80, 58, 58); g.lineTo(82, 58); g.quadraticCurveTo(76, 80, 84, 118); g.fill(); var R = DK.rnd(5); for (var i = 0; i < 90; i++) { var a = R() * 6.28, r = Math.sqrt(R()) * 46; g.fillStyle = ["#58b050", "#78d060", "#389040", "#a0e878"][i % 4]; g.beginPath(); g.arc(70 + Math.cos(a) * r * 1.25, 44 + Math.sin(a) * r * 0.8, 6 + R() * 6, 0, 6.3); g.fill(); } });
    win(30, 150, 260, 54, { key: "t" }); if (LV.ready) T("聖剣伝説2", 160, 158, 20, "#ffffff", "center", 230); DK.fitx("冒険が はじまると ここに 地図や 仲間の ようすが 出ます", 160, 185, 11, "#e8ecff", "center", 244);
  }
  function draw(g, V, tick) {
    if (LV.where === "title" || !LV.ready) { drawTitle(); return; } if (!LV.hero[0] && !LV.hero[1] && !LV.hero[2] && tab !== 1) { forest(); win(40, 90, 240, 40, { key: "wait" }); T("仲間の ようすを 見ています", 160, 104, 12, "#ffffff", "center", 220); } else if (!LV.flags) forest();
    else [drawFight, drawMap, drawGrow, drawBag, drawWay][tab](V); DK.tabs(TABS, tab, { bg: "#08180e", on: "#f4f8ff", on2: "#b8c4f0", off: "#2c4488", off2: "#16244c", line: "#e8ecff66", lineOn: "#ffffff", inkOn: "#101c50", inkOff: "#e8ecff", z: 12 });
  }
  function tap(id) {
    if (!id) { if (open >= 0) open = -1; wsel = -1; return; } var p = id.split(":"), n = +p[1]; if (p[0] === "tab") { tab = n; open = -1; back = -1; if (n === 1 || n === 4) LV.wake(); } else if (p[0] === "near") { near = !near; view = wview = null; } else if (p[0] === "world") { world = !world; wsel = -1; LV.wake(); } else if (p[0] === "signs") signs = !signs; else if (p[0] === "sub") { magic = n === 1; open = -1; } else if (p[0] === "weapon" || p[0] === "spirit") open = n; else if (p[0] === "close") open = -1;
    else if (p[0] === "item") { if (tab === 0) { tab = 3; pick = n; } else pick = pick === n ? -1 : n; } else if (p[0] === "mag") { tab = 2; magic = true; open = n; } else if (p[0] === "area") wsel = wsel === n ? -1 : n; else if (p[0] === "page") page++; else if (p[0] === "hint") { var k = goal(); save.open[k] = Math.min(3, (save.open[k] || 0) + 1); routes = {}; keep(); }
  }
  DS.dbg = function () { return { where: LV.where, goal: goal(), map: LV.map && [LV.map.id, LV.map.w, LV.map.h], exits: LV.exits.length, foes: LV.foes.map(function (e) { return [e.kind, e.hp, e.weak]; }), missing: Object.keys(DS.missing) }; };
  DS.S2 = { goal: goal, chests: chests, guide: guide };
  DS.start({ update: update, draw: draw, tap: tap });
})();
