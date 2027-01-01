/* クロノ・トリガー：ちず（場所の全体図と宝）・なかま（連携技と手当て）・たたかい（敵の HP，弱点，持ち物／敵の図鑑）・ねんぴょう（時代ごとの冒険の記録）．中身は live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var TABS = ["ちず", "なかま", "たたかい", "ねんぴょう"], EL = ["天", "冥", "水", "火"], ELC = ["#f8d838", "#b070e8", "#58b8f8", "#f86838"];
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", peek = false, sel = -1, page = 0, back = -1, msg = "", msgT = 0, view = null, dirty = 0, prev = null, foe0 = {};
  var save = Object.assign({ names: {}, place: 0, world: 0, eras: {}, log: [], dex: {}, pics: {}, signs: {}, heals: 0 }, DS.load("chrono_ds", {})), imgs = {}, signs = {};
  function keep() { dirty = 20; }
  function flush() { DS.save("chrono_ds", save); }
  function say(s, t) { msg = s; msgT = t || 60; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.pics).forEach(function (k) { toImg(save.pics[k], function (i) { imgs[k] = i; }); }); Object.keys(save.signs).forEach(function (k) { toImg(save.signs[k], function (i) { signs[k] = i; }); });
  LV.onpic = function (id, c) { imgs[id] = c; try { save.pics[id] = c.toDataURL(); } catch (e) {} keep(); };
  LV.onsign = function (e, c) { signs[e] = c; try { var u = c.toDataURL(); if (save.signs[e] !== u) { save.signs[e] = u; keep(); } } catch (x) {} };
  // 年表に書く．同じことは1度だけ
  function note(o) { var k = [o.k, o.w, o.n, o.c].join(); if (save.log.some(function (q) { return [q.k, q.w, q.n, q.c].join() === k; })) return; o.p = LV.party.map(function (m) { return m.c; }); o.lv = LV.party[0] ? LV.party[0].lv : 0; save.log.push(o); if (save.log.length > 150) save.log.shift(); page = 0; keep(); }

  // ---- 値が届いたとき：出来事を拾う ----
  var stay = 0, lastLoc = -1;
  function update(V, first) {
    LV.tick(V, first); if (first) { prev = null; foe0 = {}; stay = 0; }
    if (dirty && --dirty === 0) flush(); if (!LV.on(V)) return;
    if (V.loc !== lastLoc) { lastLoc = V.loc; stay = 0; view = null; } else stay++;
    if (V.loc >= 0x1F0 && stay === 12) { save.world = V.loc - 0x1F0; if (!save.eras[save.world]) { save.eras[save.world] = 1; note({ k: "era", w: save.world }); } keep(); }
    if (V.loc >= 0x1F0) { if (LV.exits.length) LV.exits.forEach(function (e) { save.names[e.to] = e.n; }); save.place = 0; }
    else if (stay === 12) { if (V.ret >= 0x1F0 && V.ret < 0x1F8) save.world = V.ret - 0x1F0; var n = save.names[V.loc]; if (n) { save.place = n; if (LV.place(n).length) note({ k: "go", w: save.world, n: n }); } }
    // 仲間とレベル
    if (LV.party.length && LV.names) { var now = {}; LV.party.concat(LV.rest).forEach(function (m) { now[m.c] = m; }); if (prev) Object.keys(now).forEach(function (c) { if (!prev[c]) note({ k: "join", w: save.world, c: +c }); }); prev = now; }
    // 戦い：始まったら画面を切りかえ，終わったら戻す
    if (V.btl === 1) { if (back < 0 && LV.foes.length) { back = tab; tab = 2; sel = -1; } LV.foes.forEach(function (f) { if (f.hp && f.mhp) { if (!foe0[f.slot] || foe0[f.slot].id !== f.id) { foe0[f.slot] = { id: f.id, down: false }; var d = save.dex[f.id] || (save.dex[f.id] = { n: 0, w: save.world }); d.m = 1; keep(); } } else if (foe0[f.slot] && !foe0[f.slot].down && foe0[f.slot].id === f.id) { foe0[f.slot].down = true; save.dex[f.id].n++; keep(); var q = LV.info(f.id); if (q && q.hp >= 500 && q.tp >= 5) note({ k: "beat", w: save.world, n: f.id }); } }); }
    else if (back >= 0) { tab = back; back = -1; foe0 = {}; } else foe0 = {};
  }

  // ---- 部品 ----
  function win(x, y, w, h, o) {      // ゲームの枠に似せた，みがいた石の板
    o = o || {}; DK.card(x, y, w, h, { c: o.c || "#66727e", c2: o.c2 || "#141a20", r: 2, line: "#0a0c10", key: "w" + (o.key || ""), more: function (g) { var R = DK.rnd(w * 7 + h); for (var i = 0; i < w * h / 26; i++) { g.globalAlpha = R() * 0.1; g.fillStyle = i & 1 ? "#fff" : "#000"; g.fillRect(R() * w, R() * h, R() * 5 + 1, 0.6); } g.globalAlpha = 1; g.strokeStyle = "#c4ccd4"; g.lineWidth = 1.3; g.strokeRect(1.6, 1.6, w - 3.2, h - 3.2); g.strokeStyle = "#20282f"; g.lineWidth = 0.7; g.strokeRect(2.8, 2.8, w - 5.6, h - 5.6); } });
  }
  function ground() {      // 地：時計の文字盤
    DK.put("clock", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.rad(g, 160, 110, 10, 220, ["#1c3440", "#0c1a24", "#04070b"]); g.fillRect(0, 0, w, h); g.translate(160, 116); g.strokeStyle = "#d8b060"; g.fillStyle = "#d8b060"; var i, N = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      g.globalAlpha = 0.16; [148, 144, 112, 108, 50].forEach(function (r, k) { g.lineWidth = k & 1 ? 0.6 : 1.6; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.stroke(); }); for (i = 0; i < 60; i++) { var a = i * 0.10472; g.lineWidth = i % 5 ? 0.6 : 1.8; g.beginPath(); g.moveTo(Math.sin(a) * 108, Math.cos(a) * 108); g.lineTo(Math.sin(a) * (i % 5 ? 104 : 100), Math.cos(a) * (i % 5 ? 104 : 100)); g.stroke(); }
      g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 22px serif"; for (i = 0; i < 12; i++) { g.save(); g.rotate(i * 0.5236); g.fillText(N[i], 0, -128); g.restore(); }
    });
  }
  function face(c, x, y, z, o) { o = o || {}; var f = LV.face(c), g = DS.g; if (!f) return; g.save(); g.imageSmoothingEnabled = z % 48 !== 0; if (o.a) g.globalAlpha = o.a; g.drawImage(f, x, y, z, z); g.restore(); g.strokeStyle = o.line || "#c8b070"; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, z - 1, z - 1); }
  function plate(e, x, y, s) {      // 時代の札．まだ見ていなければ「？」
    var g = DS.g, im = signs[e]; s = s || 1; if (im && im.width) { g.save(); g.imageSmoothingEnabled = false; g.drawImage(im, x, y, im.width * s, im.height * s); g.restore(); return; }
    if (e === 0 && LV.ready) { g.fillStyle = "#101810"; g.fillRect(x, y + s, 50 * s, 13 * s); g.fillStyle = "#6c7458"; g.fillRect(x + s, y + 2 * s, 48 * s, 11 * s); DK.fitx("A.D.1000", x + 25 * s, y + 2.8 * s, 9 * s, "#101810", "center", 44 * s, true); return; }
    g.fillStyle = "#101810"; g.fillRect(x, y + s, 36 * s, 13 * s); g.fillStyle = "#6c7458"; g.fillRect(x + s, y + 2 * s, 34 * s, 11 * s); DK.fitx("？", x + 18 * s, y + 2.2 * s, 9 * s, "#101810", "center", 30 * s, true);
  }
  function chestIcon(x, y, s) { var g = DS.g, k = s / 10; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = "#201004"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = "#f8c838"; g.fillRect(-6, -5, 12, 4); g.fillStyle = "#c07818"; g.fillRect(-6, 0, 12, 5); g.fillStyle = "#fff4b0"; g.fillRect(-6, -5, 12, 1.2); g.fillStyle = "#201004"; g.fillRect(-1.6, -2, 3.2, 4); g.fillStyle = "#fff"; g.fillRect(-0.8, -1, 1.6, 2); g.restore(); }
  function head(V) {
    win(3, 2, 314, 20, { key: "h" }); plate(save.world, 8, 4); var n = V.loc >= 0x1F0 ? [] : LV.place(save.place); if (n.length) LV.t(n, 62, 6, "#ffffff", { max: 150 }); else DK.fitx(V.loc >= 0x1F0 ? "世界を 歩いている" : "建物・ダンジョンの中", 62, 6, 11, "#fff", "left", 150, true);
    if (V.loc < 0x1F0) { var all = LV.chests.length, left = LV.chests.filter(function (c) { return !LV.opened(c); }).length; if (all) { chestIcon(232, 12, 8); DK.fitx(left ? "宝 のこり " + left : "宝は ぜんぶ 取った", 242, 6.5, 10.5, left ? "#ffe070" : "#a8d8b0", "left", 70, true); } else DK.fitx("この部屋に 宝箱は ない", 311, 7, 9.5, "#b8c4cc", "right", 96); }
    else { DK.num(gold(V), 298, 8, 1, "#ffe8a0", { al: "right" }); DS.sys("G", 309, 7, 10, "#ffe8a0", "right"); }
  }
  function gold(V) { return V.gold + V.goldh * 65536; }

  // ---- 1．ちず ----
  function drawMap(V) {
    if (!LV.map && !LV.field(V) || LV.fallen) { title(LV.fallen ? "ここまでの 冒険は 年表に のこっています" : ""); return; } ground(); head(V); var g = DS.g, M = LV.map, X = 4, Y = 25, W = 312, H = 186; win(X - 1, Y - 1, W + 2, H + 2, { key: "m" });
    if (!M) { DK.txt(LV.nomap === true ? "いちど 場所を 出入りすると 地図が 出ます" : LV.nomap || stay > 50 ? "この場面には 地図が ありません" : "地図を 書きうつしています…", 160, 108, 12, "#fff", "center", "#101820", 3); return; }
    X += 3; Y += 3; W -= 6; H -= 6; var fit = Math.min(W / M.w, H / M.h, 1.3333), s = near ? Math.max(fit, M.world ? 0.5 : 0.6667) : fit, me = M.world ? { x: V.px * 8 + 4, y: V.py * 8 + 6 } : LV.me ? { x: LV.me.x - M.x0 * 16, y: LV.me.y - M.y0 * 16 } : null;
    var vw = W / s, vh = H / s, tx = me ? me.x - vw / 2 : (M.w - vw) / 2, ty = me ? me.y - vh / 2 : (M.h - vh) / 2; tx = M.w <= vw ? (M.w - vw) / 2 : Math.max(0, Math.min(M.w - vw, tx)); ty = M.h <= vh ? (M.h - vh) / 2 : Math.max(0, Math.min(M.h - vh, ty));
    if (!view || view.m !== M || view.s !== s) view = { m: M, s: s, x: tx, y: ty }; view.x += (tx - view.x) * 0.35; view.y += (ty - view.y) * 0.35; var ox = Math.round(view.x * s * 3) / 3, oy = Math.round(view.y * s * 3) / 3, b = M.back;
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); g.fillStyle = "rgb(" + (b & 255) + "," + (b >> 8 & 255) + "," + (b >> 16 & 255) + ")"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = s < 1; g.drawImage(M.c, X - ox, Y - oy, M.w * s, M.h * s);
    var q = DK.pulse(18), P = function (x, y) { return [X + x * s - ox, Y + y * s - oy]; };
    if (M.world) near3(V, M, P); else {
      LV.mons.forEach(function (m) { var p = P(m.x - M.x0 * 16, m.y - M.y0 * 16 - 6); g.fillStyle = "#200408"; g.beginPath(); g.moveTo(p[0], p[1] - 5.5); g.lineTo(p[0] + 5.5, p[1]); g.lineTo(p[0], p[1] + 5.5); g.lineTo(p[0] - 5.5, p[1]); g.fill(); g.fillStyle = q > 0.5 ? "#ff5040" : "#c02020"; g.beginPath(); g.moveTo(p[0], p[1] - 4); g.lineTo(p[0] + 4, p[1]); g.lineTo(p[0], p[1] + 4); g.lineTo(p[0] - 4, p[1]); g.fill(); });
      LV.chests.forEach(function (c, i) { if (LV.opened(c)) return; var p = P((c.x - M.x0) * 16 + 8, (c.y - M.y0) * 16 + 8); if (p[0] < X || p[0] > X + W || p[1] < Y || p[1] > Y + H) return; g.strokeStyle = "rgba(255,240,140," + (0.35 + q * 0.6) + ")"; g.lineWidth = 1.4; g.beginPath(); g.arc(p[0], p[1], 9 + q * 2, 0, 6.3); g.stroke(); chestIcon(p[0], p[1], 9); });
      if (peek) LV.chests.forEach(function (c) { if (LV.opened(c)) return; var p = P((c.x - M.x0) * 16 + 8, (c.y - M.y0) * 16 + 8); if (p[0] < X || p[0] > X + W || p[1] < Y || p[1] > Y + H) return; var n = c.gold ? null : LV.item(c.item), w = n ? Math.min(76, n.length * 8 + 8) : 44, lx = Math.max(X + 1, Math.min(X + W - w - 1, p[0] - w / 2)), ly = p[1] > Y + 26 ? p[1] - 24 : p[1] + 11; g.fillStyle = "rgba(10,14,20,.88)"; DK.rr(g, lx, ly, w, 12, 3); g.fill(); g.strokeStyle = "#e8c860"; g.lineWidth = 0.7; g.stroke(); if (n) LV.t(n, lx + w / 2, ly + 2, "#fff4c0", { s: 0.6667, a: "center", max: w - 5 }); else DK.num(c.gold + "", lx + w / 2, ly + 2, 1, "#ffe070", { al: "center" });  });
    }
    if (me && LV.party[0]) pin(P(me.x, me.y), LV.party[0].c, q); g.restore();
    DK.btn("near", 262, 192, 50, 16, near ? "ぜんたい" : "ちかく", false, { c: "#48586a", c2: "#1c2630", ink: "#fff", z: 10 });
    if (!M.world && LV.chests.some(function (c) { return !LV.opened(c); })) DK.btn("peek", 206, 192, 52, 16, peek ? "かくす" : "中みを見る", peek, { c: "#7c5c20", c2: "#40280c", ink: "#ffe8a0", z: 10 });
    if (!M.world && LV.mons.length) { g.fillStyle = "rgba(10,14,20,.8)"; DK.rr(g, 9, 193, 94, 14, 3); g.fill(); g.fillStyle = "#ff5040"; g.beginPath(); g.moveTo(17, 196); g.lineTo(21, 200); g.lineTo(17, 204); g.lineTo(13, 200); g.fill(); DK.fitx("かくれている敵も " + LV.mons.length + " 体", 24, 195, 9.5, "#ffd8d0", "left", 77); }
  }
  function pin(p, c, q) { var g = DS.g, x = p[0], y = p[1]; g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, 5 + q * 2, 2.6 + q, 0, 0, 6.3); g.stroke(); g.strokeStyle = "#e83018"; g.lineWidth = 1.2; g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 7); g.lineTo(x + 4, y - 7); g.fill(); g.fillRect(x - 9, y - 24, 18, 18); var f = LV.face(c); if (f) { g.imageSmoothingEnabled = true; g.drawImage(f, x - 8, y - 23, 16, 16); } }
  function near3(V, M, P) {      // 近くの場所の名前と向き（いま行ける所だけ）
    var g = DS.g, x = V.px / 2, y = V.py / 2, L = LV.exits.filter(function (e) { return LV.place(e.n).length && e.n < 0x5C; }).map(function (e) { return { e: e, d: Math.hypot(e.x + 0.5 - x, e.y + 1 - y) }; }).sort(function (a, b) { return a.d - b.d; }), used = {}, k = 0; if (!L.length) return;
    L = L.filter(function (q) { var t = LV.place(q.e.n).join(); if (used[t]) return false; used[t] = 1; return true; }).slice(0, 3); var bx = V.px * 8 * view.s - view.x * view.s < 130 ? 176 : 9; g.fillStyle = "rgba(12,18,26,.86)"; DK.rr(g, bx, 32, 134, 14 + L.length * 15, 4); g.fill(); g.strokeStyle = "#c8b070"; g.lineWidth = 0.8; g.stroke(); DK.fitx("ちかくの場所", bx + 6, 34.5, 9.5, "#e8d090", "left", 120, true);
    L.forEach(function (q) { var yy = 46 + k++ * 15, a = Math.atan2(q.e.y + 1 - y, q.e.x + 0.5 - x); g.save(); g.translate(bx + 12, yy + 6); if (q.d < 0.9) { g.fillStyle = "#ffe070"; g.beginPath(); g.arc(0, 0, 3.4, 0, 6.3); g.fill(); } else { g.rotate(a); g.fillStyle = "#ffe070"; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, -4.4); g.lineTo(-2, 0); g.lineTo(-4, 4.4); g.fill(); } g.restore(); LV.t(LV.place(q.e.n), bx + 22, yy, "#ffffff", { max: 106 }); });
  }

  // ---- 2．なかま ----
  function bar(x, y, w, v, m, c, c2) { var g = DS.g; DK.well(x, y, w, 6, "#05080c", 2); var r = m ? Math.max(0, Math.min(1, v / m)) : 0; if (r > 0) { g.fillStyle = DK.grad(g, 0, y, 0, y + 6, [c, c2]); g.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * r), 4); } }
  function member(m, x, y, w) {
    win(x, y, w, 88, { key: "p" }); face(m.c, x + 5, y + 5, 48); LV.t(LV.who(m.c), x + 57, y + 6, "#fff", { max: w - 62, s: w > 110 ? 1 : 0.8333 }); DS.sys("LV", x + 57, y + 20, 9, "#a8d0e0"); DK.num(m.lv, x + 70, y + 20.5, 1, "w");
    DS.sys("つぎ", x + 57, y + 32, 8, "#a8b4bc"); DK.num(m.lv < 99 ? m.next : 0, x + w - 5, y + 32.5, 1, "#c8e8b0", { al: "right" }); if (m.tech < 8) DS.sys("技", x + 57, y + 43, 8.5, "#a8b4bc"); if (m.tech >= 8) DK.fitx("技 きわめた", x + w - 5, y + 43, 9, "#ffe070", "right", 42, true); else DK.num(m.tp, x + w - 5, y + 43.5, 1, "#ffe070", { al: "right" });
    [["HP", m.hp, m.mhp, m.hp * 4 < m.mhp ? "#ff8060" : "#a8f078", m.hp * 4 < m.mhp ? "#c02010" : "#38a030"], ["MP", m.mp, m.mmp, "#90d8ff", "#2870c8"]].forEach(function (q, i) { var yy = y + 57 + i * 14; DS.sys(q[0], x + 6, yy, 8, "#a8d0e0"); bar(x + 18, yy + 2, w - 78, q[1], q[2], q[3], q[4]); DK.num(q[1] + "/" + q[2], x + w - 5, yy + 1, 1, "w", { al: "right" }); });
  }
  function drawParty(V) {
    ground(); var g = DS.g, P = LV.party, w = 103, i, ids = P.map(function (m) { return m.c; }); P.forEach(function (m, i) { member(m, 3 + i * 105.6, 3, w); });
    for (i = P.length; i < 3; i++) { win(3 + i * 105.6, 3, w, 88, { c: "#38424c", c2: "#0c1014", key: "e" }); var r = LV.rest[i - P.length]; if (r) { face(r.c, 32 + i * 105.6, 14, 48, { a: 0.6 }); DK.fitx("ひかえ", 54 + i * 105.6, 68, 10, "#a8b4bc", "center", 90); } else DK.fitx("‥‥", 54 + i * 105.6, 40, 12, "#5c6872", "center", 80); }
    // 手当て
    var need = P.some(function (m) { return m.hp < m.mhp; }), n = stock(), can = healOk(V) && need && n[0] + n[1] + n[2] > 0; win(3, 94, 314, 23, { key: "k" }); DK.btn("heal", 7, 97, 92, 17, "てあて する", can && DS.tick & 8, { c: can ? "#2c7c50" : "#3c464e", c2: can ? "#10482c" : "#20282e", ink: can ? "#e8ffe8" : "#90a0a8", on: "#48b078", on2: "#187040", inkOn: "#fff", z: 11 });
    if (msgT > 0) DK.fitx(msg, 105, 100.5, 11, "#ffe070", "left", 206, true); else [189, 190, 191].forEach(function (t, k) { var x = 106 + k * 70; LV.t(LV.item(t), x, 99, n[k] ? "#e0e8ec" : "#66727c", { s: 0.6667, max: 50 }); DK.num("" + n[k], x + 66, 101, 1, n[k] ? "#ffe8a0" : "#66727c", { al: "right" }); });
    combos(ids);
  }
  function combos(ids) {
    var g = DS.g, C = LV.combos(ids), Y = 120, i; win(3, Y, 314, 92, { key: "c" });
    if (ids.length < 2) {      // ひとり旅：自分の技の列
      var m = LV.party[0]; if (!m) return; DK.fitx("おぼえた技", 11, Y + 5, 10.5, "#e8d090", "left", 140, true); DK.fitx("仲間がふえると，ここに 連携技が ならびます", 310, Y + 6, 9, "#a8b4bc", "right", 200);
      for (i = 0; i < 8; i++) { var x = 11 + (i % 2) * 152, y = Y + 21 + (i >> 1) * 17, ok = i < m.tech; DK.well(x, y, 146, 14, ok ? "#243848" : "#11161c", 3); if (ok) LV.t(LV.tech(m.c * 8 + 1 + i), x + 8, y + 1.6, "#fff", { s: 0.9167, max: 130 }); else DK.fitx(i === m.tech ? "つぎの技まで あと " + m.tp : "？", x + 8, y + 2.4, 9.5, i === m.tech ? "#ffe070" : "#56626c", "left", 130); }
      return;
    }
    var pairs = {}, tri = []; C.forEach(function (c) { if (c.who.length === 3) tri.push(c); else (pairs[c.group] = pairs[c.group] || []).push(c); }); var ks = Object.keys(pairs), cw = 104;
    ks.forEach(function (k, n) { var x = 7 + n * cw, L = pairs[k]; L[0].who.forEach(function (c, j) { face(c, x + 2 + j * 19, Y + 5, 17); }); DK.fitx(L.filter(function (c) { return c.got; }).length + " / 3", x + 97, Y + 9, 10, "#e8d090", "right", 40, true); L.forEach(function (c, r) { chip(c, x, Y + 25 + r * 16, 99); }); });
    if (!ks.length) DK.fitx("この組み合わせの 連携技は ありません", 160, Y + 40, 11, "#a8b4bc", "center", 280); if (tri.length) { DK.fitx("3人技", 11, Y + 76, 9.5, "#e8d090", "left", 30, true); tri.slice(0, 2).forEach(function (c, i) { chip(c, 44 + i * 135, Y + 73.6, 130, true); }); } else if (ids.length > 2 && ks.length) DK.fitx("この3人の 3人技は ありません", 160, Y + 76, 9.5, "#7c8890", "center", 280);
  }
  function chip(c, x, y, w, wide) {      // 覚えていれば名前，まだなら「だれの 何番目の技が要るか」
    DK.well(x, y, w, 14, c.got ? "#4c3c10" : "#11161c", 3); if (c.got) { LV.t(LV.tech(c.tech), x + w / 2, y + 1.6, "#ffe88c", { s: 0.9167, a: "center", max: w - 8 }); return; }
    var n = c.need.length, q = (w - 6) / n; c.need.forEach(function (t, i) { var who = (t - 1) >> 3, k = (t - 1 & 7) + 1, m = LV.party.filter(function (p) { return p.c === who; })[0], ok = m && m.tech >= k, X = x + 4 + i * q; face(who, X, y + 1.5, 11, { a: ok ? 1 : 0.55, line: ok ? "#70c850" : "#56626c" }); DK.fitx(ok ? "OK" : "あと" + (k - (m ? m.tech : 0)), X + 13, y + 2.4, 9, ok ? "#90e070" : "#a8b4bc", "left", q - 15, ok); });
  }
  function stock() { var b = LV.bag, o = [0, 0, 0]; if (b) for (var i = 0; i < 256; i++) if (b[i] >= 0xBD && b[i] <= 0xBF) o[b[i] - 0xBD] += b[256 + i]; return o; }
  function healOk(V) { return LV.on(V) && V.btl !== 1 && (V.loc >= 0x1F0 ? V.loc < 0x1F8 : LV.field(V)); }
  function heal(V) {
    if (V.btl === 1) { say("戦いの中では つかえません"); return; } if (!healOk(V)) { say("歩けるときに さわってね"); return; }
    DS.read(0x7E2400, 0x200, function (bag) { DS.read(0x7E2600, 0x230, function (st) {
      if (!bag || !st || !healOk(DS.V)) { say("いまは つかえません"); return; } var HP = [50, 200, 500], used = 0, W = [], full = 0; LV.bag = bag;
      function take(k) { for (var i = 0; i < 256; i++) if (bag[i] === 0xBD + k && bag[256 + i]) { bag[256 + i]--; W.push([0x7E2500 + i, bag[256 + i]]); if (!bag[256 + i]) { bag[i] = 0; W.push([0x7E2400 + i, 0]); } used++; return true; } return false; }
      LV.party.forEach(function (m) { var o = m.c * 0x50, h = st[o + 3] | st[o + 4] << 8, x = st[o + 5] | st[o + 6] << 8, h0 = h; if (!h || !x || h > x) return; while (h < x) { var n = stock(), d = x - h, k = d >= 500 && n[2] ? 2 : d >= 200 && n[1] ? 1 : n[0] ? 0 : n[1] ? 1 : n[2] ? 2 : -1; if (k < 0) break; take(k); h = Math.min(x, h + HP[k]); } if (h !== h0) { W.push([0x7E2600 + o + 3, h & 255], [0x7E2600 + o + 4, h >> 8]); m.hp = h; full++; } });
      if (!used) { say(stock().some(function (n) { return n; }) ? "みんな 元気いっぱい！" : "ポーションを 持っていません"); return; } DS.writes(W); save.heals += used; keep(); DS.buzz(20); say("ポーションを " + used + "つ 使って 手当てした！", 90);
    }); });
  }

  // ---- 3．たたかい ----
  function elem(el, x, y, z, gap) { el.forEach(function (v, i) { var g = DS.g, X = x + i * (z + (gap || 2)), weak = v > 0 && v < 4, sip = v & 0x80, hard = !sip && v > 4; DK.rr(g, X, y, z, z, 2.5); g.fillStyle = weak ? ELC[i] : "#1a2028"; g.fill(); g.lineWidth = weak ? 1.2 : 0.6; g.strokeStyle = weak ? "#fff" : sip ? "#58e088" : "#48545e"; g.stroke(); DK.fitx(EL[i], X + z / 2, y + z / 2 - z * 0.4, z * 0.72, weak ? "#101010" : sip ? "#58e088" : hard ? "#56626c" : "#9caab4", "center", z, true); if (hard) { g.strokeStyle = "#7c8890"; g.lineWidth = 1; g.beginPath(); g.moveTo(X + 1.5, y + z - 1.5); g.lineTo(X + z - 1.5, y + 1.5); g.stroke(); } if (sip) DK.fitx("＋", X + z - 1.5, y - 2.6, 7, "#58e088", "center", 8, true); if (weak && DS.tick % 40 < 6) DK.glint(X + z - 2, y + 2, 5, "#fff"); }); }
  function mug(id, cx, by, w, h) { var im = imgs[id], g = DS.g; if (!im || !im.width) { DK.fitx("？", cx, by - h / 2 - 10, 20, "#56626c", "center", 30, true); return; } var s = Math.min(w / im.width, h / im.height, 2); s = s >= 1 ? Math.floor(s * 3) / 3 : s; g.save(); g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(cx, by - 1, Math.min(w, im.width * s) * 0.42, 3, 0, 0, 6.3); g.fill(); g.imageSmoothingEnabled = s < 1; g.drawImage(im, cx - im.width * s / 2, by - im.height * s, im.width * s, im.height * s); g.restore(); }
  function drawFight(V) {
    ground(); var g = DS.g, F = LV.foes.filter(function (f) { return f.mhp > 1 || LV.info(f.id).hp <= 1; }).filter(function (f) { return f.hp > 0; }), ayla = LV.party.some(function (m) { return m.c === 5; });
    if (V.btl !== 1) { drawDex(V); return; }
    if (!F.length) { win(40, 80, 240, 44); DK.fitx(LV.foes.length ? "勝った！" : "敵の ようすを 見ています…", 160, 94, 14, "#ffe070", "center", 220, true); strip(V); return; }
    var n = Math.min(8, F.length), one = n === 1, col = n <= 3 ? n : n === 4 ? 2 : Math.ceil(n / 2), rows = n <= 3 ? 1 : 2, w = (317 - 3 * (col - 1)) / col - 1, h = rows === 1 ? 178 : 88;
    F.slice(0, n).forEach(function (f, i) {
      var x = 2 + (i % col) * (w + 3), y = 3 + (i / col | 0) * (h + 3), q = LV.info(f.id), r = f.hp / Math.max(1, f.mhp), hc = r < 0.25 ? ["#ff9060", "#c02010"] : r < 0.55 ? ["#ffe070", "#c08010"] : ["#a8f078", "#38a030"]; win(x, y, w, h, { key: "f" });
      if (one) { mug(f.id, x + 82, y + 150, 140, 130); LV.t(LV.enemy(f.id), x + 160, y + 10, "#fff", { s: 1.3333, max: 148 }); DS.sys("LV " + f.lv, x + 160, y + 31, 11, "#a8d0e0"); DS.sys("HP", x + 160, y + 50, 10, "#a8d0e0"); DK.num(f.hp + "/" + f.mhp, x + w - 8, y + 49, 1.3333, "w", { al: "right" }); big(x + 160, y + 63, 146, r, hc); elem(f.el, x + 160, y + 78, 32, 5); goods(q, x + 160, y + 116, 146, ayla); }
      else if (rows === 1) { mug(f.id, x + w / 2, y + 82, w - 12, 72); LV.t(LV.enemy(f.id), x + w / 2, y + 87, "#fff", { a: "center", max: w - 10 }); DK.num(f.hp + "/" + f.mhp, x + w / 2, y + 102, 1, "w", { al: "center" }); big(x + 6, y + 112, w - 12, r, hc); var z = Math.min(22, (w - 20) / 4); elem(f.el, x + (w - z * 4 - 9) / 2, y + 124, z, 3); goods(q, x + 6, y + 150, w - 12, ayla, true); }
      else { mug(f.id, x + w * 0.27, y + 48, w * 0.44, 42); LV.t(LV.enemy(f.id), x + w / 2, y + 51, "#fff", { a: "center", max: w - 8, s: 0.8333 }); DK.num(f.hp, x + w - 6, y + 8, 1, "w", { al: "right" }); DK.num("/" + f.mhp, x + w - 6, y + 18, 1, "#a8b4bc", { al: "right" }); big(x + 5, y + 64, w - 10, r, hc); var z2 = Math.min(13, (w - 16) / 4); elem(f.el, x + (w - z2 * 4 - 6) / 2, y + 72, z2, 2); }
    });
    strip(V, F);
  }
  function big(x, y, w, r, c) { var g = DS.g; DK.well(x, y, w, 7, "#05080c", 2); if (r > 0) { g.fillStyle = DK.grad(g, 0, y, 0, y + 7, c); g.fillRect(x + 1, y + 1, Math.max(1, (w - 2) * Math.min(1, r)), 5); } }
  function goods(q, x, y, w, ayla, small) {
    var a = LV.item(q.drop), b = LV.item(q.charm), z = small ? 0.6667 : 0.8333, L = small ? 13 : 30; if (!small) { DK.fitx("たおすと 落とす物", x, y, 9, "#e8d090", "left", w); if (a.length) LV.t(a, x + 8, y + 11, "#fff", { s: z, max: w - 8 }); else DK.fitx("なし", x + 8, y + 11, 10, "#7c8890", "left", w - 8); DK.fitx("色じかけで 取れる物", x, y + L, 9, "#ffa8c0", "left", w); if (!ayla) DK.fitx("？ できる仲間が いない", x + 8, y + L + 11, 9.5, "#7c8890", "left", w - 8); else if (b.length) LV.t(b, x + 8, y + L + 11, "#ffd8e4", { s: z, max: w - 8 }); else DK.fitx("なし", x + 8, y + L + 11, 10, "#7c8890", "left", w - 8); return; }
    DK.fitx("落", x, y, 8.5, "#e8d090", "left", 10); if (a.length) LV.t(a, x + 11, y + 0.6, "#fff", { s: z, max: w - 12 }); else DS.sys("—", x + 11, y, 9, "#7c8890"); DK.fitx("色", x, y + L, 8.5, "#ffa8c0", "left", 10); if (ayla && b.length) LV.t(b, x + 11, y + L + 0.6, "#ffd8e4", { s: z, max: w - 12 }); else DS.sys(ayla ? "—" : "？", x + 11, y + L, 9, "#7c8890");
  }
  var INNATE = [0, 2, 3, -1, 2, -1, 1];      // クロノ＝天，マール・カエル＝水，ルッカ＝火，魔王＝冥
  function strip(V, F) {
    win(3, 184, 314, 27, { key: "s" }); if (!F) return; var best = null; F.forEach(function (f) { f.el.forEach(function (v, i) { if (v > 0 && v < 4 && (!best || v < best.v)) best = { v: v, i: i, f: f }; }); }); var sip = null; F.forEach(function (f) { f.el.forEach(function (v, i) { if (v & 0x80 && sip === null) sip = i; }); });
    if (best) { var who = LV.party.filter(function (m) { return INNATE[m.c] === best.i && m.hp > 0; })[0]; if (who) face(who.c, 9, 188, 19); DK.fitx(EL[best.i] + "の技が よくきく！（" + (Math.round(40 / best.v) / 10) + " 倍）", who ? 34 : 12, 187.5, 11, ELC[best.i], "left", 180, true); LV.t(LV.enemy(best.f.id), who ? 34 : 12, 200, "#c8d4dc", { s: 0.6667, max: 90 }); }
    else DK.fitx("弱点は ない．いつもの技で いこう", 12, 187.5, 10.5, "#c8d4dc", "left", 180);
    if (sip !== null) { DK.fitx(EL[sip] + "は 吸収される", 310, 187.5, 10, "#58e088", "right", 90, true); } DK.fitx("明るい＝弱点　＋＝吸収　／＝効きにくい", 310, 200, 7.8, "#8c98a0", "right", 140);
  }
  // ---- 敵の図鑑（戦っていないとき） ----
  function dexList() { return Object.keys(save.dex).map(Number).sort(function (a, b) { return a - b; }); }
  function drawDex(V) {
    var g = DS.g, L = dexList(), n = Math.max(1, Math.ceil(L.length / 12)), i; if (sel >= 0 && save.dex[sel]) { card(sel); return; } win(3, 3, 314, 20, { key: "dx" }); DK.fitx("敵の図鑑", 12, 7, 12, "#ffe8a0", "left", 80, true); DK.fitx(L.length + " 種類", 90, 8, 10.5, "#c8d4dc", "left", 60); if (n > 1) DK.fitx((dp % n + 1) + " / " + n + "　つぎへ", 310, 8, 10.5, "#c8d4dc", "right", 90); DS.hit("dexpage", 200, 3, 117, 20);
    if (!L.length) { win(30, 70, 260, 70); DK.wrap("戦った敵が ここに のこります．\n姿・HP・弱点・持ち物も 見られます．\n戦いが はじまると 敵のようすに かわります．", 42, 80, 238, 11, "#dce4e8", 17); return; }
    L.slice(dp % n * 12, dp % n * 12 + 12).forEach(function (id, k) { var x = 3 + (k % 4) * 79, y = 26 + (k / 4 | 0) * 62; win(x, y, 76, 60, { key: "dc" }); mug(id, x + 38, y + 43, 66, 38); LV.t(LV.enemy(id), x + 38, y + 46, "#fff", { s: 0.75, a: "center", max: 70 }); DS.hit("dex:" + id, x, y, 76, 60); });
  }
  var dp = 0;
  function card(id) {
    var q = LV.info(id), d = save.dex[id], ayla = LV.party.concat(LV.rest).some(function (m) { return m.c === 5; }); win(3, 3, 314, 208, { key: "cd" }); mug(id, 82, 160, 140, 140); LV.t(LV.enemy(id), 160, 14, "#fff", { s: 1.3333, max: 148 }); DS.sys("LV " + q.lv, 160, 36, 11, "#a8d0e0"); DS.sys("HP", 212, 36, 11, "#a8d0e0"); DK.num(q.hp, 306, 36, 1.3333, "w", { al: "right" }); elem(q.el, 160, 54, 32, 5); goods(q, 160, 94, 146, ayla);
    [["経験値", q.xp], ["お金", q.gold], ["技ポイント", q.tp]].forEach(function (r, i) { DK.fitx(r[0], 160, 158 + i * 13, 9.5, "#a8d0e0", "left", 60); DK.num(r[1], 306, 158.5 + i * 13, 1, "#ffe8a0", { al: "right" }); }); plate(d.w, 14, 12); DK.fitx("たおした数 " + d.n, 82, 172, 11, "#ffe070", "center", 130, true); DK.fitx("さわると もどる", 82, 192, 9.5, "#8c98a0", "center", 120); DS.hit("dexback", 0, 0, 320, 213);
  }

  // ---- 4．ねんぴょう ----
  var ORDER = [3, 4, 1, 0, 7, 2];      // 古い時代から
  function slotOf(w) { return w === 5 || w === 6 ? 4 : w; }
  function drawTime(V) {
    ground(); var g = DS.g, i, cur = slotOf(save.world); win(3, 3, 314, 50, { key: "t" }); g.fillStyle = "#c8a050"; g.fillRect(20, 33.4, 280, 1.4);
    ORDER.forEach(function (w, i) { var x = 34 + i * 50.4, on = !!(save.eras[w] || w === 4 && (save.eras[5] || save.eras[6])), me = w === cur; g.fillStyle = "#0a0e12"; g.beginPath(); g.arc(x, 34, 6.4, 0, 6.3); g.fill(); g.fillStyle = on ? "#f0c860" : "#3c4650"; g.beginPath(); g.arc(x, 34, 4.6, 0, 6.3); g.fill(); if (on) plate(w === 4 && !signs[4] ? (signs[5] ? 5 : 6) : w, x - 24, 11); else DK.fitx("？", x, 13, 11, "#66727c", "center", 20, true);
      if (me) { var a = Math.sin(DS.tick / 7) * 0.5; g.save(); g.translate(x, 34); g.rotate(a); g.strokeStyle = "#ffe8a0"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 12); g.stroke(); g.fillStyle = "#ffd050"; g.beginPath(); g.arc(0, 13, 3.4, 0, 6.3); g.fill(); g.restore(); } });
    var L = save.log.slice().reverse(), n = Math.max(1, Math.ceil(L.length / 6)); page = page % n; win(3, 56, 314, 155, { key: "l" }); if (!L.length) { DK.wrap("行った場所，仲間になった人，たおした強敵が\n時代の札といっしょに 書きとめられます．", 20, 100, 280, 11.5, "#dce4e8", 18); return; }
    L.slice(page * 6, page * 6 + 6).forEach(function (e, k) {
      var y = 60 + k * 23; if (k) { g.fillStyle = "rgba(200,210,220,.18)"; g.fillRect(10, y, 300, 0.7); } plate(e.w, 9, y + 4); var x = 66, w = 0;
      if (e.k === "era") DK.fitx("この時代の 土を ふんだ", x, y + 6, 11, "#ffe8a0", "left", 180, true); else if (e.k === "go") { w = LV.t(LV.place(e.n), x, y + 6, "#fff", { max: 130 }); DK.fitx("へ 入った", x + w + 5, y + 6.5, 10, "#a8b4bc", "left", 60); }
      else if (e.k === "join") { face(e.c, x, y + 2.5, 19); w = LV.t(LV.who(e.c), x + 25, y + 6, "#a8f0c0", { max: 80 }); DK.fitx("が 仲間になった！", x + w + 30, y + 6.5, 10.5, "#a8f0c0", "left", 110, true); }
      else if (e.k === "beat") { if (imgs[e.n]) mug(e.n, x + 12, y + 22, 24, 19); w = LV.t(LV.enemy(e.n), x + 28, y + 6, "#ffb090", { max: 90 }); DK.fitx("を たおした！", x + w + 33, y + 6.5, 10.5, "#ffb090", "left", 90, true); }
      (e.p || []).forEach(function (c, j) { face(c, 254 + j * 17, y + 4, 15); }); DK.num(e.lv, 250, y + 8, 1, "#a8d0e0", { al: "right" }); DS.sys("LV", 235 - (e.lv > 9 ? 8 : 0), y + 8, 8, "#a8d0e0", "right");
    });
    if (n > 1) { DK.fitx((page + 1) + " / " + n + "　さわると つぎ", 160, 199, 9, "#a8b4bc", "center", 200); DS.hit("page", 3, 56, 314, 155); }
  }

  function title(s) {
    ground(); var g = DS.g, a = Math.sin(DS.tick / 11) * 0.42; g.save(); g.translate(160, 4); g.rotate(a); g.strokeStyle = "#a87820"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 112); g.stroke(); g.fillStyle = DK.rad(g, -6, 122, 2, 30, ["#fff0a0", "#d89820", "#6c3c08"]); g.beginPath(); g.arc(0, 130, 24, 0, 6.3); g.fill(); g.strokeStyle = "#5c3408"; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 130, 17, 0, 6.3); g.stroke(); g.restore();
    win(50, 172, 220, 32); DK.fitx(s || "冒険が はじまると ここに 地図が 出ます", 160, 182, 11, "#e8eef2", "center", 206);
  }
  DS.dbg = function () { return { tab: tab, party: LV.party, foes: LV.foes, map: LV.map && { w: LV.map.w, h: LV.map.h, loc: LV.map.loc }, me: LV.me, mons: LV.mons.length, exits: LV.exits.length, log: save.log, chests: LV.chests, on: LV.on(DS.V), bag: stock() }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { LV.loadTabs(); ["loc", "px", "py", "ret", "btl", "bgsc", "bright", "gold", "goldh"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("p0" in V)) V.p0 = V.p1 = V.p2 = 0x80; },
    update: update,
    closed: function () { flush(); },
    draw: function (g, V) { if (msgT > 0) msgT--; if (!LV.on(V)) { title(); return; } [drawMap, drawParty, drawFight, drawTime][tab](V); DK.tabs(TABS, tab, { bg: "#05080c", on: "#e8d8a0", on2: "#b89038", off: "#3c4a56", off2: "#1c242c", inkOn: "#2c1c04", inkOff: "#d0dce4", line: "#0a0c10", z: 12 }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); sel = -1; if (back >= 0) back = tab; } else if (id === "near") near = !near; else if (id === "peek") peek = !peek; else if (id === "heal") heal(DS.V); else if (id === "page") page++; else if (id === "dexpage") dp++; else if (id === "dexback") sel = -1; else if (id.indexOf("dex:") === 0) sel = +id.slice(4);
    }
  });
})();
