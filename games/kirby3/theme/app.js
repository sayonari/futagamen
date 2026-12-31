/* 星のカービィ3：ちず（部屋の全体図・とびら・星）・のうりょく（カード）・おねがい（頼まれごとの絵日記）．絵は live.js が遊んでいるゲームから組み立てる */
(function () {
  "use strict";
  var TABS = ["ちず", "のうりょく", "おねがい"], tab = +(DS.q.get("tab") || 0), whole = DS.q.get("whole") === "1", foes = false, msg = "", msgT = 0, cam = null, last = null, mine = 0, INK = "#5c3c40", face = {}, ico = {}, pop = null;
  var AB = ["", "バーニング", "ストーン", "アイス", "ニードル", "クリーン", "パラソル", "スパーク", "カッター"], AC = ["", "#f04020", "#a07030", "#2888f0", "#404048", "#8890a0", "#f07898", "#f0a020", "#58b838"], LVN = ["グラスランド", "リップルフィールド", "サンドキャニオン", "クラウディパーク", "アイスバーグ"];
  var save = Object.assign({ cards: [0, 0, 0, 0, 0, 0, 0, 0, 0], face: {}, ico: {}, seen: {} }, DS.load("kirby3_ds", {}));
  function keep() { DS.save("kirby3_ds", save); }
  function say(s, t) { msg = s; msgT = t || 55; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.face).forEach(function (k) { toImg(save.face[k], function (i) { face[k] = i; }); }); Object.keys(save.ico).forEach(function (k) { toImg(save.ico[k], function (i) { ico[k] = i; }); });
  LV.onicon = function () { for (var k = 1; k < 9; k++) { ico[k] = LV.icon[k]; try { save.ico[k] = LV.icon[k].toDataURL(); } catch (e) {} } keep(); };
  LV.onface = function (w, c, seen) { var old = save.seen[w] || 0; if (c.n < old) return; face[w] = c; save.seen[w] = c.n; try { save.face[w] = c.toDataURL(); } catch (e) {} keep(); };

  function update(V, first) {
    LV.tick(V, first); var on = LV.stage(V); if (first || !on) { last = on ? { ab: V.ab } : null; mine = 0; return; }
    if (last && V.ab !== last.ab && V.ab > 0 && V.ab < 9) { if (mine === V.ab) mine = 0; else if (save.cards[V.ab] < 9) { save.cards[V.ab]++; keep(); pop = { a: V.ab, k: 0 }; say(AB[V.ab] + "の カードを もらった！"); } }
    last = { ab: V.ab };
  }
  function use(V, a) {
    if (!save.cards[a]) { say("まだ カードが ないよ．コピーすると もらえる"); return; } if (!LV.stage(V) || (V.bright & 143) !== 15 || !V.hp || V.hp > 40) { say("ステージの中で さわってね"); return; } if (V.ab === a) { say("もう その能力だよ"); return; }
    mine = a; save.cards[a]--; keep(); DS.writes([[0x40054AA, 0], [0x40039E0, 0], [0x40039DF, a], [0x40054A9, a]]); V.ab = a; last = { ab: a }; DS.buzz(35); pop = { a: a, k: 0, up: true }; say(AB[a] + "に なった！");
  }

  // ---- 絵の部品：クレヨンの画用紙 ----
  function paper(k, c, c2) { DK.put("pp" + k, 0, 0, 320, 240, function (g, w, h) { g.fillStyle = c; g.fillRect(0, 0, w, h); var R = DK.rnd(k * 7 + 3), i; g.lineCap = "round"; for (i = 0; i < 260; i++) { g.globalAlpha = 0.1 + R() * 0.16; g.strokeStyle = c2; g.lineWidth = 1.5 + R() * 2.5; var x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + R() * 20, y - 12 - R() * 10); g.stroke(); } g.globalAlpha = 1; for (i = 0; i < 900; i++) { g.fillStyle = i & 1 ? "rgba(255,255,255,.35)" : "rgba(120,80,60,.10)"; g.fillRect(R() * w, R() * h, 1, 1); } }); }
  function frame(x, y, w, h, c, key) { DK.card(x, y, w, h, { c: "#fffdf4", c2: "#fff6e0", r: 8, flat: false, key: "fr" + key + c, more: function (g, W, H) { var R = DK.rnd(W + H), i, k; g.strokeStyle = c; g.lineWidth = 1.6; g.lineJoin = "round"; for (k = 0; k < 3; k++) { g.globalAlpha = 0.55; g.beginPath(); for (i = 0; i <= 40; i++) { var t = i / 40 * 4, s = t % 1, q = t | 0, X = q === 0 ? s * W : q === 1 ? W : q === 2 ? (1 - s) * W : 0, Y = q === 0 ? 0 : q === 1 ? s * H : q === 2 ? H : (1 - s) * H; X = Math.max(3, Math.min(W - 3, X)) + R() * 1.6 - 0.8; Y = Math.max(3, Math.min(H - 3, Y)) + R() * 1.6 - 0.8; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.closePath(); g.stroke(); } g.globalAlpha = 1; } }); }
  function star(x, y, r, c) { DK.star(x, y, r + 1.3, INK); DK.star(x, y, r, c || "#ffd830"); }
  function door(x, y, s) { var g = DS.g, q = DK.pulse(18); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-6.6, 8); g.lineTo(-6.6, -2); g.arc(0, -2, 6.6, Math.PI, 0); g.lineTo(6.6, 8); g.fill(); g.fillStyle = "#2c2030"; g.beginPath(); g.moveTo(-5, 8); g.lineTo(-5, -2); g.arc(0, -2, 5, Math.PI, 0); g.lineTo(5, 8); g.fill(); g.restore(); star(x, y + 1 * s, (2.2 + q * 1.2) * s, "#ffe860"); }
  function gift(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 7.4, 0, 6.3); g.fill(); g.fillStyle = "#f05878"; g.beginPath(); g.arc(0, 0, 6.2, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.fillRect(-1.2, -4, 2.4, 8); g.fillRect(-4, -1.2, 8, 2.4); g.restore(); }
  function heart(x, y, s, c) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(0, 6.4); g.bezierCurveTo(-11, -1, -6, -8.6, 0, -3.6); g.bezierCurveTo(6, -8.6, 11, -1, 0, 6.4); g.fillStyle = c || "#f04870"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.stroke(); g.restore(); }
  function me(x, y, s) { var g = DS.g, b = Math.abs(Math.sin(DS.tick / 7)) * 2.4 * s; g.save(); g.translate(x, y - b); g.scale(s, s); g.fillStyle = "#fff"; g.beginPath(); g.arc(0, 0, 8, 0, 6.3); g.fill(); g.fillStyle = "#e03050"; g.beginPath(); g.ellipse(-3.4, 5.4, 3, 2, 0, 0, 6.3); g.ellipse(3.4, 5.4, 3, 2, 0, 0, 6.3); g.fill(); g.fillStyle = "#ffa8c0"; g.beginPath(); g.arc(0, 0, 6.2, 0, 6.3); g.fill(); g.fillStyle = "#301828"; g.beginPath(); g.ellipse(-1.8, -1.2, 0.9, 2, 0, 0, 6.3); g.ellipse(1.8, -1.2, 0.9, 2, 0, 0, 6.3); g.fill(); g.restore(); }
  function icon(a, x, y, s) { var g = DS.g, im = ico[a]; if (im && im.width) { g.save(); g.imageSmoothingEnabled = false; DK.rr(g, x - 15 * s, y - 11.5 * s, 30 * s, 23 * s, 4 * s); g.clip(); g.drawImage(im, x - 16 * s, y - 12 * s, 32 * s, 24 * s); g.restore(); } else { g.fillStyle = AC[a]; g.beginPath(); g.arc(x, y, 9 * s, 0, 6.3); g.fill(); } }
  function chip(a, x, y, s) { var g = DS.g, im = ico[a]; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = AC[a]; g.beginPath(); g.arc(0, 0, 8, 0, 6.3); g.fill(); g.beginPath(); g.arc(0, 0, 6.8, 0, 6.3); g.clip(); g.fillStyle = "#fffdf4"; g.fillRect(-7, -7, 14, 14); g.imageSmoothingEnabled = true; if (im && im.width) g.drawImage(im, -9.4, -7, 18.7, 14); else { g.fillStyle = AC[a]; g.beginPath(); g.arc(0, 0, 4, 0, 6.3); g.fill(); } g.restore(); }
  function hud(V) {
    var on = LV.stage(V), sel = LV.select(V); frame(2, 2, 316, 24, "#f08098", "h"); DK.fitx(on || sel ? "LEVEL " + (V.wld + 1) + (on && V.stg > 0 && V.stg < 7 ? " − " + V.stg : "") : "星のカービィ3", 12, 8, 12, "#c03860", "left", 84, true); if (!on) { DK.fitx("おねがいを きいて ハートスターを あつめよう", 306, 9, 10, "#805058", "right", 200, true); return; }
    var i, hp = Math.min(10, V.hp > 40 ? 0 : V.hp); for (i = 0; i < 5; i++) { var g = DS.g, x = 116 + i * 15; g.fillStyle = "rgba(160,110,70,.35)"; g.beginPath(); g.arc(x, 14, 5.8, 0, 6.3); g.fill(); if (hp > i * 2) { g.fillStyle = "#f8a020"; g.beginPath(); g.arc(x, 14, 5.8, hp === i * 2 + 1 ? 1.57 : 0, hp === i * 2 + 1 ? 4.71 : 6.3); g.fill(); } } me(206, 14, 0.85); DK.fitx("×" + Math.max(0, V.lives - 1), 216, 8, 12, "#c03860", "left", 26, true); if (V.ab && V.ab < 9) { icon(V.ab, 252, 14, 0.72); DK.fitx(AB[V.ab], 266, 8.6, 10.5, AC[V.ab], "left", 44, true); }
  }
  function banner(y) { var g = DS.g; DK.rr(g, 40, y, 240, 26, 13); g.fillStyle = "#fff"; g.fill(); DK.rr(g, 42, y + 2, 236, 22, 11); g.fillStyle = "#ff90a8"; g.fill(); DK.fitx(msg, 160, y + 6, 13, "#fff", "center", 220, true); }

  // ---- 1．ちず ----
  function marks(V, R, x, y, w, h, s, ox, oy, z, sm) {
    var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); R.items.forEach(function (o) { var X = x + (o.x - ox) * s, Y = y + (o.y - oy) * s; if (X < x - 9 || X > x + w + 9 || Y < y - 9 || Y > y + h + 9) return; if (o.k === "star") star(X, Y, 3.2 * z); else if (o.k === "item") gift(X, Y, z); else if (o.a > 0 && o.a < 9) chip(o.a, X, Y, z * (sm ? 0.8 : 1)); else if (foes && !sm) { g.fillStyle = "#fff"; g.beginPath(); g.arc(X, Y, 4 * z, 0, 6.3); g.fill(); g.fillStyle = "#8048b0"; g.beginPath(); g.arc(X, Y, 3 * z, 0, 6.3); g.fill(); } });
    R.doors.forEach(function (d) { door(x + (d.x - ox) * s, y + (d.y - oy) * s, z * 1.05); }); if (V.x > -900) me(Math.max(x + 6, Math.min(x + w - 6, x + (V.x - ox) * s)), Math.max(y + 9 * z, Math.min(y + h - 8 * z, y + (V.y - oy) * s)), z); g.restore();
  }
  function near(V, R, X, Y, W, H, s) {
    var vw = W / s, vh = H / s, tx = R.w < vw ? (R.w - vw) / 2 : Math.max(0, Math.min(R.w - vw, V.x - vw * 0.42)), ty = R.h < vh ? (R.h - vh) / 2 : Math.max(0, Math.min(R.h - vh, V.y - vh * 0.6)); if (!cam || cam.r !== R || Math.abs(cam.x - tx) > 500) cam = { r: R, x: tx, y: ty }; cam.x += (tx - cam.x) * 0.4; cam.y += (ty - cam.y) * 0.35; var ox = Math.round(cam.x * s * 3) / 3 / s, oy = Math.round(cam.y * s * 3) / 3 / s; edge(X, Y, W, H); LV.draw(X, Y, W, H, s, ox, oy); marks(V, R, X, Y, W, H, s, ox, oy, 1); return [ox, oy, vw, vh];
  }
  function edge(x, y, w, h) { var g = DS.g; DK.rr(g, x - 3, y - 3, w + 6, h + 6, 5); g.fillStyle = "#fff"; g.fill(); g.strokeStyle = "#f08098"; g.lineWidth = 1.2; g.stroke(); }
  function fold(V, R, X, Y, W, H) {
    var r, b = null, i, per, s; if (R.h > R.w * 1.2) { for (r = 1; r <= 6; r++) { per = Math.ceil(R.h / r / 16) * 16; s = Math.min(1, (W - 9 * (r - 1)) / r / R.w, H / per); if (!b || s > b.s) b = { r: r, s: s, per: per }; } var tw = b.r * R.w * b.s + 9 * (b.r - 1); for (i = 0; i < b.r; i++) if (i * b.per < R.h) strip(V, R, X + (W - tw) / 2 + i * (R.w * b.s + 9), Y, R.w * b.s, Math.min(b.per, R.h - i * b.per) * b.s, b.s, 0, i * b.per); return; }
    for (r = 1; r <= 7; r++) { per = Math.ceil(R.w / r / 16) * 16; s = Math.min(1, W / per, (H - 9 * (r - 1)) / r / R.h); if (!b || s > b.s + 0.0005) b = { r: r, s: s, per: per }; } var rh = R.h * b.s, gap = (H - b.r * rh) / (b.r + 1); for (i = 0; i < b.r; i++) if (i * b.per < R.w) strip(V, R, X + (W - b.per * b.s) / 2, Y + gap + i * (rh + gap), Math.min(b.per, R.w - i * b.per) * b.s, rh, b.s, i * b.per, 0);
  }
  function strip(V, R, x, y, w, h, s, ox, oy) { edge(x, y, w, h); LV.draw(x, y, w, h, s, ox, oy); var In = V.x >= ox && V.x < ox + w / s && V.y >= oy - 40 && V.y < oy + h / s + 40; marks(In ? V : { x: -999, y: -999 }, R, x, y, w, h, s, ox, oy, 0.75, true); }
  function btns(y) { DK.btn("whole", 256, y, 58, 17, whole ? "ちかく" : "ぜんたい", false, { c: "#70b8f0", c2: "#3888d0", ink: "#fff", z: 10 }); DK.btn("foes", 6, y, 74, 17, foes ? "てき：出す" : "てき：出さない", foes, { c: "#c8a8d8", c2: "#a080b8", ink: "#fff", on: "#b070d8", on2: "#8040b0", inkOn: "#fff", z: 9.5 }); }
  function drawMap(V) {
    paper(1, "#dff4d8", "#8cd078"); hud(V); var R = LV.room; if (!R || !R.ready) { frame(24, 74, 272, 90, "#58b8e8", "w"); DK.fitx(LV.stage(V) ? "部屋の絵を かいています…" : "ステージに 入ると 部屋の絵が 出ます", 160, 90, 13, "#406878", "center", 244, true); me(110, 136, 1.7); star(160, 134, 9); heart(208, 134, 1.6); return; }
    if (whole) { fold(V, R, 8, 34, 304, 152); btns(193); } else if (R.h > R.w * 1.2) { near(V, R, 8, 34, 170, 152, 0.72); frame(188, 30, 126, 160, "#f08098", "v"); fold(V, R, 194, 36, 114, 148); btns(193); }
    else { var s = R.h > 340 ? 0.6 : 0.7, H = Math.min(146, R.h * s), v = near(V, R, 6, 33, 308, H, s), sy = 33 + H + 7, sh = 209 - sy, ss = Math.min(304 / R.w, (sh - 2) / R.h), sw = R.w * ss, sx = 160 - sw / 2, my = sy + (sh - R.h * ss) / 2, g = DS.g; edge(sx, my, sw, R.h * ss); LV.draw(sx, my, sw, R.h * ss, ss, 0, 0); g.strokeStyle = "#f04870"; g.lineWidth = 1.4; g.strokeRect(sx + Math.max(0, v[0]) * ss, my + Math.max(0, v[1]) * ss, Math.min(R.w, v[2]) * ss, Math.min(R.h, v[3]) * ss); marks(V, R, sx - 3, my - 4, sw + 6, R.h * ss + 8, ss, -3 / ss, -4 / ss, 0.62, true); btns(33 + H - 20); }
    if (msgT > 0) banner(50);
  }

  // ---- 2．のうりょく ----
  function drawCards(V) {
    paper(2, "#ffe6ee", "#ffa0bc"); hud(V); var i, on = LV.stage(V); for (i = 1; i < 9; i++) {
      var x = 5 + ((i - 1) % 4) * 78.5, y = 31 + ((i - 1) >> 2) * 82, n = save.cards[i], cur = on && V.ab === i; frame(x, y, 74, 77, cur ? "#f04870" : n ? AC[i] : "#d0b8b8", "c"); var g = DS.g; DK.rr(g, x + 8, y + 8, 58, 40, 6); g.fillStyle = n ? "#f8f4e8" : "#ece0dc"; g.fill(); g.save(); g.globalAlpha = n ? 1 : 0.28; icon(i, x + 37, y + 28 + (n && on ? Math.sin(DS.tick / 6 + i) * 1.2 : 0), 1.3333); g.restore(); DK.fitx(AB[i], x + 37, y + 51, 10.5, n ? AC[i] : "#b8a0a0", "center", 64, true); DK.fitx(n ? "×" + n : "—", x + 37, y + 62, 11, n ? "#5c3c40" : "#c0a8a8", "center", 40, true); if (cur) star(x + 65, y + 9, 5.5); DS.hit("card:" + i, x, y, 76, 80);
    }
    frame(5, 193, 310, 20, "#f08098", "t"); DK.fitx("コピーすると カードが ふえる．さわると その能力に なる！", 160, 197.5, 10.5, "#905060", "center", 296, true); if (pop) { var k = pop.k++ / 14, X = 42 + ((pop.a - 1) % 4) * 78.5, Y = 59 + ((pop.a - 1) >> 2) * 82; icon(pop.a, X, pop.up ? Y - k * k * 120 : Y - (1 - k) * 90, 1.6); if (k >= 1) pop = null; } if (msgT > 0) banner(98);
  }

  // ---- 3．おねがい ----
  function drawWish(V) {
    paper(3, "#fff4cc", "#f8c850"); hud(V); var g = DS.g, H = LV.hearts, w, i, n = 0; for (w = 0; w < 5; w++) {
      var y = 30 + w * 33.6, im = face[w], here = (LV.stage(V) || LV.select(V)) && V.wld === w; frame(4, y, 312, 32, here ? "#f04870" : "#58b8e8", "r"); DK.fitx("LEVEL " + (w + 1), 12, y + 5, 10.5, "#c03860", "left", 60, true); DK.fitx(LVN[w], 12, y + 18, 8.5, "#906058", "left", 62, true);
      for (i = 0; i < 6; i++) { var x = 76 + i * 34, got = H && H[w * 7 + i]; DK.rr(g, x, y + 2.5, 31, 27, 5); g.fillStyle = got ? "#ffd8e4" : "#f4e8d4"; g.fill(); if (im && im.width) { g.save(); DK.rr(g, x, y + 2.5, 31, 27, 5); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(im, i * 24, 0, 24, 32, x + 3.5, y + 1, 24, 32); g.restore(); } else DK.fitx("？", x + 15.5, y + 8, 15, "#c8b090", "center", 26, true); if (got) { n++; heart(x + 25, y + 24, 0.95); } }
      var b = H && H[w * 7 + 6]; DK.rr(g, 282, y + 2.5, 29, 27, 5); g.fillStyle = b ? "#ffe890" : "#ecdcc4"; g.fill(); if (b) star(296.5, y + 16, 8); else DK.fitx("ボス", 296.5, y + 10, 10, "#b89868", "center", 26, true);
    }
    DK.rr(DS.g, 4, 198.4, 312, 13.4, 6); DS.g.fillStyle = "#fffaf0"; DS.g.fill(); DK.fitx(n ? "ハートスター " + n + " こ．あと " + (30 - n) + " こ" : "面を えらぶ画面を 見ると おねがいする人の 絵が ならびます", 160, 200, 9.5, "#8c5818", "center", 296, true);
  }

  DS.dbg = function () { var R = LV.room; return { room: R && { w: R.w, h: R.h, ready: R.ready, doors: R.doors, items: R.items.length }, cards: save.cards, faces: Object.keys(face), icons: Object.keys(ico).length, V: DS.V, hearts: LV.hearts && Array.prototype.slice.call(LV.hearts) }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { "w ph listp listb doorp doorb x y hp lives ab wld stg bright sc sc2".split(" ").forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: keep,
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawMap, drawCards, drawWish][tab](V); DK.tabs(TABS, tab, { bg: "#f8c0cc", on: "#fff8e8", on2: "#ffe0b0", off: "#ff90a8", off2: "#e85c80", inkOn: "#c03860", inkOff: "#fff", line: "#c04868", z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "whole") whole = !whole; else if (id === "foes") foes = !foes; else if (id.indexOf("card:") === 0) use(DS.V, +id.slice(5)); }
  });
})();
