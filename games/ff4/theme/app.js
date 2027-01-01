/* ファイナルファンタジーIV：ちず（世界・町・洞窟と宝箱，かくし道，乗り物）・なかま（いまの5人の強さと 次に覚える魔法）・たたかい（弱点・カウンター・ぬすめる物，ここに出る敵）・しょうかん（集め具合）・みちしるべ（次の目当て，取り残し，より道，別れのそなえ）．中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var F = window.FF4, TABS = ["ちず", "なかま", "たたかい", "しょうかん", "みちしるべ"], tab = +(DS.q.get("tab") || 0), near = DS.q.get("far") !== "1", chest = true, names = true, peek = false, hide = DS.q.get("hid") === "1", view = null, who = 0, csel = +(DS.q.get("call") || 0), worn = DS.q.get("worn") === "1", back = -1, foeSel = -1, page = 0, sub = +(DS.q.get("sub") || 0), ssel = -1, dirty = 0;
  var save = Object.assign({ open: {}, dex: {}, side: {}, call: {}, leave: {} }, DS.load("ff4_ds", {}));
  function keep() { DS.save("ff4_ds", save); }

  // ---- 部品 ----
  function win(x, y, w, h, o) {      // ゲームの濃い青の窓（灰色の影のついた白いふち）
    o = o || {}; DK.card(x, y, w, h, { c: o.c || "#1a1a9c", c2: o.c2 || "#08085c", r: 5, line: "#000020", key: "w" + (o.key || "") + (o.c || ""), more: function (g) { DK.rr(g, 1.2, 1.2, w - 2.4, h - 2.4, 4.4); g.strokeStyle = "#7c7c94"; g.lineWidth = 1.2; g.stroke(); DK.rr(g, 2.2, 2.2, w - 4.4, h - 4.4, 3.6); g.strokeStyle = "#ffffff"; g.lineWidth = 1.4; g.stroke(); DK.rr(g, 3.3, 3.3, w - 6.6, h - 6.6, 2.8); g.strokeStyle = "#9c9cb4"; g.lineWidth = 0.8; g.stroke(); } });
  }
  function sky() {      // 地：夜空に うかぶ 2つの月と，遠い山，飛空艇の影
    DK.put("sky", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#070a30", "#18246c", "#4450a8", "#a078b0", "#e8b088"]); g.fillRect(0, 0, w, h); var i, R = DK.rnd(4);
      for (i = 0; i < 130; i++) { g.globalAlpha = 0.25 + R() * 0.75; g.fillStyle = ["#fff", "#c8d8ff", "#ffe8b8"][i % 3]; var s = R() < 0.12 ? 1.5 : 0.7; g.fillRect(R() * w, R() * 130, s, s); } g.globalAlpha = 1;
      function moon(x, y, r, a, b) { g.fillStyle = DK.rad(g, x, y, r * 0.8, r * 2.1, [a + "66", a + "00"]); g.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4); g.fillStyle = DK.rad(g, x - r * 0.35, y - r * 0.35, r * 0.1, r * 1.2, ["#ffffff", a, b]); g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = b; g.globalAlpha = 0.4; [[0.3, -0.2, 0.18], [-0.2, 0.35, 0.24], [0.1, 0.1, 0.1], [0.45, 0.35, 0.13]].forEach(function (q) { g.beginPath(); g.arc(x + q[0] * r, y + q[1] * r, q[2] * r, 0, 6.3); g.fill(); }); g.globalAlpha = 1; }
      moon(258, 46, 25, "#f4ecc8", "#c8b888"); moon(206, 78, 11, "#f0a8a0", "#b05868");
      function hill(y, c, seed, a) { var q = DK.rnd(seed), x = -10; g.fillStyle = c; g.beginPath(); g.moveTo(0, h); g.lineTo(0, y); while (x < w + 20) { x += 12 + q() * 22; g.lineTo(x, y - q() * a); x += 8 + q() * 16; g.lineTo(x, y + q() * a * 0.35); } g.lineTo(w, h); g.fill(); } hill(186, "#5c4888", 3, 34); hill(204, "#38306c", 7, 26); hill(224, "#1c1c4c", 9, 16);
      g.save(); g.translate(64, 62); g.fillStyle = "#101440"; g.beginPath(); g.moveTo(-26, 0); g.lineTo(28, 0); g.lineTo(20, 9); g.lineTo(-18, 9); g.fill(); g.fillRect(-14, -16, 1.6, 16); g.fillRect(10, -14, 1.6, 14); [[-13, -17, 15], [11, -15, 13], [-27, -3, 9]].forEach(function (q) { g.beginPath(); g.ellipse(q[0], q[1], q[2], 1.7, 0, 0, 6.3); g.fill(); }); g.restore();
    });
  }
  function img(im, x, y, w, h, o) { o = o || {}; var g = DS.g; if (!im) return; g.save(); if (o.a !== undefined) g.globalAlpha = o.a; g.imageSmoothingEnabled = !!o.soft; g.drawImage(im, x, y, w, h); g.restore(); }
  function fit(im, cx, by, w, h, max, o) { if (!im) return; var s = Math.min(w / im.width, h / im.height, max || 2); if (s > 1) s = Math.floor(s * 3) / 3; o = Object.assign({ soft: s < 1 }, o); img(im, Math.round((cx - im.width * s / 2) * 3) / 3, by - im.height * s, im.width * s, im.height * s, o); }
  var shades = {}; function shade(k, im, c) { if (!im) return null; if (shades[k]) return shades[k]; var q = shades[k] = document.createElement("canvas"); q.width = im.width; q.height = im.height; var g = q.getContext("2d"); g.drawImage(im, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = c || "#04042c"; g.fillRect(0, 0, q.width, q.height); return q; }
  function box(x, y, s) { var g = DS.g, k = s / 10; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "#200c00"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = "#e88020"; g.fillRect(-6, -5, 12, 4); g.fillStyle = "#a04808"; g.fillRect(-6, 0, 12, 5); g.fillStyle = "#ffe0a0"; g.fillRect(-6, -5, 12, 1.2); g.fillStyle = "#ffe060"; g.fillRect(-1.6, -2, 3.2, 4); g.restore(); }
  function chip(id, x, y, w, s, on, o) { o = o || {}; DK.btn(id, x, y, w, o.h || 19, s, on, { c: o.c || "#3040b8", c2: o.c2 || "#141c6c", ink: "#fff", on: "#ffe080", on2: "#e8a030", inkOn: "#402000", line: "#c8d0ff", z: o.z || 10.5 }); }
  function T(s, x, y, z, c, a, m, b) { DK.fitx(s, x, y, z, c || "#fff", a || "left", m || 100, b !== false); }
  function face(j, x, y, w) { var im = LV.face(j), g = DS.g; if (!im) return; g.fillStyle = "#fff"; DK.rr(g, x - 1, y - 1, w + 2, w + 2, 2); g.fill(); img(im, x, y, w, w); }
  // 語の切れ目（空き・読点）で折り返す文．1行に少しだけ余るときは 縮めて1行に．高さ h のまんなかに置く
  function para(s, x, y, w, h, z, c, lh) {
    var t = DK.fitw(s, z), L = [], l = ""; if (t <= w * (DS.lang === "ja" ? 1.1 : 1.3)) { T(s, x, y + (h - z) / 2 - 0.8, z, c, "left", w, false); return; } if (DS.lang !== "ja") { var n = Math.ceil(t / w); lh = lh || z + 1.3; DS.sysWrap(s, x, y + Math.max(0.5, (h - n * lh) / 2), w, z, c, lh); return; }
    s.match(/[^ ．，]+[ ．，]*|[ ．，]+/g).forEach(function (q) { if (l && DS.sysW((l + q).trim(), z) > w) { L.push(l.trim()); l = q; } else l += q; }); if (l.trim()) L.push(l.trim()); lh = lh || z + 1.3; y += (h - L.length * lh) / 2 - 0.3; L.forEach(function (q, i) { DS.sys(q, x, y + i * lh, z, c); });
  }
  function star(x, y, r, on) { DK.star(x, y, r, on ? "#ffe040" : "rgba(255,255,255,.22)"); }
  // 場所の名前（ゲームの字で．英語のときは英語の名前）
  function place(t, x, y, k, c, o) { o = o || {}; if (!t) return 0; var q = function (v) { return o.cut ? v.replace(/ B\d$/, "") : v; }; if (DS.lang !== "ja") { var s = q(F.PLACE[t] || ""); DK.fitx(s, x, y - k * 1.5, k * 10.5, c, o.a, o.max || 200, true); return Math.min(o.max || 200, DK.fitw(s, k * 10.5)); } return LV.gt(q(LV.tname(t)), x, y, k, c, o); }
  function here(id) { var r = LV.region(id), f = LV.floorOf(id); return { r: r, f: f && LV.tname(r).indexOf(f) < 0 ? f : "" }; }

  // ---- 値が届いたとき ----
  function update(V, first) {
    LV.tick(V, first); if (first) { back = -1; view = null; foeSel = -1; }
    if (!LV.on()) return;
    if (V.bank === 2 && LV.foes.length) { if (back < 0) { back = tab; tab = 2; foeSel = -1; } LV.foes.forEach(function (f) { if (!save.dex[f.id] && !f.gone) { save.dex[f.id] = LV.moonAi ? 2 : 1; dirty = 20; } }); }
    else if (back >= 0 && V.bank !== 2) { if (tab === 2) tab = back; back = -1; foeSel = -1; }
    if (dirty && --dirty === 0) keep();
  }
  function goalNo() { var k = -1, i; F.GOALS.forEach(function (q, i) { if (q.ok < 0xFF && LV.sw(q.ok)) k = i; }); return Math.min(k + 1, F.GOALS.length - 1); }

  // ---- 1．ちず ----
  function leftBoxes() { return LV.chests.filter(function (c) { return !LV.opened(c); }); }
  var WN = ["地上の 地図", "地底の 地図", "月の 地図"];
  function drawMap(V) {
    sky(); var g = DS.g, M = LV.map, X = 4, Y = 25, W = 312, H = 165, left = leftBoxes(), wd = V.kind < 3; win(3, 2, 314, 21, { key: "h" });
    if (wd) T(WN[V.kind], 12, 6.5, 12, "#fff", "left", 110); else { var e = here(LV.id); if (e.r) { var w = place(e.r, 12, 8.6, 1.3333, "#ffffff", { max: 128 }); if (e.f) T(e.f, 18 + w, 7.5, 9.5, "#a8c0ff", "left", 190 - w); } else T("いまいる所", 12, 6.5, 12, "#fff", "left", 120); }
    if (!wd) { if (LV.chests.length) { box(214, 12.5, 8); T(left.length ? "宝 のこり " + left.length : "宝は ぜんぶ取った", 223, 6.5, 11.5, left.length ? "#ffe070" : "#b8f0c0", "left", 89); } else T("宝箱は ない", 311, 7, 10, "#b8c0f0", "right", 90); }
    else { var k = goalNo(), G = F.GOALS[k]; T("目当て：", 150, 7, 9.5, "#b8c0f0", "left", 36); if (save.open[k] > 1) place(G.at, 190, 10, 1, "#ffe070", { max: 120 }); else T("みちしるべへ", 190, 6.8, 10.5, "#ffe070", "left", 74); DS.hit("tab:4", 146, 2, 171, 21); }
    win(X - 1, Y - 1, W + 2, H + 2, { key: "m" }); if (!M) { DK.txt("地図を ひろげています…", 160, 100, 13, "#fff", "center", "#10104c", 3); return; }
    X += 4; Y += 4; W -= 8; H -= 8; var full = Math.min(W / M.w, H / M.h), s = near ? M.world ? 1.3333 : Math.max(Math.min(full, 1.3333), 0.6667) : Math.min(full, 1), me = { x: (V.px - M.x0) * M.z + M.z / 2, y: (V.py - M.y0) * M.z + M.z / 2 }, vw = W / s, vh = H / s;
    function clamp(p, v, m) { return m <= v ? (m - v) / 2 : Math.max(0, Math.min(m - v, p - v / 2)); }
    var tx = clamp(me.x, vw, M.w), ty = clamp(me.y, vh, M.h); if (!view || view.id !== M.id || view.s !== s) view = { id: M.id, s: s, x: tx, y: ty }; view.x += (tx - view.x) * 0.4; view.y += (ty - view.y) * 0.4; var ox = Math.round(view.x * s * 3) / 3, oy = Math.round(view.y * s * 3) / 3, q = DK.pulse(18), z = M.z;
    g.save(); DK.rr(g, X, Y, W, H, 3); g.clip(); g.fillStyle = "#000"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = s % 1 !== 0; g.drawImage(M.c, X - ox, Y - oy, M.w * s, M.h * s);
    var P = function (x, y) { return [X + ((x - M.x0 + 0.5) * z) * s - ox, Y + ((y - M.y0 + 0.5) * z) * s - oy]; }, inn = function (p) { return p[0] > X - 4 && p[0] < X + W + 4 && p[1] > Y - 4 && p[1] < Y + H + 4; };
    var top = false;
    // かくし道
    if (hide && M.hid.length) M.hid.forEach(function (h) { var p = P(h[0], h[1]), r = 8 * s; g.fillStyle = "rgba(96,255,200," + (0.3 + q * 0.3) + ")"; g.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); g.fillStyle = "#08403c"; g.beginPath(); g.arc(p[0], p[1], 2.1, 0, 6.3); g.fill(); g.fillStyle = "#d8fff0"; g.beginPath(); g.arc(p[0], p[1], 1.3, 0, 6.3); g.fill(); });
    // 出入り口の名前
    var mpin = P(V.px, V.py), up = mpin[1] < 60, used = [[mpin[0] - 12, up ? mpin[1] - 4 : mpin[1] - 30, 24, 36]]; if (!wd && chest) left.forEach(function (c) { var p = P(c.x, c.y); used.push([p[0] - 6, p[1] - 5, 12, 10]); }); function sign(p, t, s2) { var w = s2 ? 26 : DS.lang === "ja" ? Math.min(92, LV.tname(t).length * 6.7 + 8) : 72, spot = [[p[0] - w / 2, p[1] - 19], [p[0] - w / 2, p[1] + 5], [p[0] - w - 6, p[1] - 7], [p[0] + 6, p[1] - 7]].map(function (v) { return [Math.max(X + 1, Math.min(X + W - w - 1, v[0])), v[1]]; }).filter(function (v) { return v[1] > Y && v[1] + 14 < Y + H && Math.abs(v[0] + w / 2 - p[0]) < w / 2 + 12 && !used.some(function (u) { return v[0] < u[0] + u[2] && u[0] < v[0] + w && v[1] < u[1] + u[3] && u[1] < v[1] + 15; }); })[0]; if (!spot) return; var lx = spot[0], ly = spot[1]; used.push([lx, ly, w, 15]); g.fillStyle = "rgba(8,8,84,.9)"; DK.rr(g, lx, ly, w, 14, 3); g.fill(); g.strokeStyle = "#e8ecff"; g.lineWidth = 0.7; g.stroke(); if (s2) T(s2, lx + w / 2, ly + 2.4, 8.5, "#fff", "center", w - 4); else if (DS.lang === "ja") LV.gt(LV.tname(t), lx + w / 2, ly + 6, 0.8333, "#ffffff", { a: "center", max: w - 6 }); else place(t, lx + w / 2, ly + 4, 0.8, "#fff", { a: "center", max: w - 6 }); }
    var cur = wd ? 0 : LV.region(LV.id); if (names && LV.sw(0)) LV.exits.forEach(function (e) { var p = P(e.x, e.y); if (!inn(p)) return; var t = e.kind === "out" ? 0 : wd ? e.t : LV.region(e.to); g.fillStyle = e.kind === "out" ? "#a0ffb0" : "#fff"; g.strokeStyle = "#1820a0"; g.lineWidth = 1.2; g.beginPath(); g.arc(p[0], p[1], 3, 0, 6.3); g.fill(); g.stroke(); if (e.kind === "out") sign(p, 0, "そと"); else if (t && t !== cur && (!wd || near)) sign(p, t); else if (!wd) { var ti = shopName(e.to); if (ti) sign(p, ti); } });
    // 置いてある乗り物
    if (wd) LV.ships.forEach(function (h) { if (h.w !== V.kind || V.ride === h.k) return; var p = P(h.x, h.y); if (!inn(p)) return; g.fillStyle = "#fff"; g.strokeStyle = "#c02810"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(p[0], p[1] - 6); g.lineTo(p[0] + 6, p[1]); g.lineTo(p[0], p[1] + 6); g.lineTo(p[0] - 6, p[1]); g.closePath(); g.fill(); g.stroke(); var n = h.n, w = Math.min(70, DK.fitw(n, 8.5) + 8), lx = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), ly = p[1] + 8; g.fillStyle = "#c83818"; DK.rr(g, lx, ly, w, 12, 3); g.fill(); T(n, lx + w / 2, ly + 1.6, 8.5, "#fff", "center", w - 4); });
    if (wd && save.open[goalNo()] > 2) { var Gq = F.GOALS[goalNo()], hit = Gq.w === V.kind && LV.exits.filter(function (e) { return e.t === Gq.at; })[0]; if (hit) { var hp = P(hit.x, hit.y); if (!inn(hp)) { var mp = P(V.px, V.py), an = Math.atan2(hp[1] - mp[1], hp[0] - mp[0]); hp = edge(mp, an, X + 14, Y + 14, X + W - 14, Y + H - 14); g.save(); g.translate(hp[0], hp[1]); g.rotate(an); g.fillStyle = "#ffe040"; g.strokeStyle = "#a02010"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore(); } else { g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(hp[0], hp[1], 9 + q * 3, 0, 6.3); g.stroke(); g.strokeStyle = "#f03020"; g.lineWidth = 1.9; g.stroke(); } } }
    if (!wd && chest) { left.forEach(function (c) { var p = P(c.x, c.y); if (!inn(p)) return; g.strokeStyle = "rgba(255,232,96," + (0.45 + q * 0.55) + ")"; g.lineWidth = 1.8; g.beginPath(); g.arc(p[0], p[1], 8.5 + q * 2, 0, 6.3); g.stroke(); box(p[0], p[1], 9.5); });
      if (peek) { pin(P(V.px, V.py), q); top = true; var us = []; left.forEach(function (c) { var p = P(c.x, c.y); if (!inn(p)) return; var n = LV.inside(c), w = Math.min(88, DK.fitw(n, 9) + 8), lx = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), ly = p[1] > Y + 24 ? p[1] - 23 : p[1] + 10, t = 0; function clash() { return us.some(function (u) { return lx < u[0] + u[2] && u[0] < lx + w && ly < u[1] + 13 && u[1] < ly + 13; }); } while (clash() && t++ < 9) ly += 13; us.push([lx, ly, w]); g.fillStyle = "#fff8d8"; DK.rr(g, lx, ly, w, 12.4, 3); g.fill(); g.strokeStyle = "#a05810"; g.lineWidth = 0.9; g.stroke(); T(n, lx + w / 2, ly + 1.8, 9, "#582800", "center", w - 5); }); } }
    if (!top) pin(P(V.px, V.py), q); g.restore();
    // 磁力のある所：鉄の武具を付けている人
    if (!wd && M.mag && LV.sw(0xE1)) { var iron = LV.party.filter(function (m) { return m.wear.some(LV.metal); }); win(3, 170, 314, 20, { key: "mg", c: iron.length ? "#a02018" : "#186838", c2: iron.length ? "#500808" : "#083018" }); T(iron.length ? "磁力！ 鉄の武具をはずす：" + iron.map(function (m) { return m.name; }).join("・") : "磁力の洞窟．だれも 鉄の武具を 付けていない", 160, 174.5, 10.5, "#fff", "center", 300); }
    chip("near", 5, 192, 58, near ? "ぜんたい" : "ちかく", false); chip("names", 66, 192, 58, names ? "名前を けす" : "名前を 出す", false); if (!wd) { if (M.hid.length) chip("hid", 127, 192, 62, hide ? "かくし道を けす" : "かくし道", hide, { c: "#107868", c2: "#084038" }); if (LV.chests.length) { chip("chest", 192, 192, 60, chest ? "宝を けす" : "宝を 出す", false, { c: "#a86018", c2: "#683408" }); if (chest && left.length) chip("peek", 255, 192, 60, peek ? "中みを けす" : "中みを 見る", false, { c: "#a86018", c2: "#683408" }); } }
    else if (LV.ships.length) T("◆ 乗り物を 置いた所", 311, 197, 10, "#ffd0b0", "right", 150);
  }
  function shopName(m) { var t = LV.R.mapp[m * 13 + 11] & 127; return !(LV.R.mapp[m * 13 + 11] & 128) && (t > 15 && t < 21 || t === 27) ? t : 0; }
  function edge(p, a, x0, y0, x1, y1) { var c = Math.cos(a), s = Math.sin(a), k = 1e9; if (c > 0) k = Math.min(k, (x1 - p[0]) / c); if (c < 0) k = Math.min(k, (x0 - p[0]) / c); if (s > 0) k = Math.min(k, (y1 - p[1]) / s); if (s < 0) k = Math.min(k, (y0 - p[1]) / s); return [p[0] + c * k, p[1] + s * k]; }
  function pin(p, q) { var g = DS.g, x = p[0], y = p[1], m = LV.party.filter(function (q) { return q.i === 0; })[0] || LV.party[0]; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 6 + q * 2, 3.2 + q, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#e82818"; g.lineWidth = 1.5; g.stroke(); var d = y < 60 ? -1 : 1; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 7 * d); g.lineTo(x + 4, y - 7 * d); g.fill(); if (m) face(m.job, x - 10.7, d > 0 ? y - 28.5 : y + 7, 21.3); }

  // ---- 2．なかま ----
  function bar(x, y, w, r, c) { var g = DS.g; DK.well(x, y, w, 6, "#02022c", 2); if (r > 0) { g.fillStyle = DK.grad(g, 0, y, 0, y + 6, c); g.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * Math.min(1, r)), 4); } }
  var HPC = function (r) { return r < 0.25 ? ["#ffb090", "#d82818"] : r < 0.5 ? ["#fff0a0", "#e09810"] : ["#c8ffc0", "#28a848"]; }, MPC = ["#b8e0ff", "#2878e0"];
  function drawParty(V) {
    sky(); var g = DS.g, P = LV.party, n = P.length; if (who >= n) who = 0; var m = P[who], cw = 62, x0 = 3; if (!m) return;
    P.forEach(function (q, i) { var x = x0 + i * 63, on = i === who; win(x, 3, cw, 96, { key: on ? "on" : "p", c: on ? "#4858e0" : "", c2: on ? "#1820a0" : "" }); face(q.job, x + 10, 9, 42); if (q.st & 0x80) { g.fillStyle = "rgba(120,0,0,.55)"; g.fillRect(x + 10, 9, 42, 42); T("たおれた", x + 31, 25, 9, "#fff", "center", 40); } T(q.name, x + cw / 2, 52, 10, on ? "#ffe070" : "#fff", "center", 54); LV.gt("Lv" + q.lv, x + cw / 2, 65, 1, "#ffffff", { a: "center" }); bar(x + 7, 75, 48, q.hp / q.mhp, HPC(q.hp / q.mhp)); T(q.hp + "", x + 55, 81.5, 9.5, "#fff", "right", 34); T("HP", x + 7, 82.5, 7.5, "#a8c0ff", "left", 14); if (q.mmp) bar(x + 7, 91, 48, q.mp / q.mmp, MPC); DS.hit("who:" + i, x, 3, cw, 96); });
    for (var i = n; i < 5; i++) { win(x0 + i * 63, 3, cw, 96, { key: "no", c: "#10104c", c2: "#06062c" }); T("いない", x0 + i * 63 + 31, 44, 10, "#6870a8", "center", 50); }
    win(3, 102, 126, 110, { key: "st" }); T(m.name, 12, 107, 12, "#ffe070", "left", 62); T(LV.cls(m.job > 13 ? 0 : m.job), 120, 109, 8.5, "#a8c0ff", "right", 48);
    var mx = function (f) { return Math.max.apply(null, P.map(f).concat([1])); }, pw = function (q) { return q.hits * q.atk; }, y = 123; [["こうげき", pw, "#ff9858", m.hits + "×" + m.atk], ["ぼうぎょ", function (q) { return q.def; }, "#58b0ff", m.def], ["まぼう", function (q) { return q.mdef; }, "#c088f8", m.mdef], ["すばやさ", function (q) { return q.stat[1]; }, "#70e090", m.stat[1]]].forEach(function (r) { T(r[0], 12, y, 8.8, "#c8d0ff", "left", 36); DK.well(50, y + 1.5, 44, 7, "#02022c", 2); var v = r[1](m) / mx(r[1]); g.fillStyle = r[2]; if (v > 0) g.fillRect(51, y + 2.5, 42 * v, 5); T(r[3] + "", 121, y, 9, "#fff", "right", 26); y += 11.6; });
    T("レベルアップまで", 12, 171.5, 8.4, "#c8d0ff", "left", 58); if (m.lv > 98) T("さいこう", 121, 171, 9.5, "#ffe070", "right", 40); else if (m.c > 20) T("？", 121, 171, 9.5, "#fff", "right", 40); else { LV.gt(m.left + "", 121, 171, 1, "#ffe070", { a: "right", max: 50 }); DK.well(12, 182, 109, 6, "#02022c", 2); g.fillStyle = "#ffd040"; var xp = m.need ? 1 - m.left / m.need : 0; if (xp > 0) g.fillRect(13, 183, 107 * Math.min(1, xp), 4); } T(LV.cmdsOf(m.c > 21 ? 1 : m.c).filter(function (c) { return c > 1; }).map(LV.cmd).join("・"), 12, 194, 9, "#b8f0c0", "left", 109);
    win(132, 102, 185, 110, { key: "sp" }); var N = LV.next(m), all = []; m.books.forEach(function (b) { all = all.concat(LV.spells(b)); });
    if (!m.books.length) { T("そうび", 141, 107, 11, "#ffe070", "left", 60); gear(m, 141, 123); T("魔法は 使わない人", 308, 108, 8.5, "#a8c0ff", "right", 100); return; }
    chip("worn", 252, 105, 58, worn ? "魔法を見る" : "そうびを見る", false, { h: 15, z: 8.5 }); if (worn) { T("そうび", 141, 107, 11, "#ffe070", "left", 60); gear(m, 141, 126); return; }
    T("つぎに おぼえる魔法", 141, 107, 10.5, "#ffe070", "left", 108); y = 122.5; if (!N.length) { T(m.c === 19 ? "はじめから ぜんぶ 使える" : "レベルで おぼえる魔法は もう ない", 141, y + 2, 10, "#b8f0c0", "left", 166); y += 17; }
    N.slice(0, 3).forEach(function (q, k) { DK.rr(g, 139, y, 171, 13.4, 3); g.fillStyle = k ? "rgba(255,255,255,.1)" : "rgba(255,224,96,.24)"; g.fill(); LV.gt("Lv" + q.lv, 143, y + 3.5, 0.8333, k ? "#c8d0ff" : "#ffe070"); dot(q.s, 180, y + 6.7); T(LV.spell(q.s), 187, y + 1.6, 10, "#fff", "left", 62); T("あと " + (q.lv - m.lv) + " レベル", 306, y + 2.4, 8.8, k ? "#a8b0e8" : "#ffe8a0", "right", 54); y += 14.6; });
    y += 1; all.sort(function (a, b) { return a - b; }); var per = all.length > 24 ? 6 : 4, cwid = 169 / per, rows = Math.floor((210 - y) / 8.6); all.slice(-per * rows).forEach(function (s, k) { var xx = 140 + (k % per) * cwid, yy = y + (k / per | 0) * 8.6; dot(s, xx + 2, yy + 4, 1.6); T(LV.spell(s), xx + 5.5, yy, per > 4 ? 6.6 : 7.8, "#d8e0ff", "left", cwid - 7); });
  }
  function dot(s, x, y, r) { var g = DS.g; g.fillStyle = s < 25 ? "#ffffff" : s < 49 ? "#8858e0" : s < 64 ? "#50d890" : "#f08038"; g.beginPath(); g.arc(x, y, r || 3, 0, 6.3); g.fill(); g.strokeStyle = s < 25 ? "#98a0c8" : "#fff"; g.lineWidth = 0.6; g.stroke(); }
  function gear(m, x, y) { ["右手", "左手", "あたま", "からだ", "うで"].forEach(function (s, i) { var n = m.wear[i]; T(s, x, y + 1, 9, "#a8c0ff", "left", 32); if (n && n !== 0x60 && LV.item(n)) { LV.icon(n, x + 36, y + 2, 8); T(LV.item(n), x + 47, y, 10.5, "#fff", "left", 110); } else T("なし", x + 47, y, 10.5, "#6870a8", "left", 60); y += 16.4; }); }

  // ---- 3．たたかい ----
  function elems(v, x, y, z, max) { var g = DS.g, k = 0; for (var i = 0; i < 7; i++) if (v >> i & 1) { if (k >= max) break; var X = x + k * (z + 2); DK.rr(g, X, y, z, z, 3); g.fillStyle = F.ELEMC[i]; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); T(F.ELEM[i], X + z / 2, y + z * 0.14, z * 0.68, i === 2 || i === 4 ? "#302000" : "#fff", "center", z - 1); k++; } return k; }
  function hpbar(x, y, w, r) { var g = DS.g; DK.well(x, y, w, 9, "#02022c", 3); if (r > 0) { g.fillStyle = DK.grad(g, 0, y, 0, y + 9, HPC(r)); DK.rr(g, x + 1, y + 1, Math.max(2, (w - 2) * Math.min(1, r)), 7, 2); g.fill(); } }
  function goods(n, x, y, w, c, z) { if (!n || n === 0xFF || !LV.item(n)) { T("なし", x + 1, y, z || 10, "#8890d0", "left", w - 10, false); return; } var d = LV.icon(n, x, y + 1.5, 8) ? 10 : 1; T(LV.item(n), x + d, y, z || 10, c || "#fff", "left", w - d); }
  function cnt(id) { return LV.counters(id, LV.fight ? LV.moonAi : save.dex[id] === 2); }
  function elname(e) { for (var i = 0; i < 7; i++) if (e >> i & 1) return i; return -1; }
  function cntLine(c, x, y, w, z) { var g = DS.g, h = z + 4.5, e = elname(c.el), lab = F.HOW[c.how], lw = Math.min(w * 0.46, DK.fitw(lab, z) + 8) + (e >= 0 ? z + 3 : 0); DK.rr(g, x, y, w, h, 3); g.fillStyle = "rgba(200,24,24,.42)"; g.fill(); DK.rr(g, x, y, lw, h, 3); g.fillStyle = "#d83020"; g.fill(); if (e >= 0) elems(1 << e, x + 2, y + 1.6, z + 1, 1); T(lab, x + (e >= 0 ? z + 5 : 4), y + 2, z, "#fff", "left", lw - 6 - (e >= 0 ? z + 2 : 0)); g.fillStyle = "#ffd0c0"; g.beginPath(); g.moveTo(x + lw + 2.4, y + 3); g.lineTo(x + lw + 6.5, y + h / 2); g.lineTo(x + lw + 2.4, y + h - 3); g.fill(); T(c.act, x + lw + 9, y + 2, z, "#fff", "left", w - lw - 11); }
  function pict(id, cx, by, w, h, max) { var im = LV.pic(id); fit(im, cx, by, w, h, max); }
  function drawFight(V) {
    sky(); if (V.bank !== 2) { drawDex(V); return; } var F1 = LV.foes.filter(function (f) { return f.hp > 0 && !(f.st & 0x80) && !f.gone; });
    if (LV.lost) { win(40, 78, 240, 60); T("ぜんめつ…", 160, 90, 16, "#ffc0b0", "center", 200); T("さいごに 記録した所から つづく", 160, 113, 11, "#fff", "center", 220); return; }
    if (!F1.length) { win(50, 84, 220, 44); T(LV.had ? "勝った！" : "敵の ようすを 見ています…", 160, 97, 14, "#ffe070", "center", 200); return; }
    var n = Math.min(8, F1.length), pick = F1.filter(function (f) { return f.slot === foeSel; })[0], one = n === 1 || pick;
    if (one) { var f = n === 1 ? F1[0] : pick; card(f, 3, 3, 314, 182, n > 1); if (n > 1) DS.hit("foeback", 3, 3, 314, 182); foot(F1); return; }
    var col = n < 4 ? n : n === 4 ? 2 : n < 7 ? 3 : 4, rows = Math.ceil(n / col), w = (314 - 3 * (col - 1)) / col, h = rows === 1 ? 182 : 89.5;
    F1.slice(0, n).forEach(function (f, i) {
      var x = 3 + (i % col) * (w + 3), y = 3 + (i / col | 0) * (h + 3), q = LV.foe(f.id), C = cnt(f.id), wk = f.weak & ~0x40; win(x, y, w, h, { key: "f" }); DS.hit("foe:" + f.slot, x, y, w, h);
      if (rows === 1) { pict(f.id, x + w / 2, y + 66, w - 14, 58, 1.3333); T(LV.enemy(f.id), x + w / 2, y + 69, 11, "#fff", "center", w - 12); hpbar(x + 8, y + 85, w - 16, f.hp / f.mhp); T(f.hp + " / " + f.mhp, x + w / 2, y + 95, 10, "#fff", "center", w - 12); if (f.egg) T("たまごの まま", x + 8, y + 110, 10, "#ffe070", "left", w - 14); else if (wk) elems(wk, x + 8, y + 109, 15, Math.floor((w - 12) / 17)); else T("弱点 なし", x + 8, y + 111, 9.5, "#8890d0", "left", w - 14, false); T("ぬすむ", x + 8, y + 129, 8.6, "#ffe070", "left", 26); goods(q.steal, x + 36, y + 128.5, w - 42, "#fff", 9.5); C.slice(0, 2).forEach(function (c, k) { cntLine(c, x + 6, y + 143 + k * 15.5, w - 12, 8.6); }); if (!C.length) T("反撃は しない", x + 8, y + 147, 9, "#b8f0c0", "left", w - 14, false); }
      else { pict(f.id, x + w * 0.27, y + 58, w * 0.42, 40, 1); T(LV.enemy(f.id), x + 7, y + 5, 9.5, "#fff", "left", w - 12); hpbar(x + w * 0.52, y + 19, w * 0.48 - 7, f.hp / f.mhp); T(f.hp + "", x + w - 8, y + 29, 10.5, "#fff", "right", w * 0.42); if (wk) elems(wk, x + w * 0.52, y + 43, 14, Math.floor(w * 0.44 / 16)); else T("弱点 なし", x + w * 0.52, y + 46, 8.5, "#8890d0", "left", w * 0.42, false); if (C.length) cntLine(C[0], x + 5, y + 73, w - 10, 7.8); T("ぬすむ", x + 7, y + 61, 7.4, "#ffe070", "left", 22); goods(q.steal, x + 30, y + 60.3, w - 36, "#fff", 8.4); }
    }); foot(F1);
  }
  function card(f, x, y, w, h, many, dex) {      // 1体を大きく
    var q = LV.foe(f.id), C = cnt(f.id), yy = y + 74, wk = f.weak & ~0x40, B = F.BOSS[f.id], g = DS.g; win(x, y, w, h, { key: "f1" }); pict(f.id, x + 76, y + h - (B ? 42 : 10), 138, h - (B ? 72 : 38), 2); T(LV.enemy(f.id), x + 11, y + 6, 15, "#fff", "left", 186); T("レベル " + f.lv, x + w - 11, y + 8, 11.5, "#a8c0ff", "right", 80);
    T("HP", x + 157, y + 29, 11, "#a8c0ff", "left", 20); if (dex) T(f.mhp + "", x + 180, y + 26, 14, "#fff", "left", 90); else { T(f.hp + " / " + f.mhp, x + w - 11, y + 26, 14, "#fff", "right", 120); hpbar(x + 157, y + 43, w - 168, f.hp / f.mhp); }
    T("弱点", x + 157, y + 59, 9.5, "#ffe070", "left", 24); if (!elems(wk, x + 184, y + 56, 14.5, 4)) T("なし", x + 184, y + 59, 9.5, "#8890d0", "left", 30, false); var bad = f.str & 0x7F & ~0x40 & ~wk; if (bad) { var ab = f.str & 0x40; T(ab ? "吸収" : "強い", x + 236, y + 59, 9.5, "#ffb0b0", "left", 24); elems(bad, x + 262, y + 56, 14.5, 3); }
    T("ぬすむ", x + 157, yy, 9, "#ffe070", "left", 28); goods(q.steal, x + 186, yy - 0.5, w - 197, "#fff", 9.8); yy += 13; if (q.rare && q.rare !== q.steal) { T("まれに", x + 157, yy, 9, "#ffb8e0", "left", 28); goods(q.rare, x + 186, yy - 0.5, w - 197, "#ffe0f4", 9.8); yy += 13; }
    var kd = []; for (var i = 0; i < 8; i++) if (q.kind >> i & 1) kd.push(F.KIND[i]); if (kd.length) { T("種族", x + 157, yy, 9, "#b8f0c0", "left", 28); T(kd.join("・") + (q.kind & 128 ? "（ケアルが ダメージ）" : ""), x + 186, yy, 9.4, "#fff", "left", w - 197); yy += 13; }
    yy += 2; T(C.length ? "カウンター（すると 返してくる）" : "反撃は しない", x + 157, yy, 9, C.length ? "#ffb0a0" : "#b8f0c0", "left", w - 168); yy += 12; C.slice(0, Math.max(1, Math.floor((y + h - (B ? 34 : 6) - yy) / 14.5))).forEach(function (c) { cntLine(c, x + 155, yy, w - 164, 9); yy += 14.5; });
    if (B) { DK.rr(g, x + 7, y + h - 34, w - 14, 28, 4); g.fillStyle = "#ffe8a0"; g.fill(); DK.star(x + 19, y + h - 20, 7, "#d06010"); para(B, x + 31, y + h - 34, w - 44, 28, 10.5, "#401800", 12.5); }
    if (many || dex) T("さわると もどる", x + 11, y + 24, 8.2, "#a8c0ff", "left", 100, false);
  }
  function foot(F1) {
    win(3, 188, 314, 24, { key: "ft" }); var wk = 0, no = false, un = false, x = 11, mg = false, ft = false, ab = 0; F1.forEach(function (f) { wk |= f.weak & 0x3F; un = un || !!(f.kind & 128); if (f.str & 0x40) ab |= f.str & 0x1F; cnt(f.id).forEach(function (c) { if (c.how === "magic" && !c.el) mg = true; if (c.how === "fight") ft = true; }); }); wk &= ~ab;
    if (wk) { x += elems(wk, x, 192.5, 14.5, 5) * 16.5 + 2; T("よくきく", x, 194.5, 10.5, "#ffe070", "left", 46); x += 50; } if (ab) { x += elems(ab, x, 192.5, 14.5, 4) * 16.5 + 2; T("吸われる", x, 194.5, 10.5, "#ffb8b0", "left", 46); x += 50; }
    var s = ft && mg ? "打撃にも 魔法にも 反撃がある" : ft ? "「たたかう」に 反撃がある" : mg ? "魔法に 反撃がある" : un ? "不死の敵：ケアルが ダメージ" : "敵を さわると くわしく"; T(s, x, 194.5, 10.5, ft || mg ? "#ffc8b8" : un ? "#b8f0c0" : "#fff", "left", 310 - x);
  }
  // ここに出る敵と，戦った敵の図鑑
  function drawDex(V) {
    var g = DS.g, L = Object.keys(save.dex).map(Number).sort(function (a, b) { return a - b; }), W = LV.wild(LV.id, V.px, V.py, V.kind); if (foeSel >= 1000) { var id = foeSel - 1000, q = LV.foe(id); if (save.dex[id]) { card({ id: id, lv: q.lv, hp: q.hp, mhp: q.hp, weak: q.weak, str: q.str, st4: 0 }, 3, 3, 314, 209, false, true); DS.hit("dexback", 3, 3, 314, 209); return; } foeSel = -1; }
    win(3, 2, 314, 76, { key: "wi" }); T("ここに 出る敵", 12, 6, 11.5, "#ffe070", "left", 90); if (!W.length) T(V.kind < 3 ? "このあたりは 静か" : "ここには 敵は 出ない", 160, 38, 12, "#b8f0c0", "center", 260); else { T("まだ 会っていない敵は 影", 308, 8, 8.5, "#a8c0ff", "right", 130, false); var cw = Math.min(62, 304 / W.length); W.slice(0, 9).forEach(function (id, k) { var x = 8 + k * cw + (304 - cw * Math.min(9, W.length)) / 2, im = LV.pic(id), ok = save.dex[id]; if (ok) { fit(im, x + cw / 2, 62, cw - 4, 40, 1); T(LV.enemy(id), x + cw / 2, 64, 8, "#fff", "center", cw - 3); DS.hit("dex:" + id, x, 18, cw, 58); } else { fit(shade("e" + id, im), x + cw / 2, 62, cw - 4, 40, 1, { a: 0.8 }); T("？", x + cw / 2, 64, 8.5, "#a8c0ff", "center", 20); } }); }
    var n = Math.max(1, Math.ceil(L.length / 10)); if (page >= n) page = 0; win(3, 81, 314, 131, { key: "dx" }); T("戦った敵の図鑑", 12, 86, 11.5, "#ffe070", "left", 92); T(L.length + " 種類", 110, 87.5, 9.5, "#fff", "left", 50); if (n > 1) chip("dexp", 250, 84, 60, "つぎへ " + (page + 1) + "/" + n, false, { h: 16, z: 9 });
    if (!L.length) { para("戦いが はじまると，敵の HP・弱点・カウンター・ぬすめる物が ここに出ます．戦った敵は 図鑑に のこります．", 30, 112, 262, 80, 11.5, "#fff", 18); return; }
    L.slice(page * 10, page * 10 + 10).forEach(function (id, k) { var x = 8 + (k % 5) * 61, y = 101 + (k / 5 | 0) * 54; DK.rr(g, x, y, 59, 52, 3); g.fillStyle = "rgba(255,255,255,.1)"; g.fill(); fit(LV.pic(id), x + 29.5, y + 39, 54, 36, 1); T(LV.enemy(id), x + 29.5, y + 41, 8, "#fff", "center", 55); DS.hit("dex:" + id, x, y, 59, 52); });
  }

  // ---- 4．しょうかん ----
  function drawCall(V) {
    sky(); var g = DS.g, have = LV.spells(4), n = have.filter(function (s) { return s >= 49 && s < 64; }).length, k = goalNo(); win(3, 2, 314, 133, { key: "cl" }); T("しょうかんの書", 12, 6, 12, "#90ffc0", "left", 90); LV.gt(n + "/15", 112, 10, 1, "#ffffff"); T(have.length ? "あつまった 召喚獣" : "使える人が まだ いない", 308, 8, 9, "#a8c0ff", "right", 140, false);
    F.CALLS.forEach(function (q, i) { var x = 8 + (i % 5) * 61, y = 21 + (i / 5 | 0) * 37.3, on = have.indexOf(q.s) >= 0, sel = i === csel, im = LV.call(q.s - 49); DK.rr(g, x, y, 59, 35.6, 3); g.fillStyle = sel ? "#ffe070" : on ? "rgba(120,255,190,.2)" : "rgba(255,255,255,.1)"; g.fill(); if (on) { fit(im, x + 29.5, y + 25, 50, 23.5, 1); T(nm(q.s), x + 29.5, y + 25.6, 8, sel ? "#402000" : "#fff", "center", 55); } else { fit(shade("c" + q.s + (sel ? "s" : ""), im, sel ? "#604008" : "#04042c"), x + 29.5, y + 25, 50, 23.5, 1, { a: 0.8 }); T("？", x + 29.5, y + 25, 9, sel ? "#402000" : "#a0a8e0", "center", 20); } DS.hit("call:" + i, x, y, 59, 36); });
    var q = F.CALLS[csel], on = have.indexOf(q.s) >= 0, op = Math.min(q.h.length, save.call[csel] || 0), y = 157, im = LV.call(q.s - 49); win(3, 138, 314, 74, { key: "cd" }); DK.rr(g, 9, 144, 62, 62, 3); g.fillStyle = "rgba(255,255,255,.13)"; g.fill(); fit(on ? im : shade("c" + q.s, im, "#04042c"), 40, 203, 58, 58, 1.3333, on ? {} : { a: 0.9 });
    T(on || op ? nm(q.s) : "まだ 見ぬ 召喚獣", 78, 143, 13, on ? "#90ffc0" : "#ffe070", "left", 110); if (on) { T("MP " + LV.mp(q.s), 308, 145, 11, "#a8c0ff", "right", 60); T("ききめ：" + q.e, 78, 161, 11, "#fff", "left", 228); T(q.mon ? "まれに 落とす 巻物から" : q.h[0], 78, 178, 9.5, "#a8c0ff", "left", 228, false); return; }
    if (q.on !== undefined && k < q.on) { T("もっと 先の 話．いまは 気にしなくて よい", 78, 172, 10.5, "#c8d0ff", "left", 228); return; }
    q.h.forEach(function (h, i) { DK.rr(g, 76, y + 3, 234, 23, 3); g.fillStyle = i < op ? "rgba(255,255,255,.93)" : "rgba(255,255,255,.16)"; g.fill(); if (i < op) para(h, 81, y + 3, 225, 23, 9, "#101858"); else { T(i === op ? i ? "もっと くわしく" : "さわって 手がかりを見る" : "・・・", 193, y + 8.5, 10.5, i === op ? "#ffe070" : "#8890d0", "center", 220); if (i === op) DS.hit("chint", 76, y + 3, 234, 23); } y += 25; });
  }
  function nm(s) { return s === 52 ? "マインドフレア" : s === 61 ? "リヴァイアサン" : s === 58 ? "ミストドラゴン" : LV.spell(s); }

  // ---- 5．みちしるべ ----
  function drawWay(V) {
    sky(); var g = DS.g, k = goalNo(), G = F.GOALS[k], op = Math.min(3, save.open[k] || 0), i, y; win(3, 3, 314, 94, { key: "g" }); DK.star(16, 15, 7, "#ffe070"); T(G.n, 28, 7.5, 14.5, "#fff", "left", op > 1 ? 150 : 200); if (op > 1) { DK.rr(g, 184, 6.5, 127, 17, 4); g.fillStyle = "#ffe070"; g.fill(); place(G.at, 247, 13, 1, "#402000", { a: "center", max: 118, flat: true }); } else T(WN[G.w], 309, 9.5, 9.5, "#a8c0ff", "right", 80, false);
    for (i = 0, y = 26.5; i < 3; i++, y += 22.5) { DK.rr(g, 9, y, 302, 21, 4); g.fillStyle = i < op ? "rgba(255,255,255,.93)" : "rgba(255,255,255,.17)"; g.fill(); if (i < op) para(G.h[i], 15, y, 291, 21, 9.3, "#101858", 10); else { T(i === op ? ["さわって 手がかりを見る", "もっと くわしく", "答えに近い手がかり（地図に しるしも出る）"][i] : "・・・", 160, y + 5, 10.5, i === op ? "#ffe070" : "#8890d0", "center", 280); if (i === op) DS.hit("hint", 9, y, 302, 21); } }
    ["宝の 取り残し", "より道", "別れの そなえ"].forEach(function (s, i) { chip("sub:" + i, 4 + i * 105, 100, 102, s, sub === i, { h: 18 }); }); win(3, 121, 314, 91, { key: "ol" }); [remain, side, leave][sub](k);
  }
  // 行ったことのある所（宝を1つでも取った所）の 取り残し
  function remain(k) {
    var by = {}, L = [], m, g = DS.g; for (m = 0; m < 383; m++) { var b = LV.boxesOf(m), r = LV.region(m); if (!b.length || !r) continue; r = { 74: m > 255 ? 107 : 74, 82: 72, 98: 97, 99: 97, 100: 97, 101: 97, 102: 97, 103: 97, 38: 43, 44: 43, 37: 43, 48: 47, 50: 49, 52: 49, 81: 60, 80: 60, 46: 45 }[r] || r; var e = by[r] = by[r] || { r: r, n: 0, left: 0 }; b.forEach(function (c) { e.n++; if (!LV.opened(c)) e.left++; }); }
    Object.keys(by).forEach(function (r) { var e = by[r]; if (e.left < e.n) L.push(e); }); var lost = F.LOST.filter(function (q) { return k >= q.a && k <= q.b; })[0], top = 127, done = L.filter(function (e) { return !e.left; }).length; L = L.filter(function (e) { return e.left; }).sort(function (a, b) { return b.left - a.left; });
    if (lost) { var l = 0; lost.m.forEach(function (m) { LV.boxesOf(m).forEach(function (c) { if (!LV.opened(c)) l++; }); }); DK.rr(g, 8, 126, 304, 15, 3); g.fillStyle = l ? "#c03818" : "#187848"; g.fill(); T(l ? "あとで 行けなくなる所：" + lost.n : lost.n + "の 宝は ぜんぶ取った", 14, 128, 10, "#fff", "left", 230); if (l) T("のこり " + l, 306, 128, 10, "#ffe070", "right", 50); top = 144; }
    if (!L.length) { T(done ? "行った所の 宝は ぜんぶ取った！" : "宝を 取った所の のこりが ここに出る", 160, top + 28, 12, "#b8f0c0", "center", 290); return; } var per = lost ? 8 : 10; if (L.length > per) per -= 2; var pg = Math.ceil(L.length / per); if (page >= pg) page = 0; L.slice(page * per, page * per + per).forEach(function (e, i) { var x = 8 + (i % 2) * 153, y = top + (i >> 1) * 16; DK.rr(g, x, y, 151, 14.6, 3); g.fillStyle = "rgba(255,255,255,.1)"; g.fill(); place(e.r, x + 5, y + 5.5, 0.8333, "#ffffff", { max: 98, cut: true }); box(x + 112, y + 7.3, 6); T("のこり " + e.left, x + 148, y + 2, 9, "#ffe070", "right", 31); }); if (pg > 1) chip("pg", 236, top + per * 8, 75, "つぎへ " + (page + 1) + "/" + pg, false, { h: 15, z: 9 });
  }
  function sideDone(q) { if (q.sw) return LV.sw(q.sw); if (q.item !== undefined) return LV.has(0xF9) > 0 || LV.has(0x9A) > 0 || LV.party.some(function (m) { return m.wear.indexOf(0x9A) >= 0; }); var l = 0; q.m.forEach(function (m) { LV.boxesOf(m).forEach(function (c) { if (!LV.opened(c)) l++; }); }); return !l; }
  function side(k) {
    var g = DS.g, L = F.SIDE.map(function (q, i) { return { q: q, i: i }; }).filter(function (e) { return k >= e.q.on; }); if (ssel >= 0) { var q = F.SIDE[ssel], op = Math.min(q.h.length, save.side[ssel] || 1), y = 144; T(q.n, 14, 127, 12.5, "#ffe070", "left", 180); T("さわると もどる", 308, 129, 8.5, "#a8c0ff", "right", 80, false); DS.hit("sback", 3, 121, 314, 22); q.h.forEach(function (h, i) { DK.rr(g, 9, y, 302, 21, 4); g.fillStyle = i < op ? "rgba(255,255,255,.93)" : "rgba(255,255,255,.17)"; g.fill(); if (i < op) para(h, 15, y, 291, 21, 9.3, "#101858", 10); else if (i === op) { T("もっと くわしく", 160, y + 5, 10.5, "#ffe070", "center", 280); DS.hit("shint", 9, y, 302, 21); } else T("・・・", 160, y + 5, 10.5, "#8890d0", "center", 280); y += 22.4; }); return; }
    if (!L.length) { T("いまは より道は ない．まっすぐ 進もう", 160, 160, 12, "#b8f0c0", "center", 290); return; } L.slice(0, 12).forEach(function (e, i) { var x = 8 + (i % 2) * 153, y = 126 + (i >> 1) * 13.9, d = sideDone(e.q); DK.rr(g, x, y, 151, 12.8, 3); g.fillStyle = d ? "rgba(96,255,160,.2)" : "rgba(255,255,255,.12)"; g.fill(); star(x + 8, y + 6.4, 4.6, d); T(e.q.n, x + 17, y + 1.4, 9.6, d ? "#b8f0c0" : "#fff", "left", 98); T(d ? "すんだ" : "見る", x + 146, y + 2, 8.6, d ? "#b8f0c0" : "#ffe070", "right", 30); DS.hit("side:" + e.i, x, y, 151, 13); });
  }
  function leave(k) {
    var g = DS.g, q = F.LEAVE.filter(function (q) { return k >= q.a && k <= q.b; })[0]; T("この話では 仲間が よく 入れ替わる．装備は その人と いっしょに なくなる．", 160, 127, 9.4, "#c8d0ff", "center", 296, false); DK.rr(g, 9, 142, 302, 62, 4); g.fillStyle = q && save.leave[q.a] ? "rgba(255,255,255,.93)" : "rgba(255,255,255,.15)"; g.fill();
    if (!q) { T("しばらくは だれも はなれない", 160, 166, 12, "#b8f0c0", "center", 280); return; } if (!save.leave[q.a]) { T("さわると，この先 はなれる人と そなえを 見る", 160, 158, 11, "#ffe070", "center", 290); T("（少しだけ 先の 話が 分かる）", 160, 176, 9.5, "#a8c0ff", "center", 290, false); DS.hit("lv:" + q.a, 9, 142, 302, 62); return; }
    var j = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 3, 9, 3, 6, 10, 1, 5, 11, 12, 13][q.c]; face(j, 18, 151, 44); para(q.t, 72, 144, 232, 42, 11, "#101858", 15); var m = LV.party.filter(function (p) { return p.job === j; })[0], on = m ? m.wear.filter(function (n) { return n && n !== 0x60; }).length : 0; if (m) T(on ? "いま 付けている物：" + on + " つ" : "装備は もう はずしてある", 304, 188, 10, on ? "#b03010" : "#107840", "right", 200);
  }

  // ---- 題名・始まる前 ----
  function title() { sky(); win(40, 62, 240, 96, { key: "ti" }); if (LV.ready) [0, 1, 11, 5, 12].forEach(function (j, i) { face(j, 59 + i * 42, 104, 34); }); T(LV.ready ? "冒険が はじまると 地図が ひらきます" : "絵を 読みこんでいます…", 160, 77, 12.5, "#fff", "center", 220); }

  function draw(g, V) {
    if (!LV.on()) title(); else [drawMap, drawParty, drawFight, drawCall, drawWay][tab](V);
    DK.tabs(TABS, tab, { on: "#ffe080", off: "#2430a0", inkOn: "#402000", inkOff: "#fff", line: "#d8e0ff", bg: "#06062c", z: 11.5 });
  }
  function tap(id) {
    if (!id) return; var p = id.split(":"), a = p[0], b = +p[1], k;
    if (a === "tab") { tab = b; page = 0; foeSel = -1; ssel = -1; }
    else if (a === "near") { near = !near; view = null; } else if (a === "names") names = !names; else if (a === "chest") chest = !chest; else if (a === "peek") peek = !peek; else if (a === "hid") hide = !hide;
    else if (a === "who") who = b; else if (a === "worn") worn = !worn; else if (a === "foe") foeSel = b; else if (a === "foeback" || a === "dexback") foeSel = -1; else if (a === "dexp" || a === "pg") page++; else if (a === "dex") foeSel = 1000 + b;
    else if (a === "call") csel = b; else if (a === "chint") { save.call[csel] = (save.call[csel] || 0) + 1; keep(); }
    else if (a === "sub") { sub = b; page = 0; ssel = -1; } else if (a === "side") { ssel = b; if (!save.side[b]) { save.side[b] = 1; keep(); } } else if (a === "sback") ssel = -1; else if (a === "shint") { save.side[ssel] = (save.side[ssel] || 1) + 1; keep(); } else if (a === "lv") { save.leave[b] = 1; keep(); }
    else if (a === "hint") { k = goalNo(); save.open[k] = (save.open[k] || 0) + 1; keep(); }
  }
  DS.start({ update: update, draw: draw, tap: tap });
  DS.dbg = function () { return { map: LV.map && [LV.map.id, LV.map.w, LV.map.h, LV.map.hid.length], id: LV.id, reg: LV.region(LV.id || 0), party: LV.party.map(function (m) { return [m.c, m.name, m.lv, m.hp, m.mhp, m.job, m.left]; }), foes: LV.foes, goal: goalNo(), ready: LV.ready, seen: LV.seen, b: DS.V.bank, missing: Object.keys(DS.missing).slice(0, 80) }; };
})();
