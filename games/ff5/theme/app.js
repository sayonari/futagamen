/* ファイナルファンタジーV：ちず（世界・町・洞窟と宝箱）・ジョブ（仲間ごとの覚え具合とアビリティ）・たたかい（敵のレベル・弱点・盗める物）・青魔法（だれから覚えるか）・みちしるべ（次の目当て，いまだけの宝）．中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var F = window.FF5, TABS = ["ちず", "ジョブ", "たたかい", "青魔法", "みちしるべ"], tab = +(DS.q.get("tab") || 0), near = DS.q.get("far") !== "1", chest = true, names = true, peek = false, view = null, who = 0, jsel = -1, bsel = 0x82, back = -1, foeSel = -1, way = 0, dirty = 0, lastT = 0;
  var save = Object.assign({ open: {}, dex: {} }, DS.load("ff5_ds", {}));
  function keep() { DS.save("ff5_ds", save); }

  // ---- 部品 ----
  function win(x, y, w, h, o) {      // ゲームの青い窓（白いふち）
    o = o || {}; DK.card(x, y, w, h, { c: o.c || "#2846c0", c2: o.c2 || "#0c1868", r: 4, line: "#081038", key: "w" + (o.key || "") + (o.c || ""), more: function (g) { DK.rr(g, 1.4, 1.4, w - 2.8, h - 2.8, 3.4); g.strokeStyle = "#ffffff"; g.lineWidth = 1.9; g.stroke(); DK.rr(g, 2.9, 2.9, w - 5.8, h - 5.8, 2.4); g.strokeStyle = "rgba(140,160,220,.8)"; g.lineWidth = 0.6; g.stroke(); } });
  }
  function sky() {      // 地：風のわたる草原と クリスタル
    DK.put("sky", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#38a8e8", "#90dcf4", "#dcf8f0", "#f4f8c8"]); g.fillRect(0, 0, w, h); var i, R = DK.rnd(5);
      for (i = 0; i < 7; i++) { var x = R() * w, y = 14 + R() * 100, r = 9 + R() * 12; g.globalAlpha = 0.55; g.fillStyle = "#fff"; [[0, 0, 1], [r, 2, 0.8], [-r, 3, 0.7], [r * 1.8, 5, 0.5]].forEach(function (q) { g.beginPath(); g.arc(x + q[0], y + q[1], r * q[2], 0, 6.3); g.fill(); }); }
      g.globalAlpha = 0.5; g.strokeStyle = "#fff"; g.lineWidth = 1.4; for (i = 0; i < 6; i++) { y = 30 + i * 30; g.beginPath(); g.moveTo(-10, y); g.bezierCurveTo(90, y - 26, 180, y + 26, 330, y - 8); g.stroke(); } g.globalAlpha = 1;
      function hill(y, c, a, k, p) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (var x = 0; x <= w; x += 4) g.lineTo(x, y - Math.sin(x * k + p) * a); g.lineTo(w, h); g.fill(); } hill(190, "#88d088", 14, 0.018, 1); hill(206, "#58b860", 10, 0.025, 3); hill(222, "#389848", 7, 0.03, 0);
      [[296, 178, 17, "#ff8888"], [24, 186, 15, "#80c8ff"], [150, 200, 12, "#ffe080"], [226, 196, 12, "#90f0b0"]].forEach(function (q) { var x = q[0], y = q[1], r = q[2]; g.fillStyle = q[3]; g.beginPath(); g.moveTo(x, y - r * 1.7); g.lineTo(x + r * 0.7, y - r * 0.6); g.lineTo(x + r * 0.7, y + r * 0.6); g.lineTo(x, y + r * 1.7); g.lineTo(x - r * 0.7, y + r * 0.6); g.lineTo(x - r * 0.7, y - r * 0.6); g.closePath(); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.moveTo(x, y - r * 1.5); g.lineTo(x - r * 0.55, y - r * 0.5); g.lineTo(x - r * 0.1, y + r * 0.4); g.fill(); });
    });
  }
  function img(im, x, y, w, h, o) { o = o || {}; var g = DS.g; if (!im) return; g.save(); if (o.a !== undefined) g.globalAlpha = o.a; g.imageSmoothingEnabled = !!o.soft; g.drawImage(im, x, y, w, h); g.restore(); }
  function fit(im, cx, by, w, h, max) { if (!im) return; var s = Math.min(w / im.width, h / im.height, max || 2); if (s > 1) s = Math.floor(s * 3) / 3; img(im, Math.round((cx - im.width * s / 2) * 3) / 3, by - im.height * s, im.width * s, im.height * s, { soft: s < 1 }); }
  function man(c, j, x, y, s, o) { var f = LV.man(c, j); if (f) img(f, Math.round(x * 3) / 3, Math.round(y * 3) / 3, 16 * s, 24 * s, o); }
  var shades = {}; function shade(c, j, x, y, s) { var f = LV.man(c, j), k = c * 22 + j; if (!f) return; if (!shades[k]) { var q = shades[k] = document.createElement("canvas"); q.width = 16; q.height = 24; var g = q.getContext("2d"); g.drawImage(f, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#081038"; g.fillRect(0, 0, 16, 24); } img(shades[k], x, y, 16 * s, 24 * s, { a: 0.75 }); }
  function box(x, y, s) { var g = DS.g, k = s / 10; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "#301804"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = "#ff9838"; g.fillRect(-6, -5, 12, 4); g.fillStyle = "#b85810"; g.fillRect(-6, 0, 12, 5); g.fillStyle = "#ffe0a0"; g.fillRect(-6, -5, 12, 1.2); g.fillStyle = "#ffe060"; g.fillRect(-1.6, -2, 3.2, 4); g.restore(); }
  function chip(id, x, y, w, s, on, o) { o = o || {}; DK.btn(id, x, y, w, o.h || 19, s, on, { c: o.c || "#2c50c8", c2: o.c2 || "#102070", ink: o.ink || "#fff", on: "#ffe070", on2: "#f0a830", inkOn: "#402000", z: o.z || 10.5 }); }

  // ---- 値が届いたとき ----
  function update(V, first) {
    LV.tick(V, first); if (first) { back = -1; view = null; }
    if (!LV.on(V)) return;
    if (V.bank === 0xC1 && LV.foes.length) { if (back < 0) { back = tab; tab = 2; foeSel = -1; } LV.foes.forEach(function (f) { if (!save.dex[f.id] && !f.hid) { save.dex[f.id] = 1; dirty = 20; } }); }
    else if (back >= 0 && V.bank !== 0xC1) { if (tab === 2) tab = back; back = -1; }
    if (dirty && --dirty === 0) keep();
  }
  function worldNo(V) { var w = V.real < 5 ? V.real : V.par & 1023; return [0, 1, 2, 1, 2][w] || 0; }
  function goalNo() { var V = DS.V, w = worldNo(V), k = -1, i; F.GOALS.forEach(function (q, i) { if (!q.free && LV.sw(q.ok)) k = i; }); i = k + 1; while (i < F.GOALS.length - 1 && F.GOALS[i].w < w) i++; return Math.min(i, F.GOALS.length - 1); }

  // ---- 1．ちず ----
  function leftBoxes() { return LV.chests.filter(function (c) { return !LV.opened(c); }); }
  function drawMap(V) {
    sky(); var g = DS.g, M = LV.map, X = 4, Y = 25, W = 312, H = 165, left = leftBoxes(); win(3, 2, 314, 21, { key: "h" });
    var t = V.real < 5 ? 0 : LV.titleOf(V.map & 511); if (V.real < 5) lastT = 0; else if (LV.titled(t)) lastT = t;
    if (M && M.world) DK.fitx(["第1世界の地図", "第2世界の地図", "第3世界の地図", "海の底の地図", "海の底の地図"][M.id], 12, 6.5, 12, "#fff", "left", 180, true); else if (LV.titled(t)) LV.big(t, 12, 5.5, 13, "#ffffff", { max: 178 }); else if (lastT) LV.big(lastT, 12, 5.5, 13, "#d8e0ff", { max: 178 }); else DK.fitx("いまいる所", 12, 6.5, 12, "#fff", "left", 178, true);
    if (!M || !M.world) { if (LV.chests.length) { box(205, 12.5, 8); DK.fitx(left.length ? "宝 のこり " + left.length : "宝は ぜんぶ取った", 214, 6.5, 11.5, left.length ? "#ffe070" : "#b8f0c0", "left", 97, true); } else DK.fitx("この地図に 宝箱は ない", 311, 7, 10, "#c8d0f8", "right", 110); }
    else { var G = F.GOALS[goalNo()]; DK.fitx("目当て：", 200, 7, 9.5, "#c8d0f8", "left", 36); if (LV.titled(G.at) && save.open[goalNo()] > 1) LV.big(G.at, 238, 6, 12, "#ffe070", { max: 74 }); else DK.fitx("みちしるべへ", 238, 6.8, 10.5, "#ffe070", "left", 74, true); DS.hit("tab:4", 196, 2, 121, 21); }
    win(X - 1, Y - 1, W + 2, H + 2, { key: "m" }); if (!M) { DK.txt("地図を ひろげています…", 160, 100, 13, "#fff", "center", "#181c70", 3); return; }
    X += 3; Y += 3; W -= 6; H -= 6; var full = Math.min(W / M.w, H / M.h), s = near ? M.world ? 1.3333 : Math.max(full, 0.6667) : Math.min(full, 1), me = { x: (V.px - M.x0) * M.z + M.z / 2, y: (V.py - M.y0) * M.z + M.z / 2 }, vw = W / s, vh = H / s;
    function clamp(p, v, m) { return m <= v ? (m - v) / 2 : Math.max(0, Math.min(m - v, p - v / 2)); }
    var tx = clamp(me.x, vw, M.w), ty = clamp(me.y, vh, M.h); if (!view || view.id !== M.id || view.s !== s) view = { id: M.id, s: s, x: tx, y: ty, dx: 0, dy: 0 }; view.x += (tx - view.x) * 0.4; view.y += (ty - view.y) * 0.4; var ox = Math.round(view.x * s * 3) / 3, oy = Math.round(view.y * s * 3) / 3, q = DK.pulse(18);
    g.save(); DK.rr(g, X, Y, W, H, 3); g.clip(); g.fillStyle = "#000"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = s < 1; g.drawImage(M.c, X - ox, Y - oy, M.w * s, M.h * s); var z = M.z, P = function (x, y) { return [X + (x - M.x0 * z) * s - ox, Y + (y - M.y0 * z) * s - oy]; }, inn = function (p) { return p[0] > X - 4 && p[0] < X + W + 4 && p[1] > Y - 4 && p[1] < Y + H + 4; };
    // 出入り口
    var used = [];
    if (names) LV.exits.forEach(function (e) { var p = P((e.x + 0.5) * z, (e.y + 0.5) * z); if (!inn(p) || e.to < 5 && M.world) return; if (e.to < 5) { if (!M.world) sign(p, "そと", null); return; } g.fillStyle = "#fff"; g.strokeStyle = "#2838a0"; g.lineWidth = 1.2; g.beginPath(); g.arc(p[0], p[1], 3, 0, 6.3); g.fill(); g.stroke(); if (LV.titled(e.t) && e.t !== t && (M.world ? near : true)) sign(p, null, e.t); });
    function sign(p, s2, ti) { var w = s2 ? 24 : Math.min(84, DS.lang === "ja" ? tl(ti) * 7.5 + 8 : 64), lx = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), ly = p[1] - 16 < Y ? p[1] + 5 : p[1] - 16, i; for (i = 0; i < used.length; i++) { var u = used[i]; if (lx < u[0] + u[2] && u[0] < lx + w && ly < u[1] + 11 && u[1] < ly + 11) return; } used.push([lx, ly, w]); g.fillStyle = "rgba(12,24,104,.88)"; DK.rr(g, lx, ly, w, 11, 3); g.fill(); g.strokeStyle = "#e8ecff"; g.lineWidth = 0.6; g.stroke(); if (s2) DK.fitx(s2, lx + w / 2, ly + 1.4, 8, "#fff", "center", w - 4, true); else LV.big(ti, lx + w / 2, ly + 1.2, 9, "#ffffff", { a: "center", max: w - 6 }); }
    function tl(n) { var k = 0; LV.big(n, -999, -999, 12, "#ffffff", { max: 9999 }); k = LV.big(n, -999, -999, 12, "#ffffff"); return k / 12; }
    if (M.world && save.open[goalNo()] > 2) { var a = F.GOALS[goalNo()].at, hit = LV.exits.filter(function (e) { return e.t === a; })[0]; if (hit) { var p = P((hit.x + 0.5) * z, (hit.y + 0.5) * z); if (!inn(p)) { var an = Math.atan2(hit.y * z - me.y, hit.x * z - me.x), mp = P(me.x + M.x0 * z, me.y + M.y0 * z); p = [Math.max(X + 14, Math.min(X + W - 14, mp[0] + Math.cos(an) * 400)), Math.max(Y + 14, Math.min(Y + H - 14, mp[1] + Math.sin(an) * 400))]; p = edge(mp, an, X + 14, Y + 14, X + W - 14, Y + H - 14); g.save(); g.translate(p[0], p[1]); g.rotate(an); g.fillStyle = "#ffe040"; g.strokeStyle = "#a02010"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); } else { g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(p[0], p[1], 9 + q * 3, 0, 6.3); g.stroke(); g.strokeStyle = "#f03020"; g.lineWidth = 1.9; g.stroke(); } } }
    if (!M.world && chest) { left.forEach(function (c) { var p = P(c.x * 16 + 8, c.y * 16 + 8); if (!inn(p)) return; g.strokeStyle = "rgba(255,232,96," + (0.45 + q * 0.55) + ")"; g.lineWidth = 1.8; g.beginPath(); g.arc(p[0], p[1], 9 + q * 2, 0, 6.3); g.stroke(); box(p[0], p[1], 10); });
      if (peek) left.forEach(function (c) { var p = P(c.x * 16 + 8, c.y * 16 + 8); if (!inn(p)) return; var n = LV.inside(c), w = Math.min(92, DK.fitw(n, 9.5) + 8), lx = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), ly = p[1] > Y + 24 ? p[1] - 24 : p[1] + 10; g.fillStyle = "#fff8d8"; DK.rr(g, lx, ly, w, 13, 3); g.fill(); g.strokeStyle = "#a05810"; g.lineWidth = 0.9; g.stroke(); DK.fitx(n, lx + w / 2, ly + 1.8, 9.5, "#582800", "center", w - 5, true); }); }
    pin(P(me.x + M.x0 * z, me.y + M.y0 * z), q); g.restore();
    chip("near", 5, 192, 76, near ? "ぜんたい" : "ちかく", false); chip("names", 84, 192, 76, names ? "名前を かくす" : "名前を 出す", false);
    if (!M.world && LV.chests.length) { chip("chest", 163, 192, 76, chest ? "宝を かくす" : "宝を 出す", false, { c: "#b06818", c2: "#6c3808" }); if (chest && left.length) chip("peek", 242, 192, 73, peek ? "中みを かくす" : "中みを 見る", false, { c: "#b06818", c2: "#6c3808" }); }
  }
  function edge(p, a, x0, y0, x1, y1) { var c = Math.cos(a), s = Math.sin(a), k = 1e9; if (c > 0) k = Math.min(k, (x1 - p[0]) / c); if (c < 0) k = Math.min(k, (x0 - p[0]) / c); if (s > 0) k = Math.min(k, (y1 - p[1]) / s); if (s < 0) k = Math.min(k, (y0 - p[1]) / s); return [p[0] + c * k, p[1] + s * k]; }
  function pin(p, q) { var g = DS.g, x = p[0], y = p[1], m = LV.party[0]; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 6 + q * 2, 3.2 + q, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#e82818"; g.lineWidth = 1.5; g.stroke(); var d = y < 62 ? -1 : 1; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 7 * d); g.lineTo(x + 4, y - 7 * d); g.fill(); if (m) { var yy = d > 0 ? y - 32 : y + 7; g.fillStyle = "#e8f4ff"; DK.rr(g, x - 10, yy, 20, 26, 3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); man(m.c, m.job, x - 8, yy + 1, 1); } }

  // ---- 2．ジョブ ----
  var ORDER = [21, 0, 1, 2, 8, 9, 10, 13, 6, 14, 11, 12, 3, 4, 5, 7, 16, 17, 18, 15, 19, 20];      // 手に入る順に近い並び
  function star(x, y, r, on) { DK.star(x, y, r, on ? "#ffe040" : "rgba(255,255,255,.22)"); }
  function drawJob(V) {
    sky(); var g = DS.g, P = LV.party, i; if (who >= P.length) who = 0; var m = P[who]; if (!m) return; if (jsel < 0) jsel = m.job;
    P.forEach(function (q, i) { var x = 3 + i * 79, on = i === who; win(x, 3, 77, 50, on ? { c: "#ffd860", c2: "#e89820", key: "on" } : { key: "p" }); man(q.c, q.job, x + 5, 8, 1.6667); DK.fitx(q.name, x + 35, 7, 10.5, on ? "#381800" : "#fff", "left", 39, true); DK.fitx(LV.job(q.job), x + 35, 21, 9, on ? "#583000" : "#c8e0ff", "left", 39, true); DK.fitx("LV" + q.lv, x + 72, 34, 9.5, on ? "#583000" : "#fff", "right", 34, true); DS.hit("who:" + i, x, 3, 77, 50); });
    win(3, 56, 314, 92, { key: "g" }); ORDER.forEach(function (j, k) {
      var x = 8 + (k % 11) * 27.7, y = 60 + (k / 11 | 0) * 42.5, has = LV.hasJob(j), on = j === jsel, d = LV.jobOf(m.i, j), n = LV.need(j).length, mas = n > 0 && d.lv >= n; if (on || j === m.job) { DK.rr(g, x, y, 26.6, 41, 4); g.fillStyle = on ? "#ffe070" : "rgba(255,255,255,.28)"; g.fill(); } if (!has) { shade(m.c, j, x + 5.3, y + 4, 1); DK.txt("？", x + 13.3, y + 9, 12, "#fff", "center", "#081038", 2); return; } man(m.c, j, x + 5.3, y + 3, 1); if (mas) DK.star(x + 21, y + 6, 5, "#ffe040"); if (n) { DK.well(x + 3, y + 30, 20.6, 6, "#081038", 2); g.fillStyle = mas ? "#ffe040" : "#60e890"; var q = mas ? 1 : (d.lv + (LV.need(j)[d.lv] ? Math.min(1, d.abp / LV.need(j)[d.lv].abp) : 0)) / n; if (q > 0) { g.fillRect(x + 4, y + 31, Math.max(1, 18.6 * q), 4); } } DS.hit("job:" + j, x, y, 27, 42);
    });
    var has = LV.hasJob(jsel), d = LV.jobOf(m.i, jsel), L = LV.need(jsel); win(3, 151, 314, 61, { key: "d" }); if (!has) { DK.fitx("このジョブは まだ 手に入れていない", 160, 174, 12.5, "#fff", "center", 280, true); return; }
    DK.fitx(LV.job(jsel), 11, 156, 13, "#ffe070", "left", 78, true); if (!L.length) { DK.fitx("マスターしたジョブの 力と とくぎが すべて のる．さいごは これが 強い", 11, 178, 11, "#fff", "left", 296); return; } var nx = L[d.lv]; if (nx) { DK.fitx("つぎまで", 11, 174, 8.5, "#c8e0ff", "left", 40); DK.fitx("" + Math.max(0, nx.abp - d.abp), 84, 171.5, 13, "#fff", "right", 40, true); DK.fitx("ABP", 84, 186, 8, "#c8e0ff", "right", 40); DK.well(11, 197, 73, 7, "#081038", 3); g.fillStyle = "#60e890"; g.fillRect(12, 198, Math.max(1, 71 * Math.min(1, d.abp / nx.abp)), 5); } else { DK.star(24, 188, 11, "#ffe040"); DK.fitx("マスター！", 38, 182, 11, "#ffe040", "left", 48, true); }
    L.forEach(function (q, k) { var x = 92 + (k % 2) * 112, y = 155 + (k >> 1) * 13.6, on = k < d.lv, next = k === d.lv; DK.rr(g, x, y, 109, 12.6, 3); g.fillStyle = on ? "rgba(255,224,96,.92)" : next ? "rgba(255,255,255,.3)" : "rgba(0,0,0,.25)"; g.fill(); DK.fitx(LV.abil(q.id), x + 5, y + 1.4, 9.6, on ? "#402000" : "#fff", "left", 72, true); DK.fitx(on ? "おぼえた" : q.abp + "", x + 105, y + 2.2, 8.4, on ? "#704000" : next ? "#ffe070" : "#a8b8e8", "right", 34, true); });
  }

  // ---- 3．たたかい ----
  function elems(v, x, y, z, max) { var g = DS.g, k = 0; for (var i = 0; i < 8; i++) if (v >> i & 1) { if (k >= max) break; var X = x + k * (z + 2); DK.rr(g, X, y, z, z, 3); g.fillStyle = F.ELEMC[i]; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); DK.fitx(F.ELEM[i], X + z / 2, y + z * 0.14, z * 0.68, i === 2 || i === 4 ? "#302000" : "#fff", "center", z - 1, true); k++; } return k; }
  function hpbar(x, y, w, r) { var g = DS.g, c = r < 0.25 ? ["#ffb090", "#d82818"] : r < 0.5 ? ["#fff0a0", "#e09810"] : ["#c8ffc0", "#28a848"]; DK.well(x, y, w, 9, "#080c30", 3); if (r > 0) { g.fillStyle = DK.grad(g, 0, y, 0, y + 9, c); DK.rr(g, x + 1, y + 1, Math.max(2, (w - 2) * Math.min(1, r)), 7, 2); g.fill(); } }
  function goods(n, x, y, w, c, z) { if (!n) { DK.fitx("なし", x + 10, y, z || 10, "#98a4d8", "left", w - 10); return; } LV.icon(n, x, y + 1.5, 8); DK.fitx(LV.item(n), x + 10, y, z || 10, c || "#fff", "left", w - 10, true); }
  function lvTag(f, x, y, w) {      // レベルが 5・4・3・2 の倍数か（レベルで効く青魔法のめやす）
    var g = DS.g, L = [[5, 0x85, "#e04868"], [4, 0x86, "#8858d0"], [3, 0x88, "#e87820"], [2, 0x87, "#3888c8"]], k = 0; L.forEach(function (q) { if (f.lv % q[0]) return; var X = x + k * 17; if (X + 15 > x + w) return; DK.rr(g, X, y, 15.5, 12, 3); g.globalAlpha = LV.blue(q[1]) ? 1 : 0.42; g.fillStyle = q[2]; g.fill(); g.globalAlpha = 1; g.strokeStyle = "#fff"; g.lineWidth = 0.8; g.stroke(); DK.fitx("L" + q[0], X + 7.8, y + 1.4, 9, "#fff", "center", 14, true); k++; });
  }
  function teaches(id) { return LV.blues(id).filter(function (q) { return !LV.blue(q.a); }); }
  function blueLine(f, x, y, w) { var T = teaches(f.id); if (!T.length) return false; var g = DS.g; DK.rr(g, x, y, w, 13, 3); g.fillStyle = "#58c8ff"; g.fill(); DK.fitx("青", x + 7, y + 1.8, 9, "#082050", "center", 12, true); DK.fitx(LV.attack(T[0].a) + (T[0].ctl ? "（あやつる）" : ""), x + 14, y + 1.9, 8.8, "#082050", "left", w - 17, true); return true; }
  function drawFight(V) {
    sky(); if (V.bank !== 0xC1) { drawDex(V); return; } var g = DS.g, F1 = LV.foes.filter(function (f) { return f.hp > 0 && !(f.st & 0x80) && !f.hid; });
    if (LV.lost) { win(40, 78, 240, 60); DK.fitx("ぜんめつ…", 160, 90, 16, "#ffc0b0", "center", 200, true); DK.fitx("さいごに 記録した所から つづく", 160, 113, 11, "#fff", "center", 220); return; }
    if (!F1.length) { win(50, 84, 220, 44); DK.fitx(LV.foes.length ? "勝った！" : "敵の ようすを 見ています…", 160, 97, 14, "#ffe070", "center", 200, true); foot(V); return; }
    var n = Math.min(8, F1.length), pick = F1.filter(function (f) { return f.slot === foeSel; })[0], one = n === 1 || pick;
    if (one) { var f = n === 1 ? F1[0] : pick, q = LV.foe(f.id); win(3, 3, 314, 182, { key: "f1" }); fit(LV.pic(f.id), 80, 176, 142, 142, 2); DK.fitx(LV.enemy(f.id), 14, 9, 15, "#fff", "left", 186, true); DK.fitx("レベル " + f.lv, 306, 9, 13, "#ffe070", "right", 90, true); lvTag(f, 160, 27, 100); DK.fitx("HP", 160, 44, 11, "#c8e0ff", "left", 20, true); DK.fitx(f.hp + " / " + f.mhp, 306, 41, 14, "#fff", "right", 120, true); hpbar(160, 58, 146, f.hp / f.mhp); detail(f, q, 160, 70, 146); if (n > 1) { DK.fitx("さわると もどる", 80, 174, 9, "#c8e0ff", "center", 120); DS.hit("foeback", 3, 3, 314, 182); } foot(V); return; }
    var col = n < 4 ? n : n === 4 ? 2 : n < 7 ? 3 : 4, rows = Math.ceil(n / col), w = (314 - 3 * (col - 1)) / col, h = rows === 1 ? 182 : 89.5;
    F1.slice(0, n).forEach(function (f, i) {
      var x = 3 + (i % col) * (w + 3), y = 3 + (i / col | 0) * (h + 3), q = LV.foe(f.id); win(x, y, w, h, { key: "f" }); DS.hit("foe:" + f.slot, x, y, w, h);
      if (rows === 1) { fit(LV.pic(f.id), x + w / 2, y + 68, w - 14, 60, 1.3333); DK.fitx(LV.enemy(f.id), x + w / 2, y + 71, 11, "#fff", "center", w - 12, true); DK.fitx("LV" + f.lv, x + 8, y + 86, 11, "#ffe070", "left", 32, true); lvTag(f, x + 42, y + 86, w - 46); hpbar(x + 8, y + 101, w - 16, f.hp / f.mhp); DK.fitx(f.hp + " / " + f.mhp, x + w / 2, y + 111, 10, "#fff", "center", w - 12, true); if (f.weak) elems(f.weak, x + 8, y + 125, 15, Math.floor((w - 12) / 17)); else DK.fitx("弱点 なし", x + 8, y + 127, 9.5, "#a8b8e8", "left", w - 14); steal(f, x + 8, y + 143, w - 14); blueLine(f, x + 6, y + 166, w - 12); }
      else { fit(LV.pic(f.id), x + w * 0.27, y + 58, w * 0.42, 40, 1); DK.fitx(LV.enemy(f.id), x + 7, y + 5, 9.5, "#fff", "left", w - 34, true); DK.fitx("LV" + f.lv, x + w - 6, y + 5, 9, "#ffe070", "right", 26, true); hpbar(x + w * 0.52, y + 19, w * 0.48 - 6, f.hp / f.mhp); DK.fitx(f.hp + "", x + w - 7, y + 29, 10.5, "#fff", "right", w * 0.42, true); if (f.weak) elems(f.weak, x + w * 0.52, y + 43, 14, Math.floor(w * 0.46 / 16)); else DK.fitx("弱点 なし", x + w * 0.52, y + 46, 8.5, "#a8b8e8", "left", w * 0.44); if (!blueLine(f, x + 6, y + 72, w - 12)) steal(f, x + 7, y + 73, w - 12, true); else steal(f, x + 7, y + 60, w - 12, true); }
    }); foot(V);
  }
  function steal(f, x, y, w, small) { var q = LV.foe(f.id), a = q.steal || q.rare, none = !a; if (small) { DK.fitx("ぬすむ", x, y + 0.5, 7.6, "#ffe070", "left", 24, true); if (none || f.got) DK.fitx(none ? "なし" : "もう ない", x + 27, y, 9, "#a8b8e8", "left", w - 28); else goods(a, x + 27, y - 0.5, w - 26, "#fff", 8.8); return; } DK.fitx("ぬすむ", x, y, 9, "#ffe070", "left", 28, true); if (none || f.got) { DK.fitx(none ? "なし" : "もう ぬすんだ", x + 30, y, 9.5, "#a8b8e8", "left", w - 32); return; } goods(a, x + 28, y - 0.5, w - 28, "#fff", 9.5); if (q.rare && q.steal && q.rare !== q.steal) { DK.fitx("まれに", x, y + 11.5, 8, "#ffb8e0", "left", 26, true); goods(q.rare, x + 28, y + 11, w - 28, "#ffd8f0", 9); } }
  function detail(f, q, x, y, w) { [["弱点", f.weak, "#ffe070"], ["吸収", f.absorb, "#ffb0b0"], ["きかない", f.nul & ~f.absorb, "#c8e0ff"]].forEach(function (r) { DK.fitx(r[0], x, y + 2.5, 9.5, r[2], "left", 38, true); if (!elems(r[1], x + 40, y, 14.5, 6)) DK.fitx("なし", x + 40, y + 2.5, 9.5, "#a8b8e8", "left", 40); y += 16.6; }); y += 2; steal(f, x, y, w); y += 24; DK.fitx("落とす", x, y, 9, "#b8f0c0", "left", 28, true); if (q.drop || q.rdrop) goods(q.drop || q.rdrop, x + 28, y - 0.5, w - 28, "#fff", 9.5); else DK.fitx("なし", x + 30, y, 9.5, "#a8b8e8", "left", 40); if (LV.blues(f.id).length && !blueLine(f, x, y + 13, w)) DK.fitx("青魔法は もう おぼえた", x, y + 14, 9, "#b8f0c0", "left", w); }
  function foot(V) {
    win(3, 188, 314, 24, { key: "ft" }); var F1 = LV.foes.filter(function (f) { return f.hp > 0 && !f.hid; }), ab = 0, wk = 0, un = false, x = 11, tea = null; F1.forEach(function (f) { ab |= f.absorb; wk |= f.weak; if (f.kind & 1) un = true; var t = teaches(f.id).filter(function (q) { return !q.ctl; })[0]; if (t && !tea) tea = t; }); wk &= ~ab;
    if (tea) { DK.fitx("「" + LV.attack(tea.a) + "」を うけると 青魔法を おぼえる（ラーニング）", 11, 194, 11, "#80e0ff", "left", 298, true); return; }
    if (wk || ab) { if (wk) { x += elems(wk, x, 192.5, 14.5, 4) * 16.5 + 2; DK.fitx("よくきく", x, 194.5, 10.5, "#ffe070", "left", 46, true); x += 52; } if (ab) { x += elems(ab, x, 192.5, 14.5, 4) * 16.5 + 2; DK.fitx("つかわない", x, 194.5, 10.5, "#ffc0b0", "left", 56, true); x += 62; } if (un && x < 200) DK.fitx("ケアルも ダメージ", x, 194.5, 10, "#b8f0c0", "left", 310 - x, true); return; }
    DK.fitx(un ? "よみがえり系の敵：ケアルが ダメージになる" : "敵を さわると くわしく見られる", 11, 194, 11, un ? "#b8f0c0" : "#fff", "left", 298, true);
  }
  // 戦った敵の図鑑
  function drawDex(V) {
    var L = Object.keys(save.dex).map(Number).sort(function (a, b) { return a - b; }), n = Math.max(1, Math.ceil(L.length / 12)), g = DS.g; if (way >= n) way = 0; win(3, 2, 314, 22, { key: "dx" }); DK.fitx("戦った敵の図鑑", 12, 6, 12.5, "#fff", "left", 100, true); DK.fitx(L.length + " 種類", 118, 7.5, 10.5, "#ffe070", "left", 50, true); if (n > 1) chip("dexp", 253, 4, 60, "つぎへ " + (way + 1) + "/" + n, false, { h: 17, z: 9.5 });
    if (foeSel >= 1000 && save.dex[foeSel - 1000]) { var id = foeSel - 1000, q = LV.foe(id); win(3, 27, 314, 185, { key: "dc" }); fit(LV.pic(id), 80, 200, 142, 140, 2); DK.fitx(LV.enemy(id), 14, 34, 15, "#fff", "left", 200, true); DK.fitx("LV " + q.lv, 306, 35, 12, "#c8d8ff", "right", 60, true); DK.fitx("HP " + q.hp, 160, 56, 13, "#fff", "left", 140, true); lvTag({ lv: q.lv }, 236, 56, 70); detail({ weak: q.weak, absorb: q.absorb, nul: q.nul, id: id }, q, 160, 78, 146); DS.hit("dexback", 3, 27, 314, 185); return; }
    if (!L.length) { win(30, 74, 260, 72, { key: "d0" }); DK.wrap("戦いが はじまると，敵の HP・弱点・ぬすめる物が ここに出ます．\n戦った敵は 図鑑に のこります．", 44, 86, 234, 11.5, "#fff", 18); return; }
    L.slice(way * 12, way * 12 + 12).forEach(function (id, k) { var x = 3 + (k % 4) * 79, y = 27 + (k / 4 | 0) * 62; win(x, y, 77, 60, { key: "dl" }); fit(LV.pic(id), x + 38, y + 44, 66, 38, 1); DK.fitx(LV.enemy(id), x + 38, y + 46, 9, "#fff", "center", 70, true); DS.hit("dex:" + id, x, y, 77, 60); });
  }

  // ---- 4．青魔法 ----
  function drawBlue(V) {
    sky(); var g = DS.g, n = 0, a; for (a = 0x82; a < 0xA0; a++) if (LV.blue(a)) n++; win(3, 2, 314, 148, { key: "bl" }); DK.fitx("青魔法", 11, 6, 12.5, "#80e0ff", "left", 60, true); DK.fitx(n + " / 30 おぼえた", 78, 7.5, 10.5, "#fff", "left", 90, true); DK.fitx("うけて おぼえる（青魔道士か ラーニング）", 310, 8, 8.6, "#c8e0ff", "right", 140);
    for (a = 0x82; a < 0xA0; a++) { var k = a - 0x82, x = 7 + (k / 10 | 0) * 102.4, y = 21 + (k % 10) * 12.6, on = LV.blue(a), sel = a === bsel; if (sel) { DK.rr(g, x, y - 0.6, 100.6, 12.4, 3); g.fillStyle = "#ffe070"; g.fill(); } g.beginPath(); g.arc(x + 6.5, y + 5.6, 4, 0, 6.3); g.fillStyle = on ? "#38b8ff" : "rgba(255,255,255,.12)"; g.fill(); g.strokeStyle = on ? "#fff" : "#8098d8"; g.lineWidth = 0.9; g.stroke(); if (on) { g.strokeStyle = "#fff"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x + 4.6, y + 5.6); g.lineTo(x + 6.2, y + 7.4); g.lineTo(x + 8.8, y + 3.6); g.stroke(); } DK.fitx(LV.attack(a), x + 14, y + 0.4, 10, sel ? "#402000" : on ? "#fff" : "#b0c4f0", "left", 83, true); DS.hit("blue:" + a, x, y - 1, 101, 12.6); }
    win(3, 153, 314, 59, { key: "bd" }); var U = LV.users(bsel).filter(function (q) { return !q.boss; }).concat(LV.users(bsel).filter(function (q) { return q.boss; })), t = U[0]; U = U.slice(0, 3);
    DK.fitx(LV.attack(bsel), 11, 157, 12, "#ffe070", "left", 100, true); DK.fitx(F.BDO[bsel], 116, 158.5, 10, "#fff", "left", 96, true); DS.sysWrap("めやす：" + F.BLUE[bsel], 11, 174, 196, 10, "#80e0ff", 12.5);
    U.forEach(function (q, k) { var x = 214 + k * 34, im = LV.pic(q.id); DK.rr(g, x, 157, 32, 50, 3); g.fillStyle = "rgba(255,255,255,.16)"; g.fill(); fit(im, x + 16, 190, 29, 30, 1); DK.fitx(LV.enemy(q.id), x + 16, 191.5, 6.6, "#fff", "center", 31, true); DK.fitx(q.ctl ? "あやつる" : "つかう", x + 16, 199, 6.8, q.ctl ? "#ffb8e0" : "#b8f0c0", "center", 30, true); });
  }

  // ---- 5．みちしるべ ----
  function drawWay(V) {
    sky(); var g = DS.g, k = goalNo(), G = F.GOALS[k], op = Math.min(3, save.open[k] || 0), i, y; win(3, 3, 314, 96, { key: "g" });
    DK.star(17, 16, 7, "#ffe070"); DK.fitx(G.n, 29, 8, 15, "#fff", "left", LV.titled(G.at) && op > 1 ? 170 : 278, true); if (LV.titled(G.at) && op > 1) { DK.rr(g, 206, 7, 105, 18, 4); g.fillStyle = "#ffe070"; g.fill(); LV.big(G.at, 258, 10, 12, "#402000", { a: "center", max: 98 }); }
    for (i = 0, y = 29; i < 3; i++, y += 22.5) { DK.rr(g, 9, y, 302, 21, 4); g.fillStyle = i < op ? "rgba(255,255,255,.93)" : "rgba(255,255,255,.18)"; g.fill(); if (i < op) DS.sysWrap(G.h[i], 15, y + (DK.fitw(G.h[i], 9) > 288 ? 0.8 : 5), 292, 9, "#182060", 10); else { DK.fitx(i === op ? ["さわって 手がかりを見る", "もっと くわしく", "答えに近い手がかり（地図に しるしも出る）"][i] : "・・・", 160, y + 5, 10.5, i === op ? "#ffe070" : "#a8b4e8", "center", 280, true); if (i === op) DS.hit("hint", 9, y, 302, 21); } }
    var L = only(k); win(3, 102, 314, 110, { key: "ol" }); onlyList(L, 107, 5);
  }
  function only(k) { return F.ONLY.filter(function (o) { return k >= o.a && k <= o.b; }).map(function (o) { var seen = {}, n = 0, l = 0; o.m.forEach(function (m) { LV.boxesOf(m).forEach(function (c) { if (seen[c.n]) return; seen[c.n] = 1; n++; if (!LV.opened(c)) l++; }); }); return { o: o, n: n, left: l }; }).filter(function (q) { return q.n; }).sort(function (a, b) { return (b.o.a === b.o.b) - (a.o.a === a.o.b) || (b.left > 0) - (a.left > 0); }); }
  function onlyList(L, y, max) { box(17, y + 6, 9); DK.fitx("いまだけの宝（あとで 行けなくなる所）", 28, y, 11.5, "#fff", "left", 200, true); y += 17; if (!L.length) { DK.fitx("いまは 心配な所は ない．ゆっくり歩こう", 160, y + 26, 12, "#b8f0c0", "center", 280, true); return; } L.slice(0, max).forEach(function (q) { var g = DS.g; DK.rr(g, 9, y, 302, 16, 4); g.fillStyle = q.left ? "rgba(255,240,200,.2)" : "rgba(0,0,0,.16)"; g.fill(); DK.fitx(q.o.n, 16, y + 2.4, 10.5, "#fff", "left", 98, true); DK.fitx(q.o.w, 118, y + 3, 9.5, "#c8d0f8", "left", 112); if (q.left) { for (var i = 0; i < Math.min(q.left, 3); i++) box(240 + i * 11, y + 8, 6.4); DK.fitx("のこり " + q.left, 305, y + 2.6, 10, "#ffe070", "right", 34, true); } else DK.fitx("ぜんぶ取った", 305, y + 2.6, 10, "#b8f0c0", "right", 66, true); y += 17.4; }); if (L.length > max) DK.fitx("ほか " + (L.length - max) + " か所", 305, 200, 9, "#c8d0f8", "right", 80); }

  // ---- 題名・始まる前 ----
  function title() { sky(); win(40, 62, 240, 96, { key: "ti" }); if (LV.ready) [[0, 0], [1, 9], [2, 1], [3, 7], [4, 12]].forEach(function (q, i) { man(q[0], q[1], 62 + i * 42, 98, 2); }); DK.fitx(LV.ready ? "冒険が はじまると 地図が ひらきます" : "絵を 読みこんでいます…", 160, 76, 12.5, "#fff", "center", 220, true); }

  function draw(g, V) {
    if (!LV.on(V)) title(); else [drawMap, drawJob, drawFight, drawBlue, drawWay][tab](V);
    DK.tabs(TABS, tab, { on: "#ffe070", off: "#1c48b0", inkOn: "#402000", inkOff: "#fff", line: "#fff", bg: "#0c2060", z: 11.5 });
  }
  function tap(id) {
    if (!id) return; var p = id.split(":"), a = p[0], b = +p[1];
    if (a === "tab") { tab = b; way = 0; foeSel = -1; if (b === 1) jsel = -1; }
    else if (a === "near") { near = !near; view = null; } else if (a === "names") names = !names; else if (a === "chest") chest = !chest; else if (a === "peek") peek = !peek;
    else if (a === "who") { who = b; jsel = -1; } else if (a === "job") jsel = b; else if (a === "blue") bsel = b;
    else if (a === "foe") foeSel = b; else if (a === "foeback" || a === "dexback") foeSel = -1; else if (a === "dexp") way++; else if (a === "dex") foeSel = 1000 + b;
    else if (a === "hint") { var k = goalNo(); save.open[k] = (save.open[k] || 0) + 1; keep(); }
  }
  DS.start({ update: update, draw: draw, tap: tap });
  DS.dbg = function () { return { map: LV.map && [LV.map.id, LV.map.w, LV.map.h], party: LV.party.map(function (m) { return [m.c, m.name, m.lv, m.hp, m.mhp, m.job, m.jl, m.abp]; }), foes: LV.foes, goal: goalNo(), ready: LV.ready, b: DS.V.bank, missing: Object.keys(DS.missing).slice(0, 60) }; };
})();
