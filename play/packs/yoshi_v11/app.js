/* ヨッシーアイランド：コースの全体図とさがしもの・部屋の札・たまごの休み所としおり・てんすう表．絵はすべて live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var INK = "#4a2c18", TABS = ["コース", "へや", "おたすけ", "てんすう"], tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 1), msg = "", msgT = 0, camX = null, camY = 0, last = null, whole = null, mode0 = 0;
  var save = Object.assign({ glass: 1, eggs: [], bank: 0, mark: [null, null, null] }, DS.load("yoshi_ds", {}));
  function persist() { DS.save("yoshi_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function name(l) { var w = (l / 12 | 0) + 1, n = l % 12; return w + "-" + (n === 8 ? "EX" : n + 1); }
  function free(V) { return V.mode === 0x0F && !V.msg && !V.frz1 && !V.frz2 && !V.pause; }

  // ---- おたすけ：部屋に入りなおす（ゲームが土管や扉で使うのと同じ仕組み） ----
  function why(V) {
    if (V.mode !== 0x0F) return "コースの中で つかってね"; if (V.pause) return "ポーズを といてから つかってね"; if (!free(V)) return "おはなしが おわってから つかってね"; if (!(V.onback & 0x8000)) return "あかちゃんを せなかに のせてからね";
    if (V.form) return "へんしん中は つかえないよ"; if (V.air || V.pst) return "じめんに 立ってから つかってね"; if (!YL.room || !YL.room.ready || YL.room.a < 0) return "地図が できるまで まってね"; return "";
  }
  function current(V) { var o = [], i, id; for (i = 0; i < V.eggs / 2 && i < 6; i++) { id = V["e" + i]; o.push(ids[id >> 2] || 0x25); } return o; }
  var ids = [], idBusy = false;
  function readIds() { if (idBusy) return; idBusy = true; DS.read(0x701360, 96, function (b) { idBusy = false; if (b) for (var i = 0; i < 24; i++) ids[i] = b[i * 4] | b[i * 4 + 1] << 8; }); }
  function enter(a, x, y, eggs) {
    var w = [], S = 0x7F7E00 + 0x1FC; function p16(ad, v) { w.push([ad, v & 255], [ad + 1, v >> 8]); }
    w.push([S, a], [S + 1, x], [S + 2, y], [S + 3, 0]); p16(0x7E5D98, eggs.length * 2); eggs.forEach(function (e, i) { p16(0x7E5D9A + i * 2, e); });
    p16(0x7E038E, 0x1FC); p16(0x7E038C, 1); w.push([0x7E0119, 0], [0x7E0118, 0x0B]); DS.writes(w); DS.buzz(20);
  }
  function plain(e) { return e.every(function (v) { return v >= 0x22 && v <= 0x25; }); }
  function swapEggs(V) {
    var q = why(V); if (q) return say(q); var e = current(V); if (!e.length && !save.eggs.length) return say("たまごが ないよ．てきを たべて つくろう"); if (!plain(e)) return say("かぎや ひよこを つれている間は つかえないよ");
    var old = save.eggs; save.eggs = e; persist(); enter(YL.room.a, V.x >> 4, V.y >> 4, old); say(old.length ? "たまごを いれかえた！" : "たまごを やすませた！");
  }
  function shot(V) { var C = YL.room, c = document.createElement("canvas"); c.width = 176; c.height = 84; var g = c.getContext("2d"), ox = Math.max(0, Math.min(C.w - 176, V.x - C.x0 - 80)), oy = Math.max(0, Math.min(C.h - 84, V.y - C.y0 - 40)); g.fillStyle = "#cfe8f4"; g.fillRect(0, 0, 176, 84); g.drawImage(C.c, -ox, -oy); return c.toDataURL(); }
  function mark(V, i) {
    var m = save.mark[i], q = why(V); if (q) return say(q);
    if (!m) { save.mark[i] = { l: V.level, a: YL.room.a, x: V.x >> 4, y: V.y >> 4, im: shot(V) }; persist(); say("ここに しおりを はさんだ！"); DS.buzz(20); return; }
    if (m.l !== V.level) return say("その しおりは " + name(m.l) + " の コースのだよ"); var e = current(V); if (!plain(e)) return say("かぎや ひよこを つれている間は つかえないよ"); enter(m.a, m.x, m.y, e); say("しおりの 所へ！");
  }
  function bank(V, d) {
    if (V.mode !== 0x0F || V.pause) return say("コースの中で つかってね"); var s = V.star;
    if (d > 0) { if (s < 200) return say("スターが 20こ いじょうの ときに あずけられるよ"); if (save.bank >= 90) return say("ちょきんばこが いっぱい！"); save.bank += 10; s -= 100; say("スターを 10こ あずけた"); }
    else { if (save.bank < 10) return say("ちょきんばこは からっぽ"); if (s > 200) return say("スターは もう じゅうぶん あるよ"); save.bank -= 10; s += 100; say("スターを 10こ もらった！"); }
    persist(); V.star = s; DS.writes([[0x7E03B6, s & 255], [0x7E03B7, s >> 8]]); DS.buzz(15); DK.kick("bank");
  }

  function update(V, first) {
    YL.tick(V, tab === 0 && zoom > 0, first); if (tab === 2 && V.mode === 0x0F) readIds();
    if (!first && last && YL.inside(V)) { if (V.flower > last.flower && last.mode === 0x0F) { DK.kick("fl"); say(V.flower >= 5 ? "お花が 5つ そろった！" : "お花 みつけた！ のこり " + (5 - V.flower)); } if (V.red >= 20 && last.red === 19) say("赤コイン 20まい コンプリート！", 70); }
    last = { flower: V.flower, red: V.red, mode: V.mode };
  }

  // ---- 部品：絵本の紙・花・コイン ----
  function paper() {
    DK.put("paper", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = "#fbf3dc"; g.fillRect(0, 0, w, h); var R = DK.rnd(5), i, x, y;
      function crayon(cx, cy, rw, rh, c) { g.save(); g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 6.3); g.clip(); g.fillStyle = c; g.globalAlpha = 0.28; g.fillRect(cx - rw, cy - rh, rw * 2, rh * 2); g.globalAlpha = 0.5; g.strokeStyle = c; g.lineWidth = 1.3; for (var k = -rw - rh; k < rw + rh; k += 3.2) { g.beginPath(); g.moveTo(cx + k + R() * 2, cy + rh); g.lineTo(cx + k + rh * 1.4 + R() * 3, cy - rh); g.stroke(); } g.restore(); }
      [["#8fd0c8", 40, 215, 90, 60], ["#f3a9a0", 150, 240, 80, 54], ["#a9cf6c", 262, 222, 96, 66], ["#c9b4e4", 300, 40, 60, 34], ["#ffd98a", 18, 40, 52, 30], ["#a8d8f0", 160, 20, 90, 24]].forEach(function (q) { crayon(q[1], q[2], q[3], q[4], q[0]); });
      for (i = 0; i < 700; i++) { g.globalAlpha = R() * 0.13; g.fillStyle = i & 1 ? "#8a6a3a" : "#fff"; g.fillRect(R() * w, R() * h, R() * 1.4 + 0.4, 0.5); } g.globalAlpha = 1;
    });
  }
  function board(x, y, w, h, c, k) {      // 手ぬいの紙：ふちに糸の目
    DK.put("bd" + [w, h, c, k], x - 3, y - 3, w + 6, h + 7, function (g) { g.translate(3, 3); g.fillStyle = "rgba(90,50,20,.28)"; DK.rr(g, 1, 2.6, w, h, 7); g.fill(); g.fillStyle = c || "#fffaf0"; DK.rr(g, 0, 0, w, h, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.strokeStyle = k || "#d89a5a"; g.lineWidth = 1; g.setLineDash([4, 3]); DK.rr(g, 2.8, 2.8, w - 5.6, h - 5.6, 5); g.stroke(); });
  }
  function blossom(x, y, r, on, face) {
    var g = DS.g, i, a; g.save(); if (!on) g.globalAlpha = 0.28; g.fillStyle = INK; for (i = 0; i < 8; i++) { a = i * 0.785; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.4, 0, 6.3); g.fill(); }
    g.fillStyle = "#fff"; for (i = 0; i < 8; i++) { a = i * 0.785; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.4 - 0.8, 0, 6.3); g.fill(); } g.fillStyle = INK; g.beginPath(); g.arc(x, y, r * 0.52, 0, 6.3); g.fill(); g.fillStyle = "#ffd21c"; g.beginPath(); g.arc(x, y, r * 0.52 - 0.8, 0, 6.3); g.fill();
    if (r > 5) { g.fillStyle = INK; g.fillRect(x - r * 0.22, y - r * 0.24, r * 0.13, r * 0.28); g.fillRect(x + r * 0.1, y - r * 0.24, r * 0.13, r * 0.28); g.strokeStyle = INK; g.lineWidth = Math.max(0.6, r * 0.09); g.beginPath(); g.arc(x, y + r * 0.06, r * 0.24, 0.3, 2.84); g.stroke(); } g.restore();
  }
  function coin(x, y, s, on) { if (!DK.artc("red", x, y, s, { a: on === false ? 0.3 : 1 })) { DS.g.fillStyle = "#e83020"; DS.g.beginPath(); DS.g.ellipse(x, y, 6 * s, 7 * s, 0, 0, 6.3); DS.g.fill(); } }
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function dig(s, x, y, z, c, a) { var g = DS.g; g.save(); g.font = "900 " + z + "px 'Hiragino Maru Gothic ProN','Arial Rounded MT Bold','Noto Sans',sans-serif"; g.textBaseline = "alphabetic"; g.textAlign = a || "left"; g.lineJoin = "round"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); g.restore(); }
  function points(V) { return Math.min(30, V.star / 10 | 0) + Math.min(20, V.red) + Math.min(5, V.flower) * 10; }

  function hud(V) {
    var g = DS.g, i, inn = YL.inside(V); board(2, 1, 316, 22, "#fffaf0");
    if (!inn) { txt("ヨッシーアイランド", 12, 6, 12, "#2c8a3c"); txt("コースに 入ると 地図が ひらきます", 308, 7, 10, INK, "right", 180); return; }
    dig(name(V.level), 9, 18, 14, "#2c9a3c"); var t = DK.t("fl", 12), k = t >= 0 ? 1 + Math.sin(t * 9) * 0.25 : 1;
    DK.star(57, 12, 6.4, INK); DK.star(57, 12, 5, "#ffd21c"); dig(Math.min(30, V.star / 10 | 0), 66, 17, 11, "#c07800"); coin(100, 11.6, 0.8); dig(V.red + "/20", 109, 17, 11, "#d02818");
    for (i = 0; i < 5; i++) blossom(163 + i * 15, 12, 7 * (i === V.flower - 1 ? k : 1), i < V.flower); var p = points(V); DK.well(243, 7, 38, 9, "#e8d8b0", 4); g.fillStyle = p >= 100 ? "#f05a78" : "#4cb850"; DK.rr(g, 244, 8, Math.max(2, 36 * p / 100), 7, 3); g.fill(); dig(String(p), 312, 18, 13, p >= 100 ? "#e03060" : "#2c9a3c", "right");
  }

  // ---- 1．コース ----
  function sky(x, y, w, h) { var g = DS.g; g.fillStyle = DK.grad(g, 0, y, 0, y + h, ["#a8dcf0", "#e4f4ec", "#fdf6dc"]); g.fillRect(x, y, w, h); }
  function alive(r, m) { return (m.k === "red" || m.k === "flower" || m.k === "cflower") ? !YL.got(r, m) : true; }
  function drawMark(m, x, y, s, small) {
    var g = DS.g, q = DK.pulse(22);
    if (m.k === "red") { if (!save.glass) return; if (small) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 2.7, 0, 6.3); g.fill(); g.fillStyle = "#e42818"; g.beginPath(); g.arc(x, y, 1.9, 0, 6.3); g.fill(); } else { g.fillStyle = "rgba(255,70,50," + (0.25 + q * 0.3) + ")"; g.beginPath(); g.arc(x, y, 14 * s + 2, 0, 6.3); g.fill(); coin(x, y, s < 0.6 ? 0.75 : 1); } }
    else if (m.k === "flower" || m.k === "cflower") { if (m.k === "cflower" && !small) { DK.artc("cloud", x, y + 7, s < 0.6 ? 0.75 : 1); } blossom(x, y - (m.k === "cflower" && !small ? 5 : 0), small ? 4.4 : 9 + q * 1.4, true); }
    else if (m.k === "ring") { g.strokeStyle = "#fff"; g.lineWidth = small ? 2.6 : 4; g.beginPath(); g.arc(x, y, small ? 3 : 10, 0, 6.3); g.stroke(); g.strokeStyle = "#f8a800"; g.lineWidth = small ? 1.4 : 2; g.beginPath(); g.arc(x, y, small ? 3 : 10, 0, 6.3); g.stroke(); if (!small) DK.glint(x + 7, y - 7, 5 * q + 1, "#fff"); }
    else if (m.k === "goal") { var z = small ? 0.62 : 1; DK.rr(g, x - 17 * z, y - 7 * z, 34 * z, 13 * z, 4 * z); g.fillStyle = INK; g.fill(); DK.rr(g, x - 16 * z, y - 6 * z, 32 * z, 11 * z, 3 * z); g.fillStyle = "#ff9428"; g.fill(); DS.sys("GOAL", x, y - 4.6 * z, 9 * z, "#fff", "center"); }
    else if (m.k === "door" || m.k === "lock" || m.k === "boss") { var d = small ? 0.5 : 1; g.fillStyle = "#fff"; DK.rr(g, x - 5.6 * d, y - 8.6 * d, 11.2 * d, 15 * d, 5 * d); g.fill(); g.fillStyle = m.k === "boss" ? "#d83020" : m.k === "lock" ? "#f0a820" : "#3878d0"; DK.rr(g, x - 4.4 * d, y - 7.4 * d, 8.8 * d, 13 * d, 4 * d); g.fill(); if (!small) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x + (m.k === "lock" ? 0 : 2), y, 1.4, 0, 6.3); g.fill(); if (m.k === "lock") g.fillRect(x - 0.7, y, 1.4, 4); } }
    else if (!small) { DK.artc("cloud", x, y, s < 0.6 ? 0.75 : 1); if (m.k === "star") DK.star(x + 6, y - 6, 4.5, "#ffd21c"); }
  }
  function marks(C, r, x, y, w, h, s, ox, oy, small) {
    var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); r.marks.forEach(function (m) { if (!alive(r, m)) return; var a = x + (m.x * 16 + 8 - C.x0 - ox) * s, b = y + (m.y * 16 + 8 - C.y0 - oy) * s; if (a > x - 12 && a < x + w + 12 && b > y - 12 && b < y + h + 12) drawMark(m, a, b, s, small); });
    save.mark.forEach(function (m, i) { if (!m || m.l !== DS.V.level || m.a !== C.a) return; var a = x + (m.x * 16 + 8 - C.x0 - ox) * s, b = y + (m.y * 16 + 16 - C.y0 - oy) * s; ribbon(a, b, small ? 0.6 : 1, i); }); g.restore();
  }
  function ribbon(x, y, z, i) { var g = DS.g; g.fillStyle = INK; g.fillRect(x - 0.7, y - 14 * z, 1.4, 14 * z); g.fillStyle = ["#ff6a8a", "#48b0f0", "#9ad040"][i]; g.beginPath(); g.moveTo(x, y - 14 * z); g.lineTo(x + 11 * z, y - 14 * z); g.lineTo(x + 8 * z, y - 10.5 * z); g.lineTo(x + 11 * z, y - 7 * z); g.lineTo(x, y - 7 * z); g.fill(); }
  function me(x, y, r) { var g = DS.g, q = DK.pulse(14); g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.arc(x, y, r + q * 2, 0, 6.3); g.stroke(); g.strokeStyle = "#20a040"; g.lineWidth = 1.8; g.stroke(); }
  function nearest(V, C, r) {
    var best = null; r.marks.forEach(function (m) { if (!alive(r, m)) return; var f = m.k === "flower" || m.k === "cflower"; if (!f && !(m.k === "red" && save.glass)) return; var dx = m.x * 16 - V.x, dy = m.y * 16 - V.y, d = Math.sqrt(dx * dx + dy * dy); if (!best || (f ? d : d + 60) < best.v) best = { v: f ? d : d + 60, d: d, dx: dx, dy: dy, f: f }; }); return best;
  }
  function wait(x, y, w, h) { var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); sky(x, y, w, h); g.fillStyle = "#8cc860"; for (var i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + i * 66 + 6, y + h, 50, 26 + (i % 3) * 16, 0, 3.14, 6.28); g.fill(); } ["eggG", "eggY", "eggR"].forEach(function (n, k) { DK.artc(n, x + w / 2 - 34 + k * 34, y + h / 2 + 18 - Math.abs(Math.sin(DS.tick / 9 + k)) * 9, 1.6667); }); DK.txt(YL.inside(DS.V) ? "地図を えがいています…" : "コースに 入ると 地図が ひらきます", x + w / 2, y + h / 2 - 22, 13, INK, "center", "#fff", 3); g.restore(); }
  function buttons() { ["ぜんたい", "ひろく", "ちかく"].forEach(function (s, i) { DK.btn("zoom:" + i, 4 + i * 44, 25, 42, 15, s, zoom === i, { c: "#fff4dc", c2: "#f0d8a8", ink: INK, on: "#7cd060", on2: "#48a840", inkOn: "#fff", line: INK, z: 9.5 }); }); DK.btn("glass", 236, 25, 80, 15, save.glass ? "赤コイン みえる" : "赤コイン ひみつ", save.glass, { c: "#fff4dc", c2: "#f0d8a8", ink: INK, on: "#ff9080", on2: "#e85848", inkOn: "#fff", line: INK, z: 9 }); }
  function foot(V, C, r) {      // いちばん近いさがしもの
    var g = DS.g, n = nearest(V, C, r); board(3, 194, 314, 19, msgT > 0 ? "#ffe890" : "#fffaf0"); if (msgT > 0) { txt(msg, 160, 198, 11, "#b03010", "center", 296); return; }
    if (!n) { txt("この へやには もう 目じるしが ないよ", 160, 198, 11, "#2c8a3c", "center", 290); return; }
    if (n.f) blossom(16, 203.5, 7, true); else coin(16, 203.5, 0.8); txt(n.f ? "いちばん 近い お花" : "いちばん 近い 赤コイン", 29, 198, 10.5, INK, "left", 120); g.save(); g.translate(166, 203.5); g.rotate(Math.atan2(n.dy, n.dx)); g.fillStyle = "#e85030"; g.beginPath(); g.moveTo(9, 0); g.lineTo(0, -6); g.lineTo(0, -2.4); g.lineTo(-8, -2.4); g.lineTo(-8, 2.4); g.lineTo(0, 2.4); g.lineTo(0, 6); g.fill(); g.restore(); txt("あと " + Math.round(n.d / 16) + " マス", 182, 198, 10.5, "#b03010", "left", 60);
    var q = YL.left(r); blossom(256, 203.5, 5.6, true); txt("×" + q.flower, 264, 198.5, 10.5); if (save.glass) { coin(287, 203.5, 0.6667); txt("×" + q.red, 294, 198.5, 10.5); }
  }
  function drawCourse(V) {
    var C = YL.room, r = C && YL.find(C.a); paper(); buttons(); if (!C || !C.ready || !r || !YL.inside(V)) { hud(V); DS.rect(2, 41, 316, 171, INK); wait(3, 42, 314, 169); if (msgT > 0) { board(20, 188, 280, 19, "#ffe890"); txt(msg, 160, 192, 11, "#b03010", "center", 264); } return; }
    var g = DS.g, X = 3, Y = 42, W = 314, H = 150, px = V.x - C.x0 + 8, py = V.y - C.y0 + 16; DS.rect(X - 1, Y - 1, W + 2, H + 2, INK);
    if (zoom === 0) {
      var L = layout(C, W, H), i; if (!whole || whole.c !== C || whole.ver !== C.ver) whole = { c: C, ver: C.ver, im: wholePic(C, L, W, H) }; g.imageSmoothingEnabled = true; g.drawImage(whole.im, X, Y, W, H);
      for (i = 0; i < L.r; i++) { var q = L.pos(i); marks(C, r, X + q[0], Y + q[1], q[2], q[3], L.s, q[4], q[5], true); var a = X + q[0] + (px - q[4]) * L.s, b = Y + q[1] + (py - q[5]) * L.s; if (px >= q[4] && px < q[4] + L.per) me(a, Math.max(Y + q[1] + 3, Math.min(Y + q[1] + q[3] - 3, b)), 4); }
    } else {
      var s = zoom === 2 ? 0.75 : 0.5, vw = W / s, vh = H / s, tx = Math.max(0, Math.min(C.w - vw, px - vw * 0.42)), ty = Math.max(0, Math.min(C.h - vh, py - vh * 0.6)); if (C.w < vw) tx = (C.w - vw) / 2; if (C.h < vh) ty = (C.h - vh) / 2; if (camX === null || Math.abs(camX - tx) > 500 || Math.abs(camY - ty) > 400) { camX = tx; camY = ty; } camX += (tx - camX) * 0.4; camY += (ty - camY) * 0.3; var ox = Math.round(camX * 3) / 3, oy = Math.round(camY * 3) / 3;
      sky(X, Y, W, H); YL.draw(X, Y, W, H, s, ox, oy, true); marks(C, r, X, Y, W, H, s, ox, oy); g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1; g.setLineDash([4, 3]); g.strokeRect(X + (V.cx - C.x0 - ox) * s, Y + (V.cy - C.y0 - oy) * s, 256 * s, 224 * s); g.restore();
    }
    DS.hit("zoom", X, Y, W, H); hud(V); foot(V, C, r);
  }
  function layout(C, W, H) {      // 横に長い部屋は折り返して，いちばん大きく描ける段数を選ぶ．段ごとに，何も無い上下は省く
    var best = null, r, n = C.w / 256; for (r = 1; r <= 6; r++) {
      var pn = Math.ceil(n / r), rows = [], sum = 0, i; for (i = 0; i * pn < n; i++) { var lo = 99, hi = -1; C.list.forEach(function (e) { var ex = (e[0] & 15) - C.x0 / 256, ey = (e[0] >> 4) - C.y0 / 256; if (ex >= i * pn && ex < (i + 1) * pn) { lo = Math.min(lo, ey); hi = Math.max(hi, ey + 1); } }); if (hi < 0) { lo = 0; hi = 1; } rows.push([lo * 256, (hi - lo) * 256]); sum += (hi - lo) * 256; }
      var s = Math.min((W - 4) / pn / 256, (H - 3 * (rows.length + 1)) / sum); if (!best || s > best.s * 1.02) best = { r: rows.length, s: s, per: pn * 256, rows: rows, sum: sum }; }
    var gap = (H - best.sum * best.s) / (best.r + 1), at = gap, ps = best.rows.map(function (q, i) { var o = [(W - best.per * best.s) / 2, at, Math.min(best.per, C.w - i * best.per) * best.s, q[1] * best.s, i * best.per, q[0]]; at += q[1] * best.s + gap; return o; }); best.pos = function (i) { return ps[i]; }; return best;
  }
  function wholePic(C, L, W, H) {
    var c = DK.mk(W * 3, H * 3), g = c.getContext("2d"), i, k; g.scale(3, 3); g.fillStyle = "#e8d4a4"; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = true; if ("imageSmoothingQuality" in g) g.imageSmoothingQuality = "high";
    for (i = 0; i < L.r; i++) { var q = L.pos(i); g.fillStyle = "#d8c498"; g.fillRect(q[0], q[1], q[2], q[3]); C.list.forEach(function (e) { var ex = (e[0] & 15) * 256 - C.x0 - q[4], ey = (e[0] >> 4) * 256 - C.y0 - q[5]; if (ex < 0 || ex >= L.per) return; g.fillStyle = "#cdeaf2"; g.fillRect(q[0] + ex * L.s - 0.2, q[1] + ey * L.s - 0.2, 256 * L.s + 0.4, 256 * L.s + 0.4); }); g.save(); g.beginPath(); g.rect(q[0], q[1], q[2], q[3]); g.clip(); g.drawImage(C.c, q[0] - q[4] * L.s, q[1] - q[5] * L.s, C.w * L.s, C.h * L.s); g.restore(); g.strokeStyle = INK; g.lineWidth = 0.8; g.strokeRect(q[0], q[1], q[2], q[3]); } return c;
  }

  // ---- 2．へや ----
  function roomName(r, short) { return r.n === 0 ? (short ? "はじまり" : "はじまりの へや") : r.marks.some(function (m) { return m.k === "goal"; }) ? (short ? "ゴール" : "ゴールの へや") : "へや " + (r.n + 1); }
  function drawRooms(V) {
    var g = DS.g, R = YL.rooms, i, inn = YL.inside(V); paper(); hud(V); if (!inn || !R.length) { wait(3, 42, 314, 169); return; }
    txt("へやごとの のこり（てきが かくしている 分は のぞく）", 160, 26, 10.5, INK, "center", 300); var n = Math.min(9, R.length), col = n <= 4 ? 2 : 3, row = Math.ceil(n / col), w = (314 - (col - 1) * 5) / col, h = Math.min(82, (172 - (row - 1) * 5) / row);
    for (i = 0; i < n; i++) {
      var r = R[i], x = 3 + (i % col) * (w + 5), y = 40 + (i / col | 0) * (h + 5), here = YL.room && YL.room.a === r.a, q = YL.left(r), th = h - 21; board(x, y, w, h, here ? "#fff0a8" : "#fffaf0", here ? "#48a840" : "#d89a5a"); var pw = Math.min(w - 10, th * 3);
      if (r.thumb) { g.save(); sky(x + 5, y + 17, w - 10, th); g.beginPath(); g.rect(x + 5, y + 17, w - 10, th); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(r.thumb, x + w / 2 - pw / 2, y + 17 + (th - pw / 3) / 2, pw, pw / 3); g.restore(); }
      else { g.fillStyle = "#e6d6b0"; DK.rr(g, x + 5, y + 17, w - 10, th, 3); g.fill(); g.fillStyle = "#c8b080"; DK.rr(g, x + w / 2 - 7, y + 17 + th / 2 - 9, 14, 19, 7); g.fill(); g.fillStyle = "#8a6a3a"; DS.sys("?", x + w / 2, y + 17 + th / 2 - 6, 12, "#8a6a3a", "center"); }
      txt(roomName(r, col === 3), x + 6, y + 4.5, 9.5, here ? "#2c8a3c" : INK, "left", w - 62); if (here) me(x + w - 8, y + h - 10, 3);
      var sx = x + w - 54; if (q.flower) { blossom(sx + 5, y + 9.5, 5, true); txt("×" + q.flower, sx + 12, y + 4.5, 9.5); } if (q.red && save.glass) { coin(sx + 31, y + 9.5, 0.5833); txt("×" + q.red, sx + 37, y + 4.5, 9.5, INK, "left", 16); } if (!q.flower && !(q.red && save.glass)) txt("なし", x + w - 8, y + 4.5, 9.5, "#a08860", "right");
    }
    if (msgT > 0) { board(20, 190, 280, 19, "#ffe890"); txt(msg, 160, 194, 11, "#b03010", "center", 264); }
  }

  // ---- 3．おたすけ ----
  function eggArt(id) { return { 0x22: "eggB", 0x23: "eggR", 0x24: "eggY", 0x25: "eggG", 0x27: "key" }[id] || "eggG"; }
  function row(e, x, y, hop) { for (var i = 0; i < 6; i++) { var cx = x + i * 21, g = DS.g; g.fillStyle = "rgba(74,44,24,.16)"; g.beginPath(); g.ellipse(cx, y + 11, 8, 2.6, 0, 0, 6.3); g.fill(); if (e[i]) DK.artc(eggArt(e[i]), cx, y + 1 - (hop ? Math.abs(Math.sin(DS.tick / 7 + i * 0.9)) * 3 : 0), 1.1667); } }
  var pics = {};
  function drawHelp(V) {
    var g = DS.g, i, e = V.mode === 0x0F ? current(V) : []; paper(); hud(V); board(3, 26, 192, 88, "#fffaf0", "#7cc060"); txt("たまごの 休みどころ", 12, 31, 11, "#2c8a3c", "left", 120);
    txt("つれている", 12, 49, 9, "#8a5a30", "left", 40); row(e, 68, 56, true); txt("休んでいる", 12, 86, 9, "#8a5a30", "left", 40); row(save.eggs, 68, 91, false); DK.btn("egg", 132, 67, 56, 16, "いれかえる", false, { c: "#8cd868", c2: "#4cae44", ink: "#fff", line: INK, z: 10 }); txt("へやに 入りなおします", 60, 70, 8.5, "#a08050", "left", 70);
    board(199, 26, 118, 88, "#fffaf0", "#f0b830"); txt("スターの ちょきん", 208, 31, 11, "#b87000", "left", 100); var t = DK.t("bank", 10); DK.star(229, 66, 17 + (t >= 0 ? Math.sin(t * 6) * 3 : 0), INK, DS.tick / 60); DK.star(229, 66, 14.6 + (t >= 0 ? Math.sin(t * 6) * 3 : 0), "#ffd21c", DS.tick / 60); dig("×" + save.bank, 252, 73, 19, "#c07800");
    DK.btn("dep", 205, 90, 51, 17, "10こ あずける", false, { c: "#fff0c0", c2: "#f0d080", ink: INK, line: INK, z: 9 }); DK.btn("draw", 260, 90, 51, 17, "10こ もらう", save.bank >= 10, { c: "#eadfc4", c2: "#d8c8a0", ink: "#9a8460", on: "#ffd850", on2: "#f0a820", inkOn: INK, line: INK, z: 9 });
    board(3, 118, 314, 74, "#fffaf0", "#f08aa0"); txt("しおり", 12, 122, 11, "#c83860"); txt("はさんだ 所から また はじめられる（おなじ コースの中だけ）", 52, 123.5, 9, "#8a5a30", "left", 258);
    for (i = 0; i < 3; i++) {
      var m = save.mark[i], x = 9 + i * 102, y = 137; DK.rr(g, x, y, 98, 49, 5); g.fillStyle = m ? INK : "#efe0bc"; g.fill(); DS.hit("mark:" + i, x, y, 98, 49);
      if (m) { var p = pics[m.im]; if (!p) { p = pics[m.im] = new Image(); p.src = m.im; } g.save(); DK.rr(g, x + 1.4, y + 1.4, 95.2, 46.2, 4); g.clip(); if (p.width) { g.imageSmoothingEnabled = true; g.drawImage(p, x + 1.4, y + 1.4, 95.2, 46.2); } if (m.l !== V.level || !YL.inside(V)) { g.fillStyle = "rgba(251,243,220,.62)"; g.fillRect(x, y, 98, 49); } g.restore(); ribbon(x + 7, y + 17, 1, i); dig(name(m.l), x + 22, y + 16, 12, INK); g.fillStyle = INK; g.beginPath(); g.arc(x + 88, y + 10, 7.4, 0, 6.3); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + 85, y + 7); g.lineTo(x + 91, y + 13); g.moveTo(x + 91, y + 7); g.lineTo(x + 85, y + 13); g.stroke(); DS.hit("del:" + i, x + 78, y, 20, 21); }
      else { ribbon(x + 22, y + 32, 1.2, i); txt("いまの 所に はさむ", x + 40, y + 19, 9, "#8a5a30", "left", 54); }
    }
    board(3, 194, 314, 19, msgT > 0 ? "#ffe890" : "#fffaf0"); txt(msgT > 0 ? msg : "ボタンを 押したときだけ はたらきます", 160, 198, msgT > 0 ? 11 : 10, msgT > 0 ? "#b03010" : "#8a5a30", "center", 296);
  }

  // ---- 4．てんすう ----
  function drawScore(V) {
    var g = DS.g, S = YL.score, w, n, sum = 0, full = 0; paper(); board(3, 3, 314, 208, "#fffaf0", "#d89a5a"); txt("コースごとの さいこう てんすう", 14, 9, 12, "#2c8a3c", "left", 190);
    for (n = 0; n < 9; n++) txt(n === 8 ? "EX" : String(n + 1), 58 + n * 28, 27, 9.5, "#a08050", "center");
    for (w = 0; w < 6; w++) { var y = 39 + w * 27, col = ["#58b848", "#e88838", "#7858c0", "#3c98d8", "#48a8a0", "#c84858"][w]; g.fillStyle = col; DK.rr(g, 11, y + 1, 27, 22, 5); g.fill(); dig(String(w + 1), 24.5, y + 17, 14, col, "center");
      for (n = 0; n < 9; n++) { var l = w * 12 + n, p = S ? S[l] & 127 : 0, x = 45 + n * 28, here = YL.inside(V) && V.level === l; if (p > 100) p = 0; if (n < 8) { sum += p; if (p === 100) full++; } g.fillStyle = here ? "#ffe45c" : p ? "#fff" : "#f1e4c4"; DK.rr(g, x, y, 26, 24, 5); g.fill(); g.strokeStyle = here ? "#e07020" : "#d8bc88"; g.lineWidth = here ? 1.8 : 0.8; g.stroke(); if (p === 100) blossom(x + 13, y + 12, 11, true); else if (p) { dig(String(p), x + 13, y + 15, 11.5, p >= 80 ? "#e05020" : INK, "center"); g.fillStyle = "#e8d8b0"; g.fillRect(x + 4, y + 18, 18, 2.4); g.fillStyle = col; g.fillRect(x + 4, y + 18, 18 * p / 100, 2.4); } else txt("・", x + 13, y + 6, 9, "#c8b088", "center"); } }
    txt("ごうけい", 206, 10, 10, "#8a5a30", "left", 44); dig(String(sum), 252, 20, 13, "#e05020"); blossom(290, 15, 6.5, true); txt("×" + full, 299, 10, 10.5);
  }

  DS.dbg = function () { var C = YL.room, r = C && YL.find(C.a); return { mode: DS.V.mode, room: C ? [C.a, C.w, C.h, C.ready] : null, rooms: YL.rooms.map(function (q) { var l = YL.left(q); return [q.a, l.flower, l.red]; }), done: YL.rooms.done, eggs: save.eggs, bank: save.bank, mark: save.mark.map(function (m) { return m && [m.l, m.a, m.x, m.y]; }), msg: msg, marks: r && r.marks.length }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["mode", "level", "page", "x", "y", "air", "pst", "form", "frz1", "frz2", "onback", "msg", "pause", "cx", "cy", "coins", "lives", "red", "star", "flower", "sprlo", "sprhi", "eggs", "e0", "e1", "e2", "e3", "e4", "e5"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); YL.init(); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; YL.step(); [drawCourse, drawRooms, drawHelp, drawScore][tab](V); DK.tabs(TABS, tab, { bg: "#4a2c18", on: "#fff6d8", on2: "#ffe49a", off: "#58b050", off2: "#38843c", inkOn: "#2c7a34", inkOff: "#f4ffe8", line: "#2c1808", z: 12.5 }); },
    tap: function (id) {
      if (!id) return; var V = DS.V, n = +id.slice(id.indexOf(":") + 1); if (id.indexOf("tab:") === 0) { tab = n; camX = null; } else if (id === "zoom") { zoom = (zoom + 1) % 3; camX = null; } else if (id.indexOf("zoom:") === 0) { zoom = n; camX = null; } else if (id === "glass") { save.glass = save.glass ? 0 : 1; persist(); }
      else if (id === "egg") swapEggs(V); else if (id === "dep") bank(V, 1); else if (id === "draw") bank(V, -1); else if (id.indexOf("mark:") === 0) mark(V, n); else if (id.indexOf("del:") === 0) { save.mark[n] = null; persist(); say("しおりを はずした"); }
    }
  });
})();
