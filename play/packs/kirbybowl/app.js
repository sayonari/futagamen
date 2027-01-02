/* カービィボウル：コース（つないだ見とり図とねらいの線）・ねらい（真上から見た的の向き）・きろく（打数とトマトの棚）．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["コース", "ねらい", "きろく"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") !== "0", msg = "", msgT = 0, INK = "#3c2050", last = null, scan = null, page = 0, rest = null, roll = null, cupped = false, done = "", thumbs = {};
  var save = Object.assign({ best: {}, order: [], bank: 0 }, DS.load("kbowl_ds", {}));
  function keep() { DS.save("kbowl_ds", save); }
  function say(s, t) { msg = s; msgT = t || 55; }
  function record(sig, hole, n) {
    var b = save.best[sig], M = LV.lastMap && LV.lastMap.sig === sig ? LV.lastMap.m : null, im = b && b.im; if (M && M.tiles > 200) try { var w = M.x1 - M.x0, h = M.y1 - M.y0, z = Math.min(132 / w, 76 / h), c = DK.mk(w * z, h * z), g = c.getContext("2d"); g.fillStyle = "#7cb0f8"; g.fillRect(0, 0, 200, 200); g.drawImage(M.cv, M.x0 + LV.OX, M.y0 + LV.OY, w, h, 0, 0, w * z, h * z); im = c.toDataURL("image/jpeg", 0.7); } catch (e) {}
    if (!b) { save.order.push(sig); b = save.best[sig] = { h: hole, n: n, c: 0 }; } b.c++; b.im = im; delete thumbs[sig]; if (n < b.n || b.c === 1) { say(n === 1 ? "ホールインワン！" : n + "打で カップイン！ しんきろく！", 100); b.n = n; } else say(n + "打で カップイン！（最少 " + b.n + "打）", 90); keep();
  }

  // ---- コースを見わたす：Y を押しながら十字で，カメラを一周させる ----
  function startScan() { if (!LV.on) { say("ホールの中で さわってね"); return; } if (scan) { scan = null; say("見わたすのを やめた"); return; } if (cupped || rest === null || rest < 5) { say("玉が 止まってから さわってね"); return; } scan = { s: 0, still: 0, x: null, y: null, y0: 0, max: -1e9, t: 0, shot: DS.V.shot }; say("コースを 見わたすよ…", 40); }
  function stepScan(V) {
    if (!LV.on || V.shot !== scan.shot || scan.t++ > 420) { scan = null; return; } var c = LV.cam; if (!c) return; if (scan.x === c[0] && scan.y === c[1]) scan.still++; else scan.still = 0; scan.x = c[0]; scan.y = c[1]; var stop = scan.still >= 4, down = scan.s > 0 && scan.s % 2 === 0;
    if (scan.s === 0) { if (stop) next(); else DS.press("y up left", 9); } else if (down) { if (stop && c[1] <= scan.max + 8) { scan = null; say("見わたし おわり！", 50); return; } if (c[1] - scan.y0 >= 168 || stop) next(); else DS.press("y down", 9); } else if (stop) next(); else DS.press(scan.s % 4 === 1 ? "y right" : "y left", 9);
    function next() { var m = LV.map; if (m && scan.s > 2 && scan.s % 2 && m.tiles === scan.n && m.tiles > 600) { scan = null; say("見わたし おわり！", 50); return; } if (m && scan.s % 2 === 0) scan.n = m.tiles; scan.max = Math.max(scan.max, c[1]); scan.s++; scan.still = 0; scan.y0 = c[1]; }
  }
  function update(V, first) {
    LV.tick(V, first); if (first) { last = null; scan = null; rest = null; roll = null; return; } if (LV.on && LV.sig === LV.tableSig && LV.map) LV.lastMap = { sig: LV.sig, m: LV.map };
    if (LV.on) {
      if (last && last.on && last.fx === V.fx && last.fy === V.fy) rest = (rest || 0) + 1; else rest = 0; if (last && last.on && (last.fx !== V.fx || last.fy !== V.fy) && !scan) { if (!roll || roll.done) roll = { x: last.fx, y: last.fy, a: V.aim }; roll.done = false; } else if (roll && !roll.done && rest > 8) { roll.done = true; roll.d = Math.hypot(V.fx - roll.x, V.fy - roll.y) / 256; }
      cupped = done === LV.sig + ":" + V.shot || rest > 4 && LV.targets.some(function (t) { return t.k === "cup" && LV.dist(t) < 0.35; }); if (cupped && LV.sig === LV.tableSig && done !== LV.sig + ":" + V.shot) { done = LV.sig + ":" + V.shot; if (last && last.on) record(LV.sig, V.hole, V.shot); }
      last = { on: true, fx: V.fx, fy: V.fy, sig: LV.tableSig, hole: V.hole, shot: V.shot };
    } else if (last) last.on = false;
    if (scan) stepScan(V);
  }

  // ---- 絵の部品：遊園地の看板 ----
  function sky() { DK.put("sky", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#ffc0dc", "#ffe0ec"]); g.fillRect(0, 0, w, h); var R = DK.rnd(9), i; for (i = 0; i < 26; i++) { g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 1.2); g.globalAlpha = 0.55; g.fillStyle = i & 1 ? "#fff" : "#ff98c4"; var r = 7 + R() * 12; g.beginPath(); for (var k = 0; k < 10; k++) { var a = k * 0.628 - 1.571, q = k & 1 ? r * 0.5 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.restore(); } }); }
  function board(x, y, w, h, c, c2) { DK.card(x, y, w, h, { c: c || "#fffaf4", c2: c2 || "#fff0e0", r: 7, line: INK, lw: 1.6, key: "b" }); }
  function ball(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, -2, -2, 0.5, 7, ["#ffe0ec", "#ff80b0", "#d83c80"]); g.beginPath(); g.arc(0, 0, 5.6, 0, 6.3); g.fill(); g.restore(); }
  function mark(t, x, y, s, n) { var g = DS.g, q = DK.pulse(16); g.save(); g.translate(x, y); g.scale(s, s); if (t.k === "cup") { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, 0, 9, 5, 0, 0, 6.3); g.fill(); g.fillStyle = "#181028"; g.beginPath(); g.ellipse(0, 0, 7, 3.6, 0, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.fillRect(-0.9, -21, 1.8, 21); g.fillStyle = "#f03848"; g.beginPath(); g.moveTo(0.9, -21); g.lineTo(12 + q * 2, -16.5); g.lineTo(0.9, -12); g.fill(); } else { g.strokeStyle = "#fff"; g.lineWidth = 3.4; g.beginPath(); g.ellipse(0, 0, 10 + q * 2, 6 + q, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#f03848"; g.lineWidth = 1.8; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, -13, 6.6, 0, 6.3); g.fill(); g.fillStyle = "#f07020"; g.beginPath(); g.arc(0, -13, 5.4, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.font = "900 8px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n, 0, -12.6); g.textAlign = "left"; } g.restore(); }
  function tomato(x, y, s, on) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = INK; g.beginPath(); g.arc(0, 0.6, 6.4, 0, 6.3); g.fill(); g.fillStyle = on ? "#f03020" : "#e0c8c8"; g.beginPath(); g.arc(0, 0.6, 5.2, 0, 6.3); g.fill(); if (on) { g.fillStyle = "#fff"; g.font = "900 6.4px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("M", 0, 1.4); g.textAlign = "left"; } g.fillStyle = on ? "#38a030" : "#b8b0a8"; g.beginPath(); g.moveTo(-4, -4.4); g.lineTo(0, -7.6); g.lineTo(4, -4.4); g.lineTo(0, -3); g.fill(); g.restore(); }
  function hud(V) {
    board(2, 2, 316, 24, "#8c5cd0", "#5c34a0"); if (!LV.on) { DK.fitx("カービィボウル", 160, 7, 14, "#fff", "center", 200, true); return; } DK.fitx("ホール " + (V.hole + 1), 12, 7.5, 13, "#ffe880", "left", 62, true); DK.fitx(V.shot + " 打目", 82, 7.5, 13, "#fff", "left", 50, true); for (var i = 0; i < 4; i++) tomato(148 + i * 15, 14, 0.95, i < V.tom); var n = LV.targets.filter(function (t) { return t.k === "foe"; }).length, cup = LV.targets.some(function (t) { return t.k === "cup"; }); DK.fitx(cupped ? "カップイン！" : n ? "てき あと " + n : cup ? "カップを ねらおう！" : "", 310, 8, 12, n ? "#ffc890" : "#a0ffb0", "right", 96, true);
  }
  function banner(y) { var g = DS.g; DK.rr(g, 36, y, 248, 28, 14); g.fillStyle = INK; g.fill(); DK.rr(g, 38, y + 2, 244, 24, 12); g.fillStyle = "#ffe040"; g.fill(); DK.fitx(msg, 160, y + 6.5, 14, "#a01858", "center", 228, true); }
  function best(V) { var b = null; LV.targets.forEach(function (t, i) { var d = turn(V, t); if (!b || Math.abs(d) < Math.abs(b.d)) b = { t: t, i: i, d: d }; }); return b; }
  function turn(V, t) { var d = LV.angle(t) - V.aim; return ((d + 540) % 360) - 180; }

  // ---- 1．コース ----
  function drawCourse(V) {
    sky(); hud(V); var g = DS.g, M = LV.map, X = 4, Y = 30, W = 312, H = 160; if (!LV.on && !(LV.lastMap && LV.lastMap.m.tiles)) { board(24, 74, 272, 84); DK.fitx("ホールに 出ると 見とり図が できていくよ", 160, 90, 13, INK, "center", 244, true); ball(160, 130, 2); return; } if (!M) M = LV.lastMap && LV.lastMap.m; if (!M) { board(24, 84, 272, 60); DK.fitx("図を じゅんび しています…", 160, 106, 13, INK, "center", 244, true); return; }
    DK.rr(g, X - 2, Y - 2, W + 4, H + 4, 6); g.fillStyle = INK; g.fill(); g.save(); DK.rr(g, X, Y, W, H, 5); g.clip(); g.fillStyle = DK.grad(g, 0, Y, 0, Y + H, ["#4870e8", "#a8d0ff"]); g.fillRect(X, Y, W, H); var B = LV.ball || { px: 0, py: 0 }, s, ox, oy;
    if (whole) { var x0 = Math.min(M.x0, B.px - 90), x1 = Math.max(M.x1, B.px + 90), y0 = Math.min(M.y0, B.py - 70), y1 = Math.max(M.y1, B.py + 60); LV.targets.forEach(function (t) { x0 = Math.min(x0, t.px - 40); x1 = Math.max(x1, t.px + 40); y0 = Math.min(y0, t.py - 50); y1 = Math.max(y1, t.py + 30); }); s = Math.min(1, W / (x1 - x0), H / (y1 - y0)); ox = (x0 + x1) / 2 - W / s / 2; oy = (y0 + y1) / 2 - H / s / 2; } else { s = 0.72; ox = B.px - W / s / 2; oy = B.py - H / s / 2; }
    g.imageSmoothingEnabled = s < 1; g.drawImage(M.cv, X - (ox + LV.OX) * s, Y - (oy + LV.OY) * s, M.cv.width * s, M.cv.height * s); function P(px, py) { return [X + (px - ox) * s, Y + (py - oy) * s]; }
    if (LV.on && LV.ball) { var z = Math.max(0.55, Math.min(1, s * 1.5)), b = P(B.px, B.py), i; if (rest > 2 && !cupped) { var e = LV.line(V.aim, 9); e = P(e[0], e[1]); [[4, "rgba(60,20,80,.6)"], [2, "#ffe040"]].forEach(function (q) { g.strokeStyle = q[1]; g.lineWidth = q[0]; g.setLineDash([6, 4]); g.lineDashOffset = -(DS.tick * 1.5 % 10); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(e[0], e[1]); g.stroke(); }); g.setLineDash([]); } LV.targets.forEach(function (t, i) { var p = P(t.px, t.py); mark(t, p[0], p[1], z, i + 1); }); ball(b[0], b[1] - 3 * z, z); }
    g.restore(); DK.btn("whole", 256, 194, 58, 17, whole ? "ちかく" : "ぜんたい", false, { c: "#58a0f0", c2: "#2860b8", ink: "#fff", z: 10 }); DK.btn("scan", 6, 194, 92, 17, scan ? "見わたすのを やめる" : "コースを 見わたす", !!scan, { c: "#f070a8", c2: "#c03878", ink: "#fff", on: "#ffe060", on2: "#f0a820", inkOn: "#5c2800", z: 10 });
    if (LV.on && rest > 2 && !cupped) { var q = best(V); if (q) { DK.rr(g, 102, 194, 150, 17, 5); g.fillStyle = "rgba(255,255,255,.88)"; g.fill(); DK.fitx(hint(q), 177, 197, 10.5, Math.abs(q.d) < 2 ? "#18882c" : INK, "center", 144, true); } } if (msgT > 0) banner(96);
  }
  function hint(q) { var n = q.t.k === "cup" ? "カップ" : "てき" + (q.i + 1), d = Math.round(Math.abs(q.d)); return d < 2 ? n + "に まっすぐ！" : n + "まで " + (q.d > 0 ? "左へ " : "右へ ") + d + "度"; }

  // ---- 2．ねらい：真上から ----
  function drawAim(V) {
    sky(); hud(V); var g = DS.g, cx = 102, cy = 120, R = 86; board(6, 30, 192, 181, "#3c5ca8", "#24386c"); g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.clip(); var far = 4; LV.targets.forEach(function (t) { if (LV.ball) far = Math.max(far, LV.dist(t) + 0.8); }); var s = (R - 6) / far, B = LV.ball || { x: 0.5, y: 0.5 }, i, j; g.fillStyle = "#5870b8"; g.fillRect(cx - R, cy - R, R * 2, R * 2); g.translate(cx, cy); g.rotate(-Math.PI / 4);      // 上の画面と同じ向き：右下がマスの横（X），右上がマスの縦（Y）
    g.rotate(Math.PI / 2); for (i = -Math.ceil(far) - 1; i <= far + 1; i++) for (j = -Math.ceil(far) - 1; j <= far + 1; j++) { var bx = Math.floor(B.x) + i, by = Math.floor(B.y) + j; if ((bx + by) & 1) { g.fillStyle = "#e4e0c8"; g.fillRect((bx - B.x) * s, -(by + 1 - B.y) * s, s, s); } } g.restore();
    g.strokeStyle = "#ffd840"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, 6.3); g.stroke(); function pt(deg, r) { var a = (deg - 45) * Math.PI / 180; return [cx + Math.cos(a) * r, cy - Math.sin(a) * r]; }
    if (LV.on && LV.ball) {
      var e = pt(V.aim, R - 3); [[6, "rgba(40,10,60,.55)"], [3, "#ffe040"]].forEach(function (q) { g.strokeStyle = q[1]; g.lineWidth = q[0]; g.beginPath(); g.moveTo(cx, cy); g.lineTo(e[0], e[1]); g.stroke(); }); g.save(); g.translate(e[0], e[1]); g.rotate(-(V.aim - 45) * Math.PI / 180); g.fillStyle = "#ffe040"; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(5, 0); g.lineTo(-8, -7); g.lineTo(-8, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
      LV.targets.forEach(function (t, i) { var p = pt(LV.angle(t), LV.dist(t) * s), q = pt(LV.angle(t), R); g.fillStyle = "#fff"; g.beginPath(); g.arc(p[0], p[1], 9, 0, 6.3); g.fill(); g.fillStyle = t.k === "cup" ? "#181028" : "#f07020"; g.beginPath(); g.arc(p[0], p[1], 7.4, 0, 6.3); g.fill(); DK.fitx(t.k === "cup" ? "穴" : String(i + 1), p[0], p[1] - 5.4, 10, "#fff", "center", 14, true); g.fillStyle = "#ff5068"; g.beginPath(); g.arc(q[0], q[1], 3, 0, 6.3); g.fill(); }); ball(cx, cy, 1.1);
    } else DK.fitx("ホールの中で 向きが 出ます", cx, cy - 6, 11, "#fff", "center", 150, true);
    board(204, 30, 110, 181); DK.fitx("的の 向き", 259, 35, 11.5, "#a01858", "center", 96, true); var list = LV.on && LV.ball ? LV.targets.map(function (t, i) { return { t: t, i: i, d: turn(V, t), r: LV.dist(t) }; }).sort(function (a, b) { return a.r - b.r; }).slice(0, 5) : [];
    list.forEach(function (q, i) { var y = 52 + i * 23, ok = Math.abs(q.d) < 2; DK.rr(g, 209, y, 100, 21, 4); g.fillStyle = ok ? "#d0f4c8" : "rgba(140,90,200,.13)"; g.fill(); g.fillStyle = q.t.k === "cup" ? "#181028" : "#f07020"; g.beginPath(); g.arc(219, y + 10.5, 7, 0, 6.3); g.fill(); DK.fitx(q.t.k === "cup" ? "穴" : String(q.i + 1), 219, y + 5, 10, "#fff", "center", 13, true); DK.fitx(ok ? "まっすぐ！" : (q.d > 0 ? "左 " : "右 ") + Math.round(Math.abs(q.d)) + "度", 229, y + 2.5, 10.5, ok ? "#18882c" : INK, "left", 48, true); DK.fitx(q.r.toFixed(1) + "マス", 306, y + 9.5, 9, "#8c70a8", "right", 40, true); });
    if (!list.length) DK.fitx("—", 259, 90, 16, "#c0b0c8", "center", 60); DK.rr(g, 209, 170, 100, 36, 5); g.fillStyle = "#ffe8b8"; g.fill(); DK.fitx("さっきの 一打", 259, 173, 9.5, "#8c5818", "center", 90, true); DK.fitx(roll && roll.done && LV.on ? roll.d.toFixed(1) + " マス" : "—", 259, 185, 15, "#a04808", "center", 90, true); if (msgT > 0) banner(100);
  }

  // ---- 3．きろく ----
  function drawRecord(V) {
    sky(); hud(V); var g = DS.g, n = save.order.length, per = 6, pg = Math.max(1, Math.ceil(n / per)), i; page %= pg; board(4, 30, 312, 142); if (!n) DK.fitx("カップインすると，ホールの絵と 打数が ならびます", 160, 94, 12, "#8c5878", "center", 290, true);
    save.order.slice(page * per, page * per + per).forEach(function (k, i) { var b = save.best[k], x = 10 + (i % 3) * 101, y = 35 + (i / 3 | 0) * 66, im = thumbs[k]; DK.rr(g, x, y, 97, 62, 5); g.fillStyle = "#7cb0f8"; g.fill(); if (b.im && im === undefined) { thumbs[k] = null; var q = new Image(); q.onload = function () { thumbs[k] = q; }; q.src = b.im; } if (im && im.width) { var z = Math.min(97 / im.width, 62 / im.height); g.save(); DK.rr(g, x, y, 97, 62, 5); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, x + (97 - im.width * z) / 2, y + (62 - im.height * z) / 2, im.width * z, im.height * z); g.restore(); } g.strokeStyle = INK; g.lineWidth = 1.2; DK.rr(g, x, y, 97, 62, 5); g.stroke(); DK.tag("ホール " + (b.h + 1), x + 3, y + 3, { z: 8.5, bg: "#8c5cd0" }); DK.txt(b.n + "打", x + 93, y + 42, 15, "#ffe040", "right", INK, 3.4); });
    if (pg > 1) { DK.fitx((page + 1) + " / " + pg + "　さわると つぎ", 160, 161, 8.5, "#8c5878", "center", 160); DS.hit("page", 4, 30, 312, 142); }
    board(4, 175, 312, 36, "#fff0f0", "#ffd8d8"); DK.fitx("トマトの たな", 12, 180, 10.5, "#c02838", "left", 70, true); for (i = 0; i < 8; i++) tomato(18 + i * 13.4, 201, 0.86, i < save.bank); var on = LV.on && !cupped; DK.btn("tput", 130, 180, 88, 26, "しまう", on && V.tom > 1 && save.bank < 8, { c: "#c8b0b8", c2: "#a08890", ink: "#fff", on: "#58a0f0", on2: "#2860b8", inkOn: "#fff", z: 13 }); DK.btn("ttake", 222, 180, 88, 26, "もどす", on && V.tom < 4 && save.bank > 0, { c: "#c8b0b8", c2: "#a08890", ink: "#fff", on: "#f05060", on2: "#b81c30", inkOn: "#fff", z: 13 }); if (msgT > 0) banner(100);
  }
  function tom(V, put) { if (!LV.on || rest < 3 || cupped) { say("ホールの中で 玉が 止まってから さわってね"); return; } if (put && V.tom < 2) { say("さいごの 1つは しまえないよ"); return; } if (put && save.bank >= 8) { say("たなが いっぱい！"); return; } if (!put && !save.bank) { say("たなは からっぽだよ"); return; } if (!put && V.tom >= 4) { say("トマトは もう いっぱい"); return; } var v = V.tom + (put ? -1 : 1); DS.write(0x7ED7F2, v); V.tom = v; save.bank += put ? 1 : -1; keep(); DS.buzz(20); say(put ? "トマトを 1つ しまった！" : "トマトを 1つ もどした！"); }

  DS.dbg = function () { var M = LV.map; return { on: LV.on, sig: LV.sig, cam: LV.cam, ball: LV.ball, targets: LV.targets, map: M && [M.x0, M.y0, M.x1, M.y1, M.tiles], scan: scan, rest: rest, roll: roll, best: Object.keys(save.best).map(function (k) { return [k, save.best[k].h, save.best[k].n, (save.best[k].im || "").length]; }), bank: save.bank, tom: DS.V.tom, aim: DS.V.aim }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { "fx fy px py aim shot tom life hole bright sc sc2 h0 h1 v0 v1".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); "ty ox oy tx tz sf sk sx sy".split(" ").forEach(function (k) { if (!V[k]) V[k] = null; }); },
    update: update, closed: keep,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawCourse, drawAim, drawRecord][tab](V); DK.tabs(TABS, tab, { bg: "#5c34a0", on: "#fff8d0", on2: "#ffd860", off: "#f078b0", off2: "#c84088", inkOn: "#8c1858", inkOff: "#fff", line: INK, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "whole") whole = !whole; else if (id === "scan") startScan(); else if (id === "page") page++; else if (id === "tput") tom(DS.V, true); else if (id === "ttake") tom(DS.V, false); }
  });
})();
