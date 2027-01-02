/* スーパーマリオワールド：アイテムの棚・コースの全体図・世界の地図・記録．絵はすべて live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var INK = "#20140c", N = 5, BX = 78, BP = 47.6, BY = 24, TABS = ["アイテム", "コース", "せかい", "きろく"], NAME = ["", "キノコ", "フラワー", "スター", "マント"], ART = ["", "mush", "fire", "star", "cape"];
  var tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0), msg = "", msgT = 0, camX = null, camY = 0, last = null, mine = -1, peakY = -1, goal = false, fly = null;
  var save = Object.assign({ shelf: [0, 0, 0, 0, 0], best: {}, clear: {}, coin: {}, deaths: 0, catches: 0, drops: 0 }, DS.load("smw_ds", {}));
  function persist() { DS.save("smw_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function inLevel(V) { return V.mode === 0x14; }
  function canBox(V) { return V.mode === 0x14 || V.mode === 0x0E; }
  function time(V) { return V.t2 * 100 + V.t1 * 10 + V.t0; }
  function sgn(v) { return v > 0x7FFF ? v - 0x10000 : v; }

  // ---- 棚 ----
  function setBox(V, v) { mine = v; DS.write(0x7E0DC2, v); V.box = v; }
  function tapSlot(V, i) {
    if (!canBox(V)) { say("ゲームが はじまってから さわってね"); return; }
    var t = save.shelf[i], b = V.box;
    if (!t && !b) { say("ストックの わくに アイテムが ないよ"); return; }
    save.shelf[i] = b; setBox(V, t); fly = { i: i, up: !!t, a: t, b: b, k: 0 }; if (t) save.drops++; else save.catches++; persist(); DS.buzz(20);
    say(t ? NAME[t] + "を わくに 入れた！" : NAME[b] + "を しまった！");
  }
  function drop(V) { if (!inLevel(V)) { say("コースの中で さわると 落ちてくる"); return; } if (!V.box) { say("わくが からっぽ．棚から えらぼう"); return; } DS.press("select", 4); say(NAME[V.box] + "が 落ちてくる！"); DK.kick("drop"); }

  function update(V, first) {
    LV.tick(V, tab < 2, first);
    if (first || !last) { last = { box: V.box, lives: V.lives, mode: V.mode }; mine = -1; return; }
    if (V.box !== last.box) {
      if (V.box === mine) mine = -1;
      else if (last.box && V.box && inLevel(V)) {      // 良いアイテムで押し出された物は，空いている棚で受けとめる
        var e = save.shelf.indexOf(0); if (e >= 0) { save.shelf[e] = last.box; save.catches++; persist(); fly = { i: e, up: false, a: 0, b: last.box, k: 0 }; say("こぼれた " + NAME[last.box] + "を 棚で キャッチ！", 80); }
      }
    }
    if ((last.lives - V.lives & 255) === 1 && last.mode === 0x14) { save.deaths++; persist(); }
    if (inLevel(V)) {
      var g = V.goalt > 0, k = V.course; if (g && !goal && k) { var t = time(V); save.clear[k] = (save.clear[k] || 0) + 1; if (!(save.best[k] >= t)) { save.best[k] = t; say("しんきろく！ のこり " + t, 90); } else say("コース クリア！", 90); if (V.ycoin >= 5) save.coin[k] = 1; persist(); } goal = g;
    } else goal = false;
    last = { box: V.box, lives: V.lives, mode: V.mode };
  }

  // ---- 部品 ----
  function icon(t, cx, cy, s, o) { if (LV.art && t) DK.artc(ART[t], cx, cy, s, o); else if (t) DK.fitx(NAME[t], cx, cy - 5, 10, "#fff", "center", 40, true); }
  function backdrop() {      // きょうりゅうランドの空と丘（自分で描いた絵）
    DK.put("sky", 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, 120, ["#2a78d0", "#7cc4f0", "#d8f0f8"]); g.fillRect(0, 0, w, h); var R = DK.rnd(8), i, x;
      for (i = 0; i < 6; i++) { x = i * 62 + R() * 20 - 20; var y = 8 + R() * 34; g.fillStyle = "rgba(255,255,255,.75)"; [0, 9, 20, 30].forEach(function (d, j) { g.beginPath(); g.arc(x + d, y + (j & 1 ? -3 : 1), 7 + (j & 1) * 3, 0, 6.3); g.fill(); }); }
      [["#58a8c8", 74, 26], ["#2c9c58", 92, 20]].forEach(function (q, k) { g.fillStyle = q[0]; for (i = -1; i < 9; i++) { x = i * 44 + k * 21; g.beginPath(); g.moveTo(x, 130); g.bezierCurveTo(x + 4, q[1] - q[2], x + 40, q[1] - q[2], x + 46, 130); g.fill(); } });
    });
  }
  function hud(V) {
    var g = DS.g, E = { edge: INK }; g.fillStyle = "rgba(20,12,30,.55)"; g.fillRect(0, 0, 320, 19); var nm = LV.name(V.course);
    if (inLevel(V) && nm && nm.width) { g.save(); g.imageSmoothingEnabled = false; g.drawImage(nm, 4, 1); g.restore(); } else DK.fitx(inLevel(V) ? "コースの とちゅう" : V.mode === 0x0E ? "せかいの 地図" : "スーパーマリオワールド", 6, 4, 11, "#fff", "left", 130, true);
    DK.num("×" + DS.pad(V.lives + 1 & 255, 2), 188, 6, 1, "w", E); DK.artc("coin", 216, 9.6, 0.75); DK.num("×" + DS.pad(V.coins, 2, "0"), 223, 6, 1, "#ffe070", E); if (inLevel(V)) DK.num("TIME " + DS.pad(time(V), 3, "0"), 316, 6, 1, time(V) < 100 && DS.tick & 4 ? "#ff6040" : "w", { edge: INK, al: "right" });
    var i; g.fillStyle = "#e02818"; g.beginPath(); g.arc(180, 9.4, 5.4, 3.14, 0); g.fill(); g.fillRect(173, 9, 14, 2.2); g.fillStyle = "#ffd0a0"; g.fillRect(176, 11, 8, 4);
  }
  function slotTex(full) {
    return DK.tex("slot" + full, 50, 70, function (g) {
      g.translate(3, 3); g.fillStyle = "rgba(0,0,0,.35)"; DK.rr(g, 1.5, 3.5, 43, 62, 6); g.fill(); g.fillStyle = INK; DK.rr(g, 0, 0, 43, 62, 6); g.fill();
      DK.rr(g, 1.6, 1.6, 39.8, 58.8, 4.6); g.fillStyle = full ? DK.grad(g, 0, 0, 0, 62, ["#ffe868", "#f8b820", "#e08810"]) : DK.grad(g, 0, 0, 0, 62, ["#a87848", "#7c5028", "#5c3818"]); g.fill();
      g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(5, 2.6, 33, 1.6); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(4, 57, 35, 2.4);
      DK.rr(g, 5, 6, 33, 38, 4); g.fillStyle = full ? DK.rad(g, 21, 25, 2, 26, ["#8ce0ff", "#2c80e0", "#143c98"]) : "#3c2410"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
    });
  }
  function shelf(V) {
    var g = DS.g, i, cx = 38, cy = BY + 27, b = V.box, on = canBox(V), k;
    // ストックの枠（ゲームの青い枠の大きい版）
    DK.put("frame", 3, BY - 3, 70, 72, function (g) {
      g.translate(3, 3); g.fillStyle = "rgba(0,0,0,.35)"; DK.rr(g, 2, 4, 62, 62, 10); g.fill(); g.fillStyle = INK; DK.rr(g, 0, 0, 64, 62, 11); g.fill(); g.fillStyle = DK.grad(g, 0, 0, 0, 62, ["#a8e4ff", "#3c98e8", "#1c50a8"]); DK.rr(g, 1.6, 1.6, 60.8, 58.8, 9.6); g.fill();
      g.fillStyle = INK; DK.rr(g, 7, 6, 50, 41, 5); g.fill(); g.fillStyle = DK.rad(g, 32, 26, 2, 34, ["#38305c", "#181030"]); DK.rr(g, 8.4, 7.4, 47.2, 38.2, 4); g.fill();
    });
    if (b) { g.save(); g.translate(cx, cy); g.fillStyle = "rgba(255,240,140,.13)"; for (i = 0; i < 8; i++) { var a = i * 0.785 + DS.tick / 30; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 19, Math.sin(a) * 19); g.lineTo(Math.cos(a + 0.36) * 19, Math.sin(a + 0.36) * 19); g.fill(); } g.restore(); icon(b, cx, cy + Math.round(Math.sin(DS.tick / 6) * 4) / 3, 2); }
    else DK.fitx("から", cx, cy - 6, 10, "#8078a8", "center", 40);
    DK.fitx(b ? "さわると おとす" : "ストック", cx, BY + 48.5, 9, "#fff", "center", 58, true); DS.hit("box", 3, BY - 2, 68, 66);
    for (i = 0; i < N; i++) {
      var t = save.shelf[i], x = BX + i * BP, y = BY; if (fly && fly.i === i) y -= Math.sin(Math.min(1, fly.k / 7) * 3.14) * 6;
      g.drawImage(slotTex(!!t), x - 3, y - 3, 50, 70);
      if (t) { icon(t, x + 21.5, y + 25 + Math.round(Math.sin(DS.tick / 6 + i) * 3) / 3, 1.6667); if ((DS.tick + i * 19) % 60 < 7) DK.glint(x + 31, y + 14, 6, "#fff"); }
      DK.fitx(t ? NAME[t] : on && b ? "しまう" : "から", x + 21.5, y + 47.5, 9.5, t ? "#5c2400" : on && b ? "#ffe890" : "#d0a880", "center", 38, true); DS.hit("slot:" + i, x - 1, BY - 2, BP, 66);
    }
    if (fly) { k = fly.k++; var fx = BX + fly.i * BP + 21.5, q = Math.min(1, k / 7); [[fly.a, fx, cx], [fly.b, cx, fx]].forEach(function (m) { if (m[0]) icon(m[0], m[1] + (m[2] - m[1]) * q, cy - Math.sin(q * 3.14) * 16, 2); }); if (k > 8) fly = null; }
  }
  function banner(V, y) {
    var g = DS.g; DK.rr(g, 3, y, 314, 14, 5); g.fillStyle = msgT > 0 ? "#ffe048" : "#20407c"; g.fill(); g.strokeStyle = msgT > 0 ? "#fff" : "#80c0ff"; g.lineWidth = 1; g.stroke();
    if (msgT > 0) { DK.fitx(msg, 160, y + 1.4, 10.5, "#a01800", "center", 300, true); return; }
    var c = LV.course; DK.fitx(V.star ? "スター中！" : V.pblue || V.psilver ? "Pスイッチ中！" : "棚を さわると 枠と 入れかえ", 9, y + 1.8, 10, "#ffe890", "left", 165, true);
    if (inLevel(V) && c && c.ready) coins(V, 208, y + 7);
  }
  function coins(V, x, y) {      // ヨッシーコイン：取った数だけ光る
    var g = DS.g, i; for (i = 0; i < 5; i++) { g.fillStyle = INK; g.beginPath(); g.ellipse(x + i * 13, y, 5, 6, 0, 0, 6.3); g.fill(); g.fillStyle = i < V.ycoin ? "#ffd020" : "#5c6890"; g.beginPath(); g.ellipse(x + i * 13, y, 3.9, 4.9, 0, 0, 6.3); g.fill(); g.fillStyle = i < V.ycoin ? "#a06000" : "#404870"; g.fillRect(x + i * 13 - 0.7, y - 2.6, 1.4, 5.2); }
    DK.fitx(V.ycoin >= 5 ? "そろった！" : "あと " + (5 - V.ycoin), 314, y - 5.4, 9, "#fff", "right", 44, true);
  }
  function me(x, y, s) { var g = DS.g, q = DK.pulse(14); g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, s + q * 2, 0, 6.3); g.stroke(); g.strokeStyle = "#e82010"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, s + q * 2, 0, 6.3); g.stroke(); }
  function flag(x, y, c) { var g = DS.g; g.fillStyle = INK; g.fillRect(x - 1, y - 11, 2, 12); g.fillStyle = c; g.beginPath(); g.moveTo(x + 1, y - 11); g.lineTo(x + 9, y - 8); g.lineTo(x + 1, y - 5); g.fill(); }
  function marks(V, C, x, y, w, h, s, ox, oy, small) {
    var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    C.coins.forEach(function (q) { var a = x + (q[0] * 16 + 8 - ox) * s, b = y + (q[1] * 16 + 16 - oy) * s; if (small) { g.fillStyle = INK; g.fillRect(a - 2, b - 2.6, 4, 5.2); g.fillStyle = "#ffd820"; g.fillRect(a - 1.2, b - 1.8, 2.4, 3.6); } else { g.strokeStyle = "rgba(255,240,80," + (0.5 + DK.pulse(24) * 0.5) + ")"; g.lineWidth = 1.4; g.beginPath(); g.arc(a, b, 17 * s + 2, 0, 6.3); g.stroke(); } });
    if (C.mid) flag(x + (C.mid[0] * 16 + 8 - ox) * s, y + (C.mid[1] * 16 + 16 - oy) * s, "#58d0ff"); if (C.goal) flag(x + (C.goal[0] * 16 + 16 - ox) * s, y + (C.goal[1] * 16 + 8 - oy) * s, "#ff4030");
    g.restore();
  }
  function cam(V, C, w, h, ahead) {      // 図の見せる所：進む先を広めに
    var tx = Math.max(0, Math.min(C.w - w, sgn(V.mx) + 8 - w * ahead)), ty = Math.max(0, Math.min(C.h - h, sgn(V.my) + 16 - h * 0.62)); if (C.w < w) tx = (C.w - w) / 2; if (C.h < h) ty = C.h - h;
    if (camX === null || Math.abs(camX - tx) > 500 || Math.abs(camY - ty) > 400) { camX = tx; camY = ty; } camX += (tx - camX) * 0.4; camY += (ty - camY) * 0.25; return [Math.round(camX * 3) / 3, Math.round(camY * 3) / 3];
  }
  function mapView(V, x, y, w, h, s, ahead) {
    var g = DS.g, C = LV.course, o; if (!inLevel(V) || !C || !C.ready) { waiting(V, x, y, w, h); return; } o = cam(V, C, w / s, h / s, ahead); LV.draw(V, x, y, w, h, s, o[0], o[1], { who: true }); marks(V, C, x, y, w, h, s, o[0], o[1]);
    var ex = x + (V.cx - o[0]) * s, ey = y + (sgn(V.cy) - o[1]) * s, ew = 256 * s, eh = 224 * s; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1; g.setLineDash([4, 3]); g.strokeRect(ex, ey, ew, eh); g.setLineDash([]); g.restore();
  }
  function waiting(V, x, y, w, h) {
    var g = DS.g, W = LV.world; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (V.mode === 0x0E && W) { var s = Math.max(w / 224, h / 168) * (W.sub ? 1 : 1), p = where(V, W), ox = W.sub ? 0 : Math.max(0, Math.min(W.w - w / s, p[0] - w / s / 2)), oy = Math.max(0, Math.min(W.h - h / s, p[1] - h / s / 2)); g.imageSmoothingEnabled = false; g.drawImage(W.c, x - ox * s, y - oy * s, W.w * s, W.h * s); me(x + (p[0] - ox) * s, y + (p[1] - oy) * s, 9); DK.tag("せかいの 地図", x + 6, y + 6, { bg: "#1c5080" }); }
    else { g.fillStyle = DK.grad(g, 0, y, 0, y + h, ["#3c94e0", "#a8dcf4"]); g.fillRect(x, y, w, h); g.fillStyle = "#38b050"; for (var i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x + i * 66 + 10, y + h, 48, 30 + (i % 3) * 14, 0, 3.14, 6.28); g.fill(); } DK.txt(inLevel(V) ? V.boss & 0x80 ? "ボスの へやだ！" : "コースの図を 書きうつしています…" : "コースに 入ると 全体図が 出ます", x + w / 2, y + h / 2 - 8, 12, "#fff", "center", INK, 3); }
    g.restore();
  }

  // ---- 1．アイテム ----
  function drawItems(V) { backdrop(); mapView(V, 0, 109, 320, 105, 0.5, 0.3); DS.rect(0, 108, 320, 1, INK); shelf(V); banner(V, 93); hud(V); DS.hit("goto", 0, 112, 320, 100); }

  // ---- 2．コース ----
  var ZOOM = ["ぜんたい", "ひろく", "ちかく"];
  function drawCourse(V) {
    var g = DS.g, C = LV.course, i; DK.bg("grid", { key: "c", c: "#1c5088", c2: "#0c2850" }); hud(V);
    for (i = 0; i < 3; i++) DK.btn("zoom:" + i, 4 + i * 40, 21, 38, 16, ZOOM[i], zoom === i, { c: "#3c64a8", c2: "#203c70", ink: "#e0f0ff", on: "#ffe868", on2: "#f0a820", z: 9.5 }); if (inLevel(V)) coins(V, 214, 29);
    if (!inLevel(V) || !C || !C.ready) { waiting(V, 4, 40, 312, 170); return; }
    if (zoom === 0) {
      // 折り返して全部見せる．何段にするといちばん大きく描けるかを決める
      var X = 5, Y = 41, W = 310, H = 170, best = null, y0 = C.vert ? 0 : top(C), hh = C.h - y0, r;
      if (C.vert) { for (r = 1; r <= 6; r++) { var ps = Math.ceil(C.h / r), sv = Math.min((W - 4 * (r - 1)) / r / C.w, H / ps); if (!best || sv > best.s) best = { r: r, s: sv, per: ps }; } for (i = 0; i < best.r; i++) strip(V, C, X + (W - (best.r * C.w * best.s + 4 * (best.r - 1))) / 2 + i * (C.w * best.s + 4), Y, C.w * best.s, Math.min(best.per, C.h - i * best.per) * best.s, best.s, 0, i * best.per, i); return; }
      for (r = 1; r <= 7; r++) { var per = Math.ceil(C.ns / r) * 256, s = Math.min(W / per, (H - 4 * (r - 1)) / r / hh); if (!best || s > best.s + 0.001) best = { r: r, s: s, per: per }; }
      var rh = hh * best.s, gap = (H - best.r * rh) / (best.r + 1), x0 = X + (W - best.per * best.s) / 2; for (i = 0; i < best.r; i++) if (i * best.per < C.w) strip(V, C, x0, Y + gap + i * (rh + gap), Math.min(best.per, C.w - i * best.per) * best.s, rh, best.s, i * best.per, y0, i);
      DS.hit("zoom", X, Y, W, H);
    } else {
      var big = zoom === 2, vh = C.vert ? 172 : 136, vw = C.vert ? 250 : 320; mapView(V, 0, 40, vw, vh, big ? 0.75 : 0.5, 0.36); DS.rect(0, 39.4, vw, 1, INK); overview(V, C); DS.hit("zoom", 0, 40, vw, vh);
    }
  }
  function top(C) { if (C.top === undefined) { var i, m = 432, k; for (i = 0; i < C.lo.length; i++) { k = C.lo[i] | C.hi[i] << 8; if (k !== 0x25) m = Math.min(m, ((i % 0x1B0) >> 4) * 16); } C.top = Math.max(0, Math.min(208, m - 16)); } return C.top; }      // 上の空いた段は図から省く
  function strip(V, C, x, y, w, h, s, ox, oy) {
    var g = DS.g; DS.rect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, "#fff"); LV.draw(V, x, y, w, h, s, ox, oy, { clear: true }); marks(V, C, x, y, w, h, s, ox, oy, true); var a = (sgn(V.mx) + 8 - ox) * s, b = (sgn(V.my) + 16 - oy) * s;
    if (a >= 0 && a <= w && b >= -20 && b <= h + 20) { g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 0.8; g.strokeRect(x + (V.cx - ox) * s, y + Math.max(0, (sgn(V.cy) - oy) * s), 256 * s, Math.min(h, 224 * s)); me(x + a, y + Math.max(3, Math.min(h - 2, b)), 4); }
  }
  function overview(V, C) {
    if (C.vert) { var sv = Math.min(60 / C.w, 168 / C.h); strip(V, C, 254 + (62 - C.w * sv) / 2, 42, C.w * sv, C.h * sv, sv, 0, 0); return; }
    var y0 = top(C), s = Math.min(312 / C.w, 30 / (C.h - y0)); strip(V, C, 160 - C.w * s / 2, 194 - (C.h - y0) * s / 2, C.w * s, (C.h - y0) * s, s, 0, y0);
  }

  // ---- 3．せかい ----
  function where(V, W) { var y = V.owy, x = V.owx; return W.sub ? [((x - W.x0) % 512 + 512) % 512, ((y - W.y0) % 512 + 512) % 512] : [x, y]; }
  function drawWorld(V) {
    var g = DS.g, W = LV.world, i; DK.bg("paper", { key: "w", c: "#f0e0b8", c2: "#dcc48c" });
    if (W) {
      var s = W.sub ? 0.9 : 0.4, w = W.w * s, h = W.h * s, x = 6, y = 5; DS.rect(x - 2, y - 2, w + 4, h + 4, INK); g.save(); g.imageSmoothingEnabled = true; g.drawImage(W.c, x, y, w, h); g.restore();
      if (V.mode === 0x0E) { var p = where(V, W); me(x + p[0] * s, y + p[1] * s, 7); }
      if (W.sub) { DK.fitx(V.mode === 0x0E ? "いま いる 島" : "さっきまで いた 島", 8, 162, 11, "#6c3c10", "left", 190, true); DK.wrap("クリアすると 道が ふえていきます", 8, 179, 200, 9.5, "#7c5830"); }
    } else { DK.fitx("地図の画面に 出ると ここに うつります", 108, 90, 11, "#7c5830", "center", 190); }
    var bx = 219; DK.card(bx, 5, 96, 66, { c: "#fff8e0", c2: "#f4dca0", line: "#a87030", r: 5, key: "ex" }); DK.fitx("見つけた ゴール", bx + 48, 9, 9.5, "#a04810", "center", 86, true); DK.num(V.exits, bx + 40, 26, 2.6667, "#e03810", { al: "center" }); DS.sys("/ 96", bx + 90, 38, 11, "#7c5830", "right"); DK.well(bx + 8, 56, 80, 8, "#c8a870", 4); g.fillStyle = "#48b838"; DK.rr(g, bx + 9, 57, Math.max(1, 78 * Math.min(1, V.exits / 96)), 6, 3); g.fill();
    DK.card(bx, 76, 96, 66, { c: "#fff8e0", c2: "#f4dca0", line: "#a87030", r: 5, key: "ex" }); DK.fitx("スイッチきゅうでん", bx + 48, 80, 9.5, "#a04810", "center", 86, true);
    [["#f0c818", V.sw_y, "黄"], ["#38b840", V.sw_g, "緑"], ["#e83828", V.sw_r, "赤"], ["#3870e8", V.sw_b, "青"]].forEach(function (q, k) { var x = bx + 6 + k * 21.6; DK.rr(g, x, 97, 19, 19, 3); g.fillStyle = INK; g.fill(); DK.rr(g, x + 1.4, 98.4, 16.2, 16.2, 2); g.fillStyle = q[0]; g.globalAlpha = q[1] ? 1 : 0.22; g.fill(); g.globalAlpha = 1; if (q[1]) { DK.num("!", x + 9.8, 102, 1.3333, "#fff", { al: "center", edge: INK }); } DS.sys(q[2], x + 9.6, 119, 10, q[1] ? "#6c3c10" : "#b89870", "center"); });
    DK.card(bx, 147, 96, 62, { c: "#fff8e0", c2: "#f4dca0", line: "#a87030", r: 5, key: "ex" }); DK.fitx("ボーナス スター", bx + 48, 151, 9.5, "#a04810", "center", 86, true); DK.star(bx + 22, 180, 11, "#f8b818", DS.tick / 40); DK.num(DS.pad(V.bonus, 2), bx + 38, 172, 2, INK); DK.fitx("100こで ボーナスゲーム", bx + 48, 195, 8.5, "#7c5830", "center", 88);
  }

  // ---- 4．きろく ----
  var page = 0;
  function drawRecord(V) {
    var g = DS.g, ks = Object.keys(save.clear).map(Number).sort(function (a, b) { return a - b; }), n = Math.max(1, Math.ceil(ks.length / 6)), i; page = Math.min(page, n - 1); DK.bg("wood", { key: "r" });
    DK.card(5, 4, 226, 206, { kind: "paper", c: "#fff4d4", c2: "#f0dca8", line: "#a07030", r: 4, key: "rec" }); DK.fitx("クリアしたコースと のこりタイム", 14, 10, 11.5, "#a01800", "left", 200, true);
    if (!ks.length) DK.wrap("まだ ありません．ゴールすると コースの 名前と いちばん 良かった のこりタイムが ここに ならびます．", 20, 60, 196, 11, "#7c5830", 17);
    ks.slice(page * 6, page * 6 + 6).forEach(function (k, r) { var y = 28 + r * 28; DS.rect(12, y + 25.4, 212, 0.7, "#c8a870"); var nm = LV.name(k); DK.rr(g, 13, y + 2, 166, 21, 4); g.fillStyle = V.course === k && inLevel(V) ? "#d84818" : "#5c3c1c"; g.fill(); if (nm && nm.width) { g.imageSmoothingEnabled = false; g.drawImage(nm, 16, y + 4); } else DK.fitx("コース " + k, 20, y + 6, 11, "#fff", "left", 120, true); DK.num(DS.pad(save.best[k] || 0, 3, "0"), 222, y + 8, 1.3333, "#2c6c18", { al: "right" }); if (save.coin[k]) { g.fillStyle = "#ffd020"; g.beginPath(); g.ellipse(172, y + 12, 4, 5.4, 0, 0, 6.3); g.fill(); } });
    if (n > 1) { DK.fitx((page + 1) + " / " + n + "  さわると つぎ", 118, 196, 9.5, "#a07030", "center", 200); DS.hit("page", 5, 4, 226, 206); }
    [["しまった", save.catches, "mush"], ["わくへ", save.drops, "cape"], ["やられた", save.deaths, ""]].forEach(function (q, k) { var y = 4 + k * 69; DK.card(236, y, 79, 65, { c: "#fff8e0", c2: "#f0d49c", line: "#a07030", r: 4, key: "s" }); DK.fitx(q[0], 275, y + 5, 10.5, "#a04810", "center", 70, true); if (LV.art && q[2]) DK.artc(q[2], 254, y + 38, 1.6667); if (!q[2]) { g.strokeStyle = "#c02818"; g.lineWidth = 4; g.beginPath(); g.moveTo(245, y + 29); g.lineTo(263, y + 47); g.moveTo(263, y + 29); g.lineTo(245, y + 47); g.stroke(); } DK.num(q[1], 308, y + 32, 2, INK, { al: "right" }); });
  }

  DS.dbg = function () { var C = LV.course; return { shelf: save.shelf, tab: tab, course: C && C.ready ? { key: C.key, coins: C.coins.length, mid: C.mid, goal: C.goal, w: C.w } : null }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["mode", "power", "anim", "vert", "screens", "coins", "t2", "t1", "t0", "bonus", "box", "course", "ycoin", "star", "pblue", "psilver", "yoshi", "goalt", "submap", "exits", "sw_g", "sw_y", "sw_b", "sw_r", "mx", "my", "cx", "cy", "c2x", "c2y", "owx", "owy"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("lives" in V)) V.lives = 4; LV.init(); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; LV.step(); [drawItems, drawCourse, drawWorld, drawRecord][tab](V); DK.tabs(TABS, tab, { bg: INK, on: "#ffe868", on2: "#f0a820", off: "#2c8c48", off2: "#175c30", inkOn: "#7c2000", inkOff: "#e8ffe0", line: INK, z: 12.5 }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); camX = null; } else if (id === "box") drop(DS.V); else if (id.indexOf("slot:") === 0) tapSlot(DS.V, +id.slice(5)); else if (id === "goto") tab = inLevel(DS.V) ? 1 : 2; else if (id === "zoom") { zoom = (zoom + 1) % 3; camX = null; } else if (id.indexOf("zoom:") === 0) { zoom = +id.slice(5); camX = null; } else if (id === "page") page = (page + 1) % Math.max(1, Math.ceil(Object.keys(save.clear).length / 6));
    }
  });
})();
