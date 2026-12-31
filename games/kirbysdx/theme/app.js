/* 星のカービィ スーパーデラックス：ちず（部屋の全体図）・のうりょく（コピー能力のカードの棚）・わざ（ポーズ画面で見た技の表） */
(function () {
  "use strict";
  var TABS = ["ちず", "のうりょく", "わざ"], NAME = ["カービィ", "カッター", "ビーム", "ヨーヨー", "ニンジャ", "ウィング", "ファイター", "ジェット", "ソード", "ファイア", "ストーン", "ボム", "プラズマ", "ホイール", "アイス", "ミラー", "コピー", "スープレックス", "ハンマー", "パラソル", "マイク", "スリープ", "ペイント", "コック", "クラッシュ"];
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", order = 0, look = -1, page = 1, msg = "", msgT = 0, cam = null, dirty = 0, last = null, mine = -1, seen = "", cards = {}, sheets = {}, INK = "#602040";
  var save = Object.assign({ got: {}, stock: {}, card: {}, sheet: {} }, DS.load("kirbysdx_ds", {}));
  function keep() { dirty = 12; }
  function say(s, t) { msg = s; msgT = t || 70; }
  function toImg(u, cb) { var i = new Image(); i.onload = function () { cb(i); }; i.src = u; }
  Object.keys(save.card).forEach(function (k) { toImg(save.card[k], function (i) { cards[k] = i; }); }); Object.keys(save.sheet).forEach(function (k) { toImg(save.sheet[k], function (i) { sheets[k] = i; }); });
  LV.oncard = function (ab, c) { if (ab > 24 || cards[ab] && cards[ab].ok) return; c.ok = true; cards[ab] = c; try { save.card[ab] = c.toDataURL(); } catch (e) {} keep(); };
  LV.onsheet = function (ab, p, c, h) { var k = ab + ":" + p; if (seen !== k + h) { seen = k + h; return; } if (ab > 24 || sheets[k] && sheets[k].h === h) return; c.h = h; sheets[k] = c; try { save.sheet[k] = c.toDataURL(); } catch (e) {} look = ab; page = p; keep(); };
  function real(V) { return V.lives > 0 && V.lives < 100; }      // 題名のあとの見本では残りが 0 と出る

  function update(V, first) {
    LV.tick(V, first); if (dirty && --dirty === 0) DS.save("kirbysdx_ds", save); if (first) { last = null; mine = -1; }
    var f = LV.field(V); if (order && f && real(V) && LV.dark(V) && V.ab !== order) { mine = order; DS.write(0x400149F, order); save.stock[order]--; say(NAME[order] + "に へんしん！", 90); order = 0; keep(); }
    if (f && real(V) && V.ab <= 24) { if (last !== null && V.ab !== last && V.ab) { if (V.ab === mine) { mine = -1; last = V.ab; } else { save.stock[V.ab] = Math.min(9, (save.stock[V.ab] || 0) + 1); if (!save.got[V.ab]) say("はじめての " + NAME[V.ab] + "！ カードが ふえた", 100); else say(NAME[V.ab] + "の カード ＋1"); save.got[V.ab] = 1; keep(); } } if (!LV.dark(V)) last = V.ab; }
  }
  function pick(V, k) {
    if (!save.got[k]) { say("まだ コピーしたことが ないよ"); return; } if (order === k) { order = 0; say("よやくを やめた"); return; } if (!(save.stock[k] > 0)) { say(NAME[k] + "の カードは つかいきった"); look = k; return; } if (!LV.field(V) || !real(V)) { say("ゲームの とちゅうで さわってね"); return; } if (V.ab === k) { say("いま その能力だよ"); return; }
    if (V.mouth === 1 && V.ab === 0) { mine = k; DS.write(0x400146F, k); save.stock[k]--; keep(); say("ほおばった物が " + NAME[k] + "に！ のみこもう", 100); DS.buzz(20); return; }
    order = k; look = k; say("つぎの とびらで " + NAME[k] + "に なるよ", 100); DS.buzz(20);
  }

  // ---- 部品 ----
  function star(g, x, y, r, c, line) { g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * 0.62832 - 1.5708, q = i & 1 ? r * 0.52 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = "round"; if (line) { g.strokeStyle = line; g.lineWidth = r * 0.28; g.stroke(); } g.fillStyle = c; g.fill(); }
  function back(k) {      // ポーズ画面に似せた，星のもようの紙
    var T = [["#f8b8d4", "#f49cc4", "#fcd8a0"], ["#a8d8f8", "#88c4f0", "#fcf0a0"], ["#c8e8a0", "#acd880", "#fce0f0"]][k];
    DK.put("bk" + k, 0, 0, 320, 240, function (g, w, h) { g.fillStyle = T[0]; g.fillRect(0, 0, w, h); g.save(); g.rotate(-0.5); g.fillStyle = "rgba(255,255,255,.16)"; for (var i = -8; i < 14; i++) g.fillRect(-160, i * 34, 600, 14); g.restore(); var R = DK.rnd(6 + k); for (i = 0; i < 34; i++) { var x = R() * w, y = R() * h, r = 5 + R() * 15; g.save(); g.translate(x, y); g.rotate(R() * 1.2); star(g, 0, 0, r, i % 3 ? T[1] : T[2]); if (i % 4 === 0) { g.lineWidth = 1.4; g.strokeStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.arc(0, 0, r * 0.4, 0, 6.3); g.stroke(); } g.restore(); } });
  }
  function frame(x, y, w, h, c, key) { DK.card(x, y, w, h, { c: "#fffdf6", r: 7, dull: true, line: c || "#e85c98", lw: 2.4, in: 0.6, key: "fr" + (key || "") }); }
  function cardAt(k, x, y, s, o) { var g = DS.g, im = cards[k], w = 32 * s, h = 40 * s; o = o || {}; g.save(); g.fillStyle = "rgba(80,20,60,.3)"; DK.rr(g, x - 1, y + 1, w + 4, h + 4, 3); g.fill(); g.fillStyle = o.on ? "#ffd820" : o.now ? "#ff5078" : "#fff"; DK.rr(g, x - 2, y - 2, w + 4, h + 4, 3); g.fill(); if (o.dim) g.globalAlpha = 0.4; if (im && im.width) { g.imageSmoothingEnabled = s % 1 !== 0; g.drawImage(im, x, y, w, h); } else { g.fillStyle = o.known ? "#fff0b0" : "#d8a8c4"; g.fillRect(x, y, w, h); if (o.known) DK.fitx(NAME[k], x + w / 2, y + h / 2 - 5, 9, INK, "center", w - 2, true); else { star(g, x + w / 2, y + h / 2, 9 * s, "#eccadc"); DK.fitx("？", x + w / 2, y + h / 2 - 7 * s, 14 * s, "#b87898", "center", w, true); } } g.restore(); }
  function pin(x, y) { var g = DS.g, q = DK.pulse(14); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 6 + q * 2.6, 0, 6.3); g.stroke(); g.strokeStyle = "#e83070"; g.lineWidth = 1.5; g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(x, y - 15, 6.2, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - 3, y - 9.4); g.lineTo(x + 3, y - 9.4); g.lineTo(x, y - 5); g.fill(); g.fillStyle = "#ffa8c8"; g.beginPath(); g.arc(x, y - 15, 5.2, 0, 6.3); g.fill(); g.fillStyle = "#301020"; g.beginPath(); g.ellipse(x - 1.5, y - 16, 0.8, 1.8, 0, 0, 6.3); g.ellipse(x + 1.5, y - 16, 0.8, 1.8, 0, 0, 6.3); g.fill(); g.fillStyle = "#f06090"; g.beginPath(); g.arc(x - 3.4, y - 13.4, 0.9, 0, 6.3); g.arc(x + 3.4, y - 13.4, 0.9, 0, 6.3); g.fill(); }
  function banner(y) { if (msgT <= 0) return; var g = DS.g; DK.rr(g, 22, y, 276, 24, 12); g.fillStyle = "#fff"; g.fill(); DK.rr(g, 24, y + 2, 272, 20, 10); g.fillStyle = "#f04c8c"; g.fill(); DK.fitx(msg, 160, y + 5.4, 12.5, "#fff", "center", 250, true); }

  // ---- 1．ちず ----
  function drawMap(V) {
    back(0); var g = DS.g, C = LV.room, X = 6, Y = 6, W = 308, H = 178; frame(X - 3, Y - 3, W + 6, H + 6, "#e85c98", "m"); g.fillStyle = DK.grad(g, 0, Y, 0, Y + H, ["#4890e8", "#a8dcf8"]); DK.rr(g, X, Y, W, H, 5); g.fill();
    if (!C) { DK.txt(LV.paused(V) ? "ポーズ中" : LV.field(V) ? "へやの図を 書きうつしています…" : "ゲームが はじまると へやの図が 出ます", 160, 88, 13, "#fff", "center", INK, 3.4); for (var i = 0; i < 5; i++) { g.save(); g.translate(96 + i * 32, 124 + Math.sin(DS.tick / 5 + i) * 4); g.rotate(DS.tick / 20 + i); star(g, 0, 0, 8, "#ffe040", INK); g.restore(); } }
    else {
      var w = C.uw * 24, h = C.h * 24, fit = Math.min(W / w, H / h, 1.3333), big = Math.min(1, Math.max(fit, H / h, 0.5)), s = near ? big : fit, vw = W / s, vh = H / s, tx = w <= vw ? (w - vw) / 2 : Math.max(0, Math.min(w - vw, V.x - vw / 2)), ty = h <= vh ? (h - vh) / 2 : Math.max(0, Math.min(h - vh, V.y - vh / 2)); if (!cam || cam.c !== C || cam.s !== s) cam = { c: C, s: s, x: tx, y: ty }; cam.x += (tx - cam.x) * 0.35; cam.y += (ty - cam.y) * 0.35;
      var ox = Math.round(cam.x * s * 3) / 3, oy = Math.round(cam.y * s * 3) / 3; g.save(); DK.rr(g, X, Y, W, H, 5); g.clip(); g.imageSmoothingEnabled = s < 1; var L = X - ox, T = Y - oy; if (w * s < W - 1 || h * s < H - 1) { g.fillStyle = "rgba(40,20,70,.35)"; g.fillRect(X, Y, W, H); g.fillStyle = DK.grad(g, 0, T, 0, T + h * s, ["#5c9cf0", "#b8e4fc"]); g.fillRect(L, T, w * s, h * s); } g.beginPath(); g.rect(Math.max(X, L), Math.max(Y, T), Math.min(W, w * s), Math.min(H, h * s)); g.clip(); g.drawImage(C.c, L, T, C.w * 24 * s, h * s); pin(L + V.x * s, T + V.y * s); g.restore();
      if (big > fit * 1.15) DK.btn("near", 258, 164, 52, 17, near ? "ぜんたい" : "ちかく", false, { c: "#f878a8", c2: "#d04880", ink: "#fff", z: 10.5 });
    }
    frame(3, 188, 314, 24, "#e85c98", "s"); var k = V.ab <= 24 ? V.ab : 0; DK.fitx("いまの 能力", 12, 194, 10.5, "#a04870", "left", 70); DK.fitx(LV.field(V) || LV.paused(V) ? NAME[k] : "—", 78, 192.5, 13, INK, "left", 100, true); if (order) { star(g, 188, 200, 7, "#ffd820", INK); DK.fitx("つぎの とびらで " + NAME[order], 199, 194, 11, "#d02868", "left", 112, true); } else DK.fitx("カードは のうりょくの 画面に", 310, 194.5, 9.5, "#a88098", "right", 140); banner(150);
  }

  // ---- 2．のうりょく ----
  function drawShelf(V) {
    back(1); var g = DS.g, n = 0, i; for (i = 1; i <= 24; i++) if (save.got[i]) n++; for (i = 0; i < 24; i++) { var k = i + 1, x = 9 + (i % 8) * 38.6, y = 7 + (i / 8 | 0) * 53, kn = !!save.got[k], q = save.stock[k] || 0; if (order === k) { y -= 1.5 + DK.pulse(12) * 2; } cardAt(k, x, y, 1, { known: kn, on: order === k, now: V.ab === k && LV.field(V), dim: kn && !q }); if (kn) { g.fillStyle = INK; g.beginPath(); g.arc(x + 31, y + 39, 6.4, 0, 6.3); g.fill(); g.fillStyle = q ? "#ffd820" : "#b8a0ac"; g.beginPath(); g.arc(x + 31, y + 39, 5.2, 0, 6.3); g.fill(); DK.fitx(String(q), x + 31, y + 33.6, 9.5, INK, "center", 10, true); } DS.hit("card:" + k, x - 3, y - 4, 38, 52); }
    frame(3, 168, 314, 44, "#3888d8", "t"); DK.fitx("コピーした能力 " + n + " / 24", 12, 173, 12, "#1c508c", "left", 130, true); if (order) DK.fitx("つぎの とびらで " + NAME[order] + "に なるよ", 308, 173.5, 11.5, "#d02868", "right", 166, true); DK.fitx("能力を コピーすると カードが 1まい ふえる．カードを さわると，つぎの とびらで", 12, 188, 9.6, "#4c6c90", "left", 296); DK.fitx("その能力に なれる．ほおばっている時なら，すぐに のみこめる．", 12, 199.5, 9.6, "#4c6c90", "left", 296); banner(138);
  }

  // ---- 3．わざ ----
  function drawMoves(V) {
    back(2); var g = DS.g, k = look < 0 ? (V.ab <= 24 ? V.ab : 0) : look, a = sheets[k + ":0"], b = sheets[k + ":1"], im = page ? b || a : a || b; frame(3, 3, 314, 42, "#58a838", "h"); cardAt(k, 11, 7, 0.8, { known: true }); DK.fitx(NAME[k], 46, 9, 16, "#2c5c14", "left", 130, true); DK.fitx("ポーズすると，その能力の 説明が ここに のこる", 46, 28, 9.5, "#6c8c50", "left", 196); DK.btn("prev", 250, 10, 28, 27, "◀", false, { c: "#88cc58", c2: "#549830", ink: "#fff", z: 14 }); DK.btn("next", 283, 10, 28, 27, "▶", false, { c: "#88cc58", c2: "#549830", ink: "#fff", z: 14 });
    frame(3, 49, 314, 162, "#58a838", "b"); if (im && im.width) { g.save(); g.imageSmoothingEnabled = false; g.drawImage(im, 16, 53, 288, 168 - 14 + 0); g.restore(); if (a && b) DK.btn("page", 232, 190, 78, 17, page ? "しょうかいを見る" : "わざを見る", false, { c: "#88cc58", c2: "#549830", ink: "#fff", z: 10 }); }
    else { star(g, 160, 96, 20, "#ffe040", "#a07810"); DK.fitx(NAME[k] + "の 技の表は まだ ありません", 160, 132, 13, "#2c5c14", "center", 280, true); DK.fitx("この能力の時に スタートを押して Aで 次のページを 見てね", 160, 154, 10.5, "#6c8c50", "center", 290); } banner(180);
  }
  function turn(d) { var k = look < 0 ? (DS.V.ab <= 24 ? DS.V.ab : 0) : look, i; for (i = 0; i < 25; i++) { k = (k + d + 25) % 25; if (k === 0 || save.got[k] || sheets[k + ":0"] || sheets[k + ":1"]) break; } look = k; page = 1; }

  DS.dbg = function () { var C = LV.room; return { tab: tab, room: C && { w: C.w, uw: C.uw, h: C.h }, got: save.got, stock: save.stock, order: order, cards: Object.keys(cards), sheets: Object.keys(sheets), V: DS.V }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["ab", "mouth", "inab", "lives", "x", "y", "w", "h", "bright", "sc", "sc2", "sc3"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); },
    update: update, closed: function () { DS.save("kirbysdx_ds", save); },
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawShelf, drawMoves][tab](V); DK.tabs(TABS, tab, { bg: "#a83468", on: "#fff4c0", on2: "#ffd040", off: "#f078a8", off2: "#c84880", inkOn: "#8c2850", inkOff: "#fff", line: INK, z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); if (tab === 2 && !msgT) look = -1; } else if (id === "near") near = !near; else if (id.indexOf("card:") === 0) pick(DS.V, +id.slice(5)); else if (id === "prev") turn(-1); else if (id === "next") turn(1); else if (id === "page") page = page ? 0 : 1; }
  });
})();
