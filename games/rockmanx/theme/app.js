/* ロックマンX：ステージ（全体図と 取れる物）・ぶき（さわって持ち替え）・ボス（弱点と 残りの物）．絵と表は live.js，文は data.js */
(function () {
  "use strict";
  var TABS = ["ステージ", "ぶき", "ボス"], V = DS.V, Q = function (k, d) { var v = DS.q.get(k); return v === null ? d : +v; };
  var tab = Q("tab", 0), whole = !!Q("whole", 0), look = null, sel = Q("boss", 0), wasSel = false, msg = "", msgT = 0, tip = "", save = Object.assign({ item: 1 }, DS.load("rx_ds", {}));
  function keep() { DS.save("rx_ds", save); } function say(s, t) { msg = s; msgT = t || 40; }
  function inv(i) { return V.inv ? V.inv[i] : 0; }      // $7E1F80 から
  function has(w) { return !w || !!(inv(6 + w * 2) & 0x40); } function amt(w) { return inv(6 + w * 2) & 0x1F; }
  function got(t, bit) { return t === "heart" ? !!(inv(0x1C) & bit) : t === "tank" ? !!(inv(0x19) & bit) : t === "capsule" ? !!(bit && inv(0x19) & bit) : false; }
  function update(v, first) { LV.tick(v, first); if (first) { look = null; want = null; } go(); if (LV.select && !wasSel) { tab = 2; sel = 0; } if (wasSel && LV.on) { tab = 0; look = null; } if (LV.select) wasSel = true; else if (LV.on) wasSel = false; }
  // ---- 部品 ----
  function im(c, x, y, w, h, a) { if (!c) return; var g = DS.g; g.save(); g.imageSmoothingEnabled = false; if (a !== undefined) g.globalAlpha = a; g.drawImage(c, x, y, w, h); g.restore(); }
  function txt(s, x, y, z, c, a, m) { DK.fitx(s, x, y, z, c || "#fff", a || "left", m || 200, true); }
  function panel(x, y, w, h, o) { o = o || {}; DK.card(x, y, w, h, { c: o.c || "#2a5cb0", c2: o.c2 || "#16336c", line: o.line || "#9cd4ff", lw: 1.3, r: o.r === undefined ? 5 : o.r, key: "rx", flat: o.flat }); }
  function btn(id, x, y, w, h, s, on) { DK.btn(id, x, y, w, h, s, on, { on: "#ffe060", on2: "#f09a20", c: "#e04828", c2: "#8c1c14", ink: "#fff", inkOn: "#3a1800", line: "#0a1430", z: 12 }); }
  function bg() { DK.bg("steel", { key: "rx", c: "#8aa0c0", c2: "#4a5c80", more: function (g, w, h) { for (var y = 0; y < h; y += 30) { g.fillStyle = "#0003"; g.fillRect(0, y, w, 1); g.fillStyle = "#fff3"; g.fillRect(0, y + 1, w, 0.8); for (var x = (y / 30 & 1) * 30 + 10; x < w; x += 60) { g.fillStyle = "#0004"; g.beginPath(); g.arc(x, y + 8, 1.8, 0, 7); g.fill(); } } } }); }
  function face(k, x, y, w, h, dead) { var c = LV.face(k), g = DS.g; if (!c) return; g.save(); DK.rr(g, x, y, w, h, 3); g.fillStyle = "#181030"; g.fill(); g.clip(); g.imageSmoothingEnabled = false; if (dead) g.globalAlpha = 0.4; var s = Math.max(w / c.width, h / c.height); g.drawImage(c, x + (w - c.width * s) / 2, y + (h - c.height * s) / 2, c.width * s, c.height * s); g.restore(); g.strokeStyle = dead ? "#5a6a88" : "#ffe060"; g.lineWidth = 1.4; DK.rr(g, x, y, w, h, 3); g.stroke(); }
  function heart(x, y, s, on) { var g = DS.g, P = ["0110110", "1221221", "1233221", "1232221", "0122210", "0012100", "0001000"], C = on ? { 1: "#7c1020", 2: "#f03848", 3: "#ffd0d8" } : { 1: "#2a3450", 2: "#46547a", 3: "#5a6a94" }, u = s / 7; P.forEach(function (r, j) { for (var i = 0; i < 7; i++) if (r[i] !== "0") { g.fillStyle = C[r[i]]; g.fillRect(x - s / 2 + i * u, y - s / 2 + j * u, u + 0.2, u + 0.2); } }); }
  function capsule(x, y, s, on) { var g = DS.g, w = s * 0.7; g.fillStyle = on ? "#1a3a78" : "#2a3450"; DK.rr(g, x - w / 2 - 1, y - s / 2, w + 2, s, 2); g.fill(); g.fillStyle = on ? "#9ce8ff" : "#4a587c"; DK.rr(g, x - w / 2 + 0.8, y - s / 2 + s * 0.22, w - 1.6, s * 0.54, 1.5); g.fill(); g.fillStyle = on ? "#ffe060" : "#5a6a94"; g.fillRect(x - w / 2, y - s / 2, w, s * 0.17); g.fillRect(x - w / 2, y + s / 2 - s * 0.2, w, s * 0.17); if (on) { g.fillStyle = "#fff"; g.fillRect(x - w * 0.24, y - s * 0.2, w * 0.14, s * 0.34); } }
  function tank(x, y, s, on, k) { im(LV.pic["tank" + (k === undefined ? 2 : k)], x - s / 2, y - s / 2, s, s, on ? 1 : 0.25); }
  function thing(t, x, y, s, on) { if (t === "heart") heart(x, y, s * 0.92, on); else if (t === "tank") tank(x, y, s, on); else capsule(x, y, s, on); }
  function toast() { if (msgT <= 0) return; msgT--; var w = Math.min(300, DK.fitw(msg, 13) + 28); panel(160 - w / 2, 184, w, 24, { c: "#fff8d0", c2: "#ffd870", line: "#8c3810" }); txt(msg, 160, 189, 13, "#3a1800", "center", w - 12); }
  function head(s, c, r) { DK.put("hd" + s, 0, 0, 320, 26, function (g, w, h) { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffffff50", "#00000060"]); g.fillRect(0, 0, w, h); g.fillStyle = "#0a1430"; g.fillRect(0, h - 1.5, w, 1.5); }); txt(s, r || 8, 5, 15, "#fff", "left", 190); }
  // ---- ステージ ----
  var AIR = ["#5a4a80", "#2a78b8", "#3a6a58", "#6a4e34", "#3e5480", "#8cc4ee", "#3c5a68", "#44546a", "#a4d4f0", "#6a4470", "#3a3458", "#4a5468", "#2a2a50"];
  function stage() {
    var g = DS.g, m = LV.map, st = V.stage, b = XD.BOSS[st], nm = b ? b[1] + "の " + b[5] : XD.STAGE[st] || "ステージ", H = 188; g.fillStyle = AIR[st] || "#3e5480"; g.fillRect(0, 26, 320, H);
    if (!m) { txt("ステージを しらべています…", 160, 108, 14, "#fff", "center", 280); head(nm, b ? b[4] : "#5a4a80"); return; }
    if (whole) return fold(m, st, b, nm, H); var k = 0.25, x0, y0; { x0 = (look ? look[0] : V.x) - 160 / k; y0 = (look ? look[1] : V.y) - (H * 0.55) / k; x0 = Math.max(m.x0 * 256, Math.min(Math.max(m.x0 * 256, m.x1 * 256 - 320 / k), x0)); x0 = Math.round(x0 * k * 3) / 3 / k; y0 = Math.round(y0 * k * 3) / 3 / k; }
    g.save(); g.beginPath(); g.rect(0, 26, 320, H); g.clip(); g.imageSmoothingEnabled = true; var Z = 256 * k; for (var y = Math.floor(y0 / 256); y * 256 < y0 + H / k; y++) for (var x = Math.floor(x0 / 256); x * 256 < x0 + 320 / k; x++) { if (y < 0 || x < 0 || y > 31 || x > 31 || !m.used(x, y)) continue; var c = m.at(x, y); if (c) g.drawImage(c, (x * 256 - x0) * k, 26 + (y * 256 - y0) * k, Z + 0.3, Z + 0.3); }
    function P(X, Y) { return [(X - x0) * k, 26 + (Y - y0) * k]; } map.f = { x0: x0, y0: y0, k: k, it: [] };
    things(st, b, P, false); g.restore(); top(st, b, nm); foot(st, b);
  }
  function things(st, b, P, whole) {
    var g = DS.g; var it = LV.items[st] || [], doors = it.filter(function (i) { return i.t === "door"; }), last = doors.sort(function (a, b) { return b.x - a.x; })[0]; if (last && b) { var d = P(Math.min(last.x + 110, 8190), last.y - 20), z = whole ? 18 : 30; if (d) { g.fillStyle = "#0a1430"; g.fillRect(d[0] - z / 2 - 1.5, d[1] - z / 2 - 1.5, z + 3, z + 3); face(st, d[0] - z / 2, d[1] - z / 2, z, z, has(st)); } }
    if (save.item) it.forEach(function (i) { if (i.t === "door" || got(i.t, i.bit)) return; var p = P(i.x, i.y); if (!p) return; var z = whole ? 11 : 17, u = DK.pulse(20) * 1.5; g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], z * 0.78 + u, 0, 7); g.fill(); g.fillStyle = "#18406c"; g.beginPath(); g.arc(p[0], p[1], z * 0.68, 0, 7); g.fill(); thing(i.t, p[0], p[1], z, true); map.f.it.push([p[0], p[1], i]); });
    if (V.x || V.y) { var p = P(V.x, V.y), z = whole ? 13 : 20; if (!p) return; g.fillStyle = "rgba(255,240,120," + (0.4 + 0.35 * DK.pulse(14)) + ")"; g.beginPath(); g.arc(p[0], p[1], z * 0.8, 0, 7); g.fill(); im(LV.pic.x, p[0] - z / 2, p[1] - z / 2, z, z); }
  }
  function top(st, b, nm) {
    var g = DS.g, it = LV.items[st] || [];
    head(nm, b ? b[4] : "#5a4a80", b ? 34 : 8); if (b) face(st, 4, 2, 26, 22, false); var X = 312; ["capsule", "tank", "heart"].forEach(function (t) { it.forEach(function (i) { if (i.t !== t || t === "capsule" && !i.bit) return; thing(t, X - 8, 12.5, 16, got(t, i.bit)); if (got(t, i.bit)) { g.strokeStyle = "#50f060"; g.lineWidth = 2; g.beginPath(); g.moveTo(X - 12, 14); g.lineTo(X - 8, 18); g.lineTo(X - 1, 8); g.stroke(); } X -= 20; }); });
  }
  function foot(st, b) {
    var z = XD.SIG[st]; if (z && !whole) { panel(6, 30, 308, 38, { c: "#fff8d0", c2: "#ffd870", line: "#8c3810" }); txt("ボス " + z[0], 14, 33, 12, "#a02010", "left", 290); DS.sysWrap(z[2], 14, 49, 292, 12, "#3a1800", 13); }
    btn("whole", 250, 184, 66, 26, whole ? "ちかく" : "ぜんたい"); btn("item", 4, 184, 76, 26, save.item ? "印を けす" : "印を 出す", !save.item); if (look && !whole) btn("me", 180, 184, 66, 26, "Xへ");
    var w = b ? b[2] : XD.SIG[st] ? XD.SIG[st][1] : 0; if (w && !tip) { panel(86, 184, look && !whole ? 90 : 160, 26, { c: "#fff8d0", c2: "#ffd870", line: "#8c3810" }); txt("弱点", 92, 190, 11, "#a02010", "left", 26); im(LV.weapon(w), 120, 189, 16, 16); txt(XD.WPN[w], 140, 190, 12, "#3a1800", "left", look && !whole ? 34 : 100); if (has(w)) DS.hit("w:" + w, 86, 184, 160, 26); }
    if (tip) { panel(6, 138, 308, 42, { c: "#fff8d0", c2: "#ffd870", line: "#8c3810" }); DS.sysWrap(tip, 14, 145, 292, 13, "#3a1800", 15); DS.hit("untip", 6, 138, 308, 42); }
  }
  // ぜんたい：横に長い面は段に，縦に長い面は列に折り返して，いちばん大きく見える並べ方で描く
  function fold(m, st, b, nm, H) {
    var g = DS.g, w = m.x1 - m.x0, h = m.y1 - m.y0, best = null, n; for (n = 1; n < 5; n++) { var a = Math.min(314 / Math.ceil(w / n), (H - 34 - n * 3) / (h * n)), c = Math.min((314 - n * 6) / (w * n), (H - 34) / Math.ceil(h / n)); if (!best || a > best.Z) best = { Z: a, n: n, v: 0 }; if (c > best.Z) best = { Z: c, n: n, v: 1 }; } var Z = Math.floor(best.Z * 3) / 3, per = Math.ceil((best.v ? h : w) / best.n), parts = [], i;
    for (i = 0; i < best.n; i++) { var x0 = m.x0 + (best.v ? 0 : i * per), y0 = m.y0 + (best.v ? i * per : 0), pw = best.v ? w : Math.min(per, m.x1 - x0), ph = best.v ? Math.min(per, m.y1 - y0) : h; if (pw > 0 && ph > 0) parts.push({ x: x0, y: y0, w: pw, h: ph, X: best.v ? 160 - (w * Z + 6) * best.n / 2 + 3 + i * (w * Z + 6) : 160 - per * Z / 2, Y: best.v ? 29 : 29 + i * (h * Z + 3) }); }
    g.imageSmoothingEnabled = true; parts.forEach(function (p) { g.fillStyle = "#0a143050"; g.fillRect(p.X - 1, p.Y - 1, p.w * Z + 2, p.h * Z + 2); for (var y = 0; y < p.h; y++) for (var x = 0; x < p.w; x++) { if (!m.used(p.x + x, p.y + y)) continue; var c = m.at(p.x + x, p.y + y); if (c) g.drawImage(c, p.X + x * Z, p.Y + y * Z, Z + 0.3, Z + 0.3); } });
    function P(X, Y) { X /= 256; Y /= 256; for (var i = 0; i < parts.length; i++) { var p = parts[i]; if (X >= p.x && X < p.x + p.w && Y >= p.y - 0.01 && Y < p.y + p.h) return [p.X + (X - p.x) * Z, p.Y + (Y - p.y) * Z]; } return null; }
    map.f = { it: [], un: function (x, y) { for (var i = 0; i < parts.length; i++) { var p = parts[i]; if (x >= p.X && x < p.X + p.w * Z && y >= p.Y && y < p.Y + p.h * Z) return [(p.x + (x - p.X) / Z) * 256, (p.y + (y - p.Y) / Z) * 256]; } return null; } }; things(st, b, P, true); top(st, b, nm); foot(st, b);
  }
  var map = {}; function tipOf(k, t) { return XD.GET[k] && XD.GET[k][t] || "ここに ある．よく さがそう"; }
  // ---- ぶき ----
  function weapons() {
    var g = DS.g, i, st = V.stage, b = XD.BOSS[st], weak = b ? b[2] : XD.SIG[st] ? XD.SIG[st][1] : -1; bg(); for (i = 0; i < 9; i++) {
      var x = 4 + i % 3 * 104.6, y = 4 + (i / 3 | 0) * 54, h = has(i), on = want ? want.t === i : V.wpn === i * 2, w = 102; DK.card(x, y, w, 51, { c: !h ? "#3c4866" : on ? "#fff3a0" : "#2a5cb0", c2: !h ? "#2a3450" : on ? "#ffb830" : "#16336c", line: on ? "#e02818" : h ? "#9cd4ff" : "#1a2440", lw: on ? 2.2 : 1.2, r: 6, key: "wp" + on, flat: !h });
      if (h) { im(LV.weapon(i), x + 6, y + 6, 26, 26); txt(XD.WPN[i], x + 36, y + 7, 13, on ? "#3a1800" : "#fff", "left", w - 40); if (i) { var a = amt(i), n; for (n = 0; n < 14; n++) { g.fillStyle = n * 2 < a ? a < 7 ? "#ff4838" : "#50f060" : "#0a143080"; g.fillRect(x + 36 + n * 4.4, y + 24, 3.4, 7); } } else txt("撃ちほうだい", x + 36, y + 23, 9.5, on ? "#6a3808" : "#b8d8ff", "left", w - 40);
        if (i) { var t = 0; for (n = 1; n < 9; n++) if (XD.BOSS[n][2] === i) t = n; txt("きく相手", x + 6, y + 36.5, 9, on ? "#6a3808" : "#b8d8ff", "left", 36); face(t, x + 44, y + 33, 18, 15, has(t)); txt(XD.BOSS[t][1], x + 65, y + 36, 9.5, on ? "#3a1800" : "#fff", "left", 34); } else txt("ためて 撃とう", x + 6, y + 36.5, 9.5, on ? "#6a3808" : "#b8d8ff", "left", 90); DS.hit("w:" + i, x, y, w, 52);
      } else { txt("？", x + w / 2, y + 14, 20, "#66749a", "center", 40); }
      if (h && i === weak) { g.fillStyle = "#e02818"; DK.rr(g, x + 3, y + 33, w - 6, 15.5, 4); g.fill(); txt("ここの ボスに きく！", x + w / 2, y + 35, 11, "#fff", "center", w - 12); }
    }
    panel(4, 167, 312, 44, { c: "#e8f0ff", c2: "#a8c0e8", line: "#2a4a80" }); txt("サブタンク", 12, 170, 10, "#1a3a70", "left", 56); for (i = 0; i < 4; i++) { var q = inv(3 + i), hv = q & 0x80, f = q & 15; tank(20 + i * 24, 193.5, 20, !!hv, f >= 14 ? 2 : f ? 1 : 0); if (hv) { g.fillStyle = "#0a1430"; g.fillRect(11 + i * 24, 204.8, 18, 2.8); g.fillStyle = f >= 14 ? "#50f060" : "#ffb020"; g.fillRect(11.4 + i * 24, 205.3, 17.2 * Math.min(1, f / 14), 1.8); } }
    txt("パーツ", 116, 170, 10, "#1a3a70", "left", 40); [[1, "頭"], [4, "体"], [2, "腕"], [8, "足"]].forEach(function (p, n) { var o = inv(0x19) & p[0]; g.fillStyle = o ? "#2a78e8" : "#8a9cbc"; DK.rr(g, 114 + n * 24, 184, 22, 22, 4); g.fill(); txt(p[1], 125 + n * 24, 188, 14, o ? "#fff" : "#c0cce0", "center", 20); });
    txt("ライフアップ", 218, 170, 10, "#1a3a70", "left", 70); for (i = 0; i < 8; i++) heart(224 + i * 11.6, 195, 11, i < bits(inv(0x1C)));
  }
  function bits(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  // ---- ボス ----
  function next() { for (var i = 0; i < 8; i++) if (!has(XD.ORDER[i])) return XD.ORDER[i]; return 0; }
  function bosses() {
    var g = DS.g, i, nx = next(); bg(); if (sel) return detail(sel); for (i = 0; i < 8; i++) {
      var k = XD.ORDER[i], b = XD.BOSS[k], x = 4 + i % 4 * 78.4, y = 22 + (i >> 2) * 96, dead = has(k), w = 76.6; DK.card(x, y, w, 92, { c: k === nx ? "#fff3a0" : dead ? "#5a6a88" : b[4], c2: k === nx ? "#ffb830" : dead ? "#3a4866" : "#18264a", line: k === nx ? "#e02818" : "#0a1430", lw: k === nx ? 2 : 1.2, r: 6, key: "bs" + (k === nx) }); face(k, x + 5, y + 5, 40, 44, dead); var ink = k === nx ? "#3a1800" : "#fff"; if (dead) { g.strokeStyle = "#50f060"; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 13, y + 28); g.lineTo(x + 22, y + 38); g.lineTo(x + 38, y + 15); g.stroke(); }
      txt("弱点", x + 61, y + 5, 9, k === nx ? "#a02010" : "#ffe890", "center", 28); g.fillStyle = "#0a1430"; DK.rr(g, x + 49, y + 17, 24, 24, 4); g.fill(); im(LV.weapon(b[2]), x + 51, y + 19, 20, 20, has(b[2]) ? 1 : 0.55); txt(b[1], x + w / 2, y + 52, 12, ink, "center", w - 6); var it = (LV.items[k] || []).filter(function (t) { return t.t !== "door" && (t.t !== "capsule" || t.bit); }), X = x + w / 2 - (it.length - 1) * 11; it.forEach(function (t, n) { var o = got(t.t, t.bit); g.fillStyle = "#0a143090"; g.beginPath(); g.arc(X + n * 22, y + 78, 10, 0, 7); g.fill(); thing(t.t, X + n * 22, y + 78, 14, !o); if (o) { g.strokeStyle = "#50f060"; g.lineWidth = 2; g.beginPath(); g.moveTo(X + n * 22 - 5, y + 78); g.lineTo(X + n * 22 - 1, y + 82); g.lineTo(X + n * 22 + 6, y + 73); g.stroke(); } }); DS.hit("boss:" + k, x, y, w, 94);
    }
    panel(4, 2, 312, 18, { r: 3 }); txt(nx ? "つぎの おすすめ：" + XD.BOSS[nx][1] + "　さわると くわしく" : "8人 ぜんぶ たおした！　シグマの もとへ", 160, 4.5, 12, "#fff", "center", 300);
  }
  function detail(k) {
    var b = XD.BOSS[k], g = DS.g, y = 88; panel(4, 4, 312, 78, { c: b[4], c2: "#18264a", line: "#ffe060" }); face(k, 10, 10, 60, 66, has(k)); txt(b[0], 78, 9, 16, "#fff", "left", 232); im(LV.weapon(b[2]), 78, 30, 18, 18); txt(XD.WFULL[b[2]] + " に 弱い", 100, 32, 13, "#ffe890", "left", 210); DS.sysWrap(b[3], 78, 52, 232, 11.5, "#fff", 13.5);
    var it = ["heart", "tank", "capsule"].filter(function (t) { return XD.GET[k][t]; }), NM = { heart: "ライフアップ", tank: "サブタンク", capsule: "カプセル" }; it.forEach(function (t) { var e = (LV.items[k] || []).filter(function (i) { return i.t === t; })[0], o = e && got(t, e.bit); panel(4, y, 312, 40, { c: o ? "#c8e8c0" : "#fff8d0", c2: o ? "#90c888" : "#ffdf88", line: o ? "#2a7a30" : "#8c3810" }); g.fillStyle = "#18406c"; g.beginPath(); g.arc(22, y + 19, 14, 0, 7); g.fill(); thing(t, 22, y + 19, 18, true); txt(NM[t] + (o ? "　取った！" : ""), 42, y + 2.5, 11, o ? "#1a5a20" : "#a02010", "left", 200); DS.sysWrap(XD.GET[k][t], 42, y + 15.5, 268, 10.5, "#3a1800", 11.8); y += 41.6; }); DS.hit("back", 0, 0, 320, 190); if (y < 188) btn("back", 250, 186, 66, 24, "もどる");
  }
  // ---- はじまり ----
  function title() {
    var g = DS.g; bg(); if (!LV.ready) { panel(60, 96, 200, 36); txt("データを しらべています…", 160, 107, 14, "#fff", "center", 180); return; } for (var i = 0; i < 8; i++) { var k = XD.ORDER[i], u = Math.sin(DS.tick / 12 + i) * 2; face(k, 12 + i % 4 * 76, 14 + (i >> 2) * 82 + u, 66, 74, false); } panel(24, 182, 272, 48, { c: "#fff8d0", c2: "#ffd870", line: "#8c3810" }); im(LV.pic.x, 34, 190, 32, 32); txt("ミッションが はじまると", 74, 187, 15, "#3a1800", "left", 214); txt("ステージの図・武器・ボスの弱点が ここに 出ます", 74, 208, 11, "#6a3808", "left", 216);
  }
  function draw(g) { if (!LV.ready || !LV.on && !LV.select || !V.inv) return title(); g.fillStyle = "#0a1430"; g.fillRect(0, 0, 320, 240); if (tab === 0 && LV.select) bosses(); else [stage, weapons, bosses][tab](); DK.tabs(TABS, tab, { on: "#ffe060", on2: "#f09a20", off: "#2a5cb0", off2: "#16336c", line: "#0a1430", inkOn: "#3a1800", inkOff: "#fff", bg: "#0a1430", z: 14 }); toast(); }
  // 持ち替え：1つ手前の番号を書いて R を押し，絵と色の入れかえはゲームに任せる．自分の弾が画面にある間はゲームが受けつけないので，消えるまで待つ
  var want = null; function free() { return LV.on && V.m3 === 4 && !V.paused && V.hp & 127; }
  function equip(i) { if (!has(i)) return say("まだ 持っていない"); if (LV.select) return say("ステージの中で つかえます"); if (!free()) return say("いまは 持ち替えられません"); if (V.wpn === i * 2) { want = null; return; } want = { t: i, from: V.wpn, s: 0, n: 0, all: 0 }; DS.buzz(12); go(); }
  function go() {
    if (!want) return; if (!free() || ++want.all > 60) { if (want.s === 1 && V.wpn === prev(want.t)) DS.write(0x7E0BDB, want.from); want = null; return say("いまは 持ち替えられません"); }
    if (want.s === 0) { if (V.shots || V.aim) { if (want.all === 2) say("弾が 消えたら 持ちかえる", 40); return; } DS.write(0x7E0BDB, prev(want.t)); DS.press("r", 3); want.s = 1; want.n = 0; return; }
    if (V.wpn === want.t * 2) { say(XD.WFULL[want.t] + "！", 25); want = null; } else if (++want.n > 4) { if (V.wpn === prev(want.t)) DS.write(0x7E0BDB, want.from); want.s = 0; }
  }
  function prev(t) { return t ? t * 2 - 2 : 16; }
  function tap(id, x, y) {
    if (!LV.ready || !LV.on && !LV.select) return; if (!id) { var f = map.f; if (tab === 0 && f && y > 26 && y < 214) { var best = null, d = 15; f.it.forEach(function (i) { var e = Math.hypot(i[0] - x, i[1] - y); if (e < d) { d = e; best = i[2]; } }); if (best) tip = tipOf(V.stage, best.t); else if (tip) tip = ""; else { var q = f.un ? f.un(x, y) : [f.x0 + x / f.k, f.y0 + (y - 26) / f.k]; if (q) { look = q; whole = false; } } } return; }
    var a = id.split(":"), n = +a[1]; if (a[0] === "tab") { if (n === tab && n === 0) { whole = !whole; look = null; } tab = n; sel = 0; tip = ""; } else if (id === "whole") { whole = !whole; look = null; } else if (id === "me") look = null; else if (id === "item") { save.item ^= 1; keep(); tip = ""; } else if (id === "untip") tip = ""; else if (a[0] === "w") equip(n); else if (a[0] === "boss") sel = n; else if (id === "back") sel = 0;
  }
  DS.dbg = function () { return { ready: LV.ready, on: LV.on, select: LV.select, err: DS.err, map: LV.map && [LV.map.x0, LV.map.y0, LV.map.x1, LV.map.y1], V: Object.assign({}, V), it: LV.items.map(function (l) { return l.map(function (i) { return i.t[0] + i.bit; }).join(","); }), miss: Object.keys(DS.missing) }; };
  DS.start({ update: update, draw: draw, tap: tap });
})();
