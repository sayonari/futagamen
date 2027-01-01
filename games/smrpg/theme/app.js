/* スーパーマリオRPG：部屋の地図と宝箱・敵のHPと弱点・仲間と荷物・モンスターずかん．絵と名前はすべて live.js が遊んでいるゲームから読む */
(function () {
  "use strict";
  var INK = "#2a1408", GOLD = "#f8c840", TABS = ["ちず", "たたかい", "なかま", "ずかん"], NAME = ["マリオ", "ピーチ", "クッパ", "ジーノ", "マロ"], COL = ["#e83828", "#f088b8", "#58a030", "#4870d8", "#a8c8e8"];
  var ELEM = [[0x80, "ジャンプ", "#e8a020"], [0x40, "ほのお", "#e84820"], [0x20, "かみなり", "#c8a800"], [0x10, "こおり", "#2890d8"]];
  var tab = +(DS.q.get("tab") || 0), back = -1, zoom = +(DS.q.get("zoom") || 0), msg = "", msgT = 0, cam = null, page = 0, sel = -1, inBattle = false, alive = {}, shake = {}, lastHp = {};
  var save = Object.assign({ peek: 0, met: {}, crew: { 0: 1 } }, DS.load("smrpg_ds", {}));
  function persist() { DS.save("smrpg_ds", save); }
  function say(s, t) { msg = s; msgT = t || 45; }
  function playing(V) { return V.lv0 > 0 && V.lv0 < 31 && V.mh0 > 0 && V.mh0 < 1000 && V.bank !== 0xC3 && V.fpm <= 99 && V.fpm > 0; }

  function update(V, first) {
    RL.tick(V, tab); var b = RL.battle;
    if (b && !inBattle) { inBattle = true; alive = {}; lastHp = {}; if (tab !== 1) { back = tab; tab = 1; } } else if (!b && inBattle) { inBattle = false; if (back >= 0 && tab === 1) tab = back; back = -1; }
    if (b && RL.fresh) {
      RL.fresh = false; var ch = false; RL.foes.forEach(function (f) {
        var m = save.met[f.id]; if (!m) { m = save.met[f.id] = { n: 0 }; ch = true; } if (f.hp > 0) alive[f.k] = 1; else if (alive[f.k]) { alive[f.k] = 0; m.n++; ch = true; } if (f.k in lastHp && lastHp[f.k] > f.hp) shake[f.k] = DS.tick; lastHp[f.k] = f.hp;
      });
      RL.party.forEach(function (p) { if (p.id < 5 && V["mh" + p.id] === p.max && !save.crew[p.id]) { save.crew[p.id] = 1; ch = true; } }); if (ch) persist();
    }
  }

  // ---- 部品：紺のどんちょうと金の額，羊皮紙 ----
  function curtain() {
    DK.put("curtain", 0, 0, 320, 240, function (g, w, h) {
      var x, R = DK.rnd(4); for (x = 0; x < w; x += 16) { g.fillStyle = DK.grad(g, x, 0, x + 16, 0, ["#0c1040", "#28348c", "#1a2468", "#080a2c"]); g.fillRect(x, 0, 16.2, h); } g.fillStyle = DK.rad(g, 160, 100, 20, 210, ["rgba(90,120,255,.22)", "rgba(0,0,10,.5)"]); g.fillRect(0, 0, w, h);
      for (x = 0; x < 46; x++) DK_star(g, R() * w, R() * h, 0.8 + R() * 1.8, "rgba(255,230,140," + (0.12 + R() * 0.3) + ")");
    });
  }
  function DK_star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < 10; i++) { var a = i * 0.6283 - 1.5708, q = i & 1 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
  function frame(x, y, w, h, kind) {      // 金の額
    DK.put("fr" + [w, h, kind], x - 3, y - 3, w + 6, h + 7, function (g) { g.translate(3, 3); g.fillStyle = "rgba(0,0,0,.4)"; DK.rr(g, 1, 2.6, w, h, 5); g.fill(); g.fillStyle = DK.grad(g, 0, 0, w, h, ["#fff0a0", "#d89820", "#fce070", "#a86810"]); DK.rr(g, 0, 0, w, h, 5); g.fill(); g.strokeStyle = "#4a2800"; g.lineWidth = 0.8; g.stroke(); g.fillStyle = kind === "dark" ? "#0c0c20" : DK.grad(g, 0, 0, 0, h, ["#fbeec4", "#ecd394"]); DK.rr(g, 2.6, 2.6, w - 5.2, h - 5.2, 3.4); g.fill(); g.strokeStyle = "#6a3c08"; g.lineWidth = 0.7; g.stroke(); });
  }
  function txt(s, x, y, z, c, a, max) { DK.fitx(s, x, y, z, c || INK, a || "left", max || 300, true); }
  function dig(s, x, y, z, c, a, e) { var g = DS.g; g.save(); g.font = "900 " + z + "px 'Arial Black','Helvetica Neue','Noto Sans',sans-serif"; g.textBaseline = "alphabetic"; g.textAlign = a || "left"; g.lineJoin = "round"; if (e) { g.strokeStyle = e; g.lineWidth = 2.6; g.strokeText(s, x, y); } g.fillStyle = c; g.fillText(s, x, y); g.restore(); }
  function bar(x, y, w, h, v, m, c) { var g = DS.g, r = Math.max(0, Math.min(1, v / Math.max(1, m))); g.fillStyle = "#1a0c04"; DK.rr(g, x, y, w, h, h / 2); g.fill(); g.fillStyle = "#5c4a34"; DK.rr(g, x + 1, y + 1, w - 2, h - 2, h / 2); g.fill(); if (r > 0) { g.fillStyle = c || (r > 0.5 ? "#48c840" : r > 0.25 ? "#f0b020" : "#e83020"); DK.rr(g, x + 1, y + 1, Math.max(h - 2, (w - 2) * r), h - 2, h / 2); g.fill(); g.fillStyle = "rgba(255,255,255,.4)"; g.fillRect(x + 3, y + 1.8, Math.max(0, (w - 6) * r), 1); } }
  function chest(x, y, z, open, hide) {      // 宝箱（自分で描いた絵）
    var g = DS.g; g.save(); g.translate(x, y); g.scale(z, z); if (open) g.globalAlpha = 0.55; g.fillStyle = "#fff"; DK.rr(g, -8.4, -7.4, 16.8, 14.8, 3); g.fill(); g.fillStyle = hide ? "#6a3ca8" : open ? "#8a7458" : "#a85c1c"; DK.rr(g, -7, -6, 14, 12, 2); g.fill(); g.fillStyle = hide ? "#a878e8" : open ? "#b8a888" : "#e09838"; g.fillRect(-7, -1.6, 14, 1.8); g.fillStyle = "#fff"; if (open) { g.fillRect(-3.4, 1.6, 6.8, 1.4); } else { g.font = "900 9px 'Arial Black',sans-serif"; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillText(hide ? "!" : "?", 0, 4.4); } g.restore();
  }
  function elem(list, x, y, bits, s) { var g = DS.g, n = 0; ELEM.forEach(function (e) { if (!(bits & e[0])) return; var w = 31 * s; DK.rr(g, x + n * (w + 2), y, w, 11 * s, 3); g.fillStyle = e[2]; g.fill(); DK.fitx(e[1], x + n * (w + 2) + w / 2, y + 1.2 * s, 8 * s, "#fff", "center", w - 3, true); n++; }); return n; }
  function chips(x, y, bits, room, max) { var n = 0; ELEM.forEach(function (e) { if (bits & e[0]) n++; }); elem(null, x, y, bits, Math.min(max, (room - n * 2) / Math.max(1, n) / 31)); }      // 幅に合わせた大きさで
  function foot(s, hot) { frame(3, 195, 314, 18, "paper"); txt(s, 160, 198.8, 10.5, hot ? "#b02008" : "#6a3c08", "center", 298); }

  // ---- 1．ちず ----
  function me(x, y, r) { var g = DS.g, q = DK.pulse(14); g.strokeStyle = "#fff"; g.lineWidth = 3.2; g.beginPath(); g.arc(x, y, r + q * 2, 0, 6.3); g.stroke(); g.strokeStyle = "#e82818"; g.lineWidth = 1.7; g.stroke(); }
  function drawMap(V) {
    var g = DS.g, M = RL.map, X = 5, Y = 26, W = 310, H = 164; curtain(); frame(3, 24, 314, 168, "dark"); header(V);
    if (!playing(V) || !M) { g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); for (var i = 0; i < 7; i++) DK_star(g, 30 + i * 43, 78 + Math.sin(DS.tick / 12 + i) * 8, i === 3 ? 15 : 9, i & 1 ? "#4870d8" : GOLD); txt(RL.battle ? "たたかいの さいちゅう" : playing(V) ? "地図を えがいています…" : "ぼうけんが はじまると 地図が 出ます", 160, 112, 13, "#fff4d0", "center", 280); g.restore(); foot("宝箱の ある 場所が わかります"); return; }
    var s, ox, oy, px = (V.px >> 4) - M.x0, py = (V.py >> 4) - (V.pz > 0x7FFF ? 0 : V.pz >> 4) - M.y0;
    if (zoom === 0) { s = Math.min(1, W / M.w, H / M.h); ox = (M.w - W / s) / 2; oy = (M.h - H / s) / 2; }
    else { s = 0.75; var vw = W / s, vh = H / s, tx = M.w < vw ? (M.w - vw) / 2 : Math.max(0, Math.min(M.w - vw, px - vw / 2)), ty = M.h < vh ? (M.h - vh) / 2 : Math.max(0, Math.min(M.h - vh, py - vh / 2)); if (!cam || Math.abs(cam[0] - tx) > 400 || Math.abs(cam[1] - ty) > 300 || cam[2] !== M) cam = [tx, ty, M]; cam[0] += (tx - cam[0]) * 0.4; cam[1] += (ty - cam[1]) * 0.4; ox = Math.round(cam[0] * 3) / 3; oy = Math.round(cam[1] * 3) / 3; }
    g.save(); g.beginPath(); g.rect(X, Y, W, H); g.clip(); var b = M.back; g.fillStyle = "rgb(" + (b & 255) + "," + (b >> 8 & 255) + "," + (b >> 16 & 255) + ")"; g.fillRect(X, Y, W, H); g.imageSmoothingEnabled = s < 1; g.drawImage(M.c, X - ox * s, Y - oy * s, M.w * s, M.h * s);
    var who = RL.who; if (who && s >= 0.45) { var c = RL.cam(M, who.sx, who.sy); g.drawImage(who.c, X + (c[0] - M.x0 - ox) * s, Y + (c[1] - 1 - M.y0 - oy) * s, 256 * s, 224 * s); }
    var hid = 0, left = 0; M.chests.forEach(function (q) { var a = X + (q.x - M.x0 - ox) * s, d = Y + (q.y - q.z - 8 - M.y0 - oy) * s; if (q.hide) hid++; if (!q.open) left++; if (q.hide && !save.peek) return; if (!q.open) { var t = (DS.tick + q.i * 9) % 40; if (t < 8) DK.glint(a + 7, d - 7, 5, "#fff"); } chest(a, d + (q.open ? 0 : Math.sin(DS.tick / 7 + q.i) * 1.2), s < 0.4 ? 0.7 : 0.95, q.open, q.hide); });
    me(X + (px - ox) * s, Y + (py - 14 - oy) * s, s < 0.4 ? 5 : 11 * s + 2); g.restore();
    DK.btn("zoom", 8, 172, 50, 15, zoom ? "ぜんたい" : "ちかく", false, { c: "#3850b0", c2: "#1c2c70", ink: "#fff4d0", line: GOLD, z: 9.5 }); DS.hit("zoom", X, Y, W, 140);
    if (hid) { DK.btn("peek", 208, 172, 104, 15, save.peek ? "かくれた 箱を かくす" : "かくれた 箱を 見る", save.peek, { c: "#6a3ca8", c2: "#402070", ink: "#fff", on: "#d8b8ff", on2: "#a878e8", inkOn: "#2a1040", line: GOLD, z: 9 }); }
    if (msgT > 0) foot(msg, true); else if (hid && !save.peek) foot("どこかに かくれた 宝箱が ある…！", DS.tick & 16); else if (left) foot("この 部屋に あいていない 宝箱が " + left + "こ"); else foot(M.chests.length ? "この 部屋の 宝箱は ぜんぶ あけた！" : "この 部屋に 宝箱は ありません");
  }
  function header(V) {      // 上の帯：仲間の HP と FP
    var g = DS.g, k, n = 0, list = []; frame(3, 3, 314, 19, "paper"); if (!playing(V)) { txt("スーパーマリオRPG", 160, 6.6, 12, "#b02008", "center", 280); return; }
    for (k = 0; k < 5; k++) if (save.crew[k]) list.push(k); var w = 250 / Math.max(2, list.length); list.forEach(function (k) { var x = 9 + n++ * w; g.fillStyle = COL[k]; g.beginPath(); g.arc(x + 5, 12.4, 4.6, 0, 6.3); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke(); var hp = V["hp" + k]; if (RL.battle) RL.party.forEach(function (p) { if (p.id === k) hp = p.hp; }); if (w > 80) txt(NAME[k], x + 12, 4.6, 7, INK, "left", 34); bar(x + 12, 12.6, w - 18, 5, hp, V["mh" + k]); dig(hp + "/" + V["mh" + k], x + w - 7, 11.4, 7, INK, "right"); });
    DK_star(g, 262, 12.6, 5, "#e83878"); dig("FP " + V.fp + "/" + V.fpm, 313, 16, 8.5, "#a01848", "right");
  }

  // ---- 2．たたかい ----
  function drawBattle(V) {
    var g = DS.g, F = RL.foes, i; curtain(); header(V); if (!RL.battle) { frame(3, 24, 314, 168, "paper"); txt("たたかいが はじまると，敵の HPと 弱点が ここに 出ます", 160, 92, 11.5, INK, "center", 290); ELEM.forEach(function (e, k) { elem(null, 82 + k * 40, 116, e[0], 1.1); }); foot("弱点を つくと ダメージは 2ばい"); return; }
    if (!F.length) { frame(3, 24, 314, 168, "dark"); txt("たたかいが はじまる…！", 160, 100, 14, "#fff4d0", "center"); return; }
    var n = Math.min(8, F.length), col = n <= 1 ? 1 : n <= 6 ? 2 : 2, row = Math.ceil(n / col), w = (314 - (col - 1) * 4) / col, h = Math.min(84, (170 - (row - 1) * 4) / row), y0 = 24 + (170 - row * h - (row - 1) * 4) / 2;
    for (i = 0; i < n; i++) {
      var f = F[i], e = RL.enemy(f.id) || { name: "？？？" }, x = 3 + (i % col) * (w + 4), y = y0 + (i / col | 0) * (h + 4), big = h > 60, pw = big ? 58 : h * 0.95, dead = f.hp <= 0, sh = DS.tick - (shake[f.k] || -99) < 6 ? (DS.tick & 1 ? 2 : -2) : 0; frame(x, y, w, h, "paper");
      g.save(); DK.rr(g, x + 5, y + 5, pw, h - 10, 4); g.fillStyle = DK.grad(g, 0, y, 0, y + h, ["#3c4c9c", "#141c50"]); g.fill(); g.clip(); var p = RL.portrait(f.id); if (p && p.width) { var z = Math.min(2, (pw - 6) / p.width, (h - 14) / p.height); z = z > 1 ? Math.floor(z * 3) / 3 : z; g.imageSmoothingEnabled = z < 1; g.globalAlpha = dead ? 0.25 : 1; g.drawImage(p, x + 5 + (pw - p.width * z) / 2 + sh, y + h - 7 - p.height * z, p.width * z, p.height * z); } else DK_star(g, x + 5 + pw / 2, y + h / 2, 12, "#6a7cc8"); g.restore();
      var tx = x + pw + 10, tw = w - pw - 16; txt(e.name, tx, y + 5, big ? 12 : 10, dead ? "#a08860" : INK, "left", tw);
      if (dead) { txt("たおした！", tx, y + (big ? 27 : 18), big ? 14 : 10, "#b02008", "left", tw); continue; }
      bar(tx, y + (big ? 34 : 20), tw, big ? 8 : 6, f.hp, f.max); dig(String(f.hp), tx, y + (big ? 32 : 0) + (big ? 0 : 19), big ? 14 : 0.1, "#c02808"); if (big) dig("/ " + f.max, tx + tw, y + 32, 9, "#8a5a28", "right"); else dig(f.hp + "/" + f.max, tx + tw, y + 18.6, 0.1, INK, "right");
      if (big) { var y1 = y + 46; if (f.weak) { txt("弱点", tx, y1 + 1, 8.5, "#b02008", "left", 18); chips(tx + 20, y1 - 1, f.weak, tw - 20, 1.25); } else txt("弱点 なし", tx, y1 + 1, 8.5, "#a08860", "left", 60); if (f.nul) { txt("効かない", tx, y1 + 16, 8.5, "#4a4a60", "left", 32); chips(tx + 34, y1 + 15, f.nul, tw - 34, 1.1); } }
      else { dig(f.hp + "/" + f.max, x + w - 6, y + h - 5, 7.5, "#8a2808", "right"); if (f.weak) chips(tx, y + h - 14, f.weak, tw - 34, 0.9); }
    }
    foot(msgT > 0 ? msg : F.some(function (f) { return f.hp > 0 && f.weak; }) ? "弱点を つくと ダメージは 2ばい！" : "みんなで がんばろう！", msgT > 0);
  }

  // ---- 3．なかま ----
  function heal(V) {
    if (RL.battle) return say("たたかいの さいちゅうは つかえないよ"); if (!RL.field(V)) return say("ぼうけんの 中で つかってね"); var w = [], k, any = V.fp < V.fpm; for (k = 0; k < 5; k++) if (save.crew[k] && V["mh" + k] < 1000 && V["hp" + k] < V["mh" + k]) { any = true; w.push([0x7FF801 + k * 20, V["mh" + k] & 255], [0x7FF802 + k * 20, V["mh" + k] >> 8]); V["hp" + k] = V["mh" + k]; }
    if (!any) return say("みんな げんき いっぱい！"); w.push([0x7FF8B1, V.fpm]); V.fp = V.fpm; DS.writes(w); DS.buzz(20); DK.kick("heal"); say("ひとやすみ… HPと FPが まんたん！");
  }
  function drawCrew(V) {
    var g = DS.g, list = [], k, n = 0; curtain(); header(V); if (!playing(V)) { frame(3, 24, 314, 168, "paper"); txt("ぼうけんが はじまると 仲間の ようすが 出ます", 160, 100, 12, INK, "center", 280); foot("たたかいに 出た 仲間が ならびます"); return; }
    for (k = 0; k < 5; k++) if (save.crew[k]) list.push(k); var h = list.length <= 3 ? 54 : (168 - (list.length - 1) * 2) / list.length, th = DK.t("heal", 14);
    list.forEach(function (k) {
      var y = 24 + n++ * (h + 3), hp = V["hp" + k], mh = V["mh" + k], nx = RL.next(V["lv" + k], V["xp" + k]), big = h > 40; frame(3, y, 196, h, "paper"); g.fillStyle = COL[k]; DK.rr(g, 7, y + 5, 40, h - 10, 4); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.8; g.stroke(); dig("Lv", 11, y + 14, 7, "#fff"); dig(String(V["lv" + k]), 27, y + h / 2 + 9, 16, "#fff", "center", INK);
      txt(NAME[k], 52, y + 5, 11, INK, "left", 60); dig(hp + "/" + mh, 194, y + 14, 9, hp * 4 <= mh ? "#d02010" : INK, "right"); bar(big ? 100 : 130, y + 16.4, big ? 94 : 64, 5, hp, mh); txt(nx ? "あと " + nx + " で レベルアップ" : "さいだい レベル", 52, y + (big ? 24 : 16), 8.5, "#8a4a08", "left", big ? 90 : 75);
      if (big) { var q = [V["we" + k], V["ar" + k], V["ac" + k]].map(function (v) { return v === 255 || !v ? "なし" : RL.item(v) || "なし"; }); ["#c03018", "#2868b0", "#a07810"].forEach(function (c, i) { g.fillStyle = c; g.beginPath(); g.arc(55 + i * 48, y + h - 9, 2.6, 0, 6.3); g.fill(); txt(q[i], 60 + i * 48, y + h - 14, 8.5, "#5c3810", "left", 41); }); }
      if (th >= 0) DK_star(g, 60 + ((k * 37 + DS.tick * 9) % 130), y + h * (1 - th), 5, GOLD);
    });
    if (list.length < 3) { frame(3, 24 + n * 57, 196, 168 - n * 57, "paper"); txt("たたかいに いっしょに 出た 仲間が", 101, 24 + n * 57 + 24, 10, "#a08050", "center", 180); txt("ここに ならびます", 101, 24 + n * 57 + 39, 10, "#a08050", "center", 180); }
    frame(203, 24, 114, 142, "paper"); txt("にもつ", 211, 29, 11, "#b02008"); dig((RL.bagN || 0) + "/29", 311, 39, 9, INK, "right"); var B = RL.bag, per = 9, pg = Math.max(1, Math.ceil(B.length / per)); page = Math.min(page, pg - 1); if (!B.length) txt("からっぽ", 260, 88, 10, "#a08050", "center"); B.slice(page * per, page * per + per).forEach(function (q, i) { var y = 45 + i * 12.6; if (i & 1) { g.fillStyle = "rgba(160,110,40,.13)"; g.fillRect(208, y - 1, 104, 12.6); } txt(RL.item(q[0]) || "？", 211, y, 9.5, INK, "left", 82); dig("×" + q[1], 311, y + 9, 8.5, "#a04010", "right"); }); if (pg > 1) DS.hit("bag", 203, 24, 114, 142);
    DK.btn("heal", 203, 170, 114, 22, "ひとやすみ", false, { c: "#ffb0c8", c2: "#e85888", ink: "#fff", line: "#6a1838", z: 12 }); foot(msgT > 0 ? msg : pg > 1 ? "にもつを さわると つぎの ページ" : "ひとやすみ：HPと FPを まんたんに する", msgT > 0);
  }

  // ---- 4．ずかん ----
  function drawBook(V) {
    var g = DS.g, ks = Object.keys(save.met).map(Number).sort(function (a, b) { return a - b; }), per = 12, pg = Math.max(1, Math.ceil(ks.length / per)); page = Math.min(page, pg - 1); curtain(); frame(3, 3, 202, 209, "paper"); frame(208, 3, 109, 209, "paper"); txt("モンスターずかん", 11, 8, 12, "#b02008", "left", 120); dig(ks.length + "しゅるい".slice(0, 0), 176, 18, 12, INK, "right"); txt("ひき", 179, 10, 8.5, "#8a5a28", "left", 22);
    if (!ks.length) { txt("たたかった 敵が ここに あつまります", 104, 100, 10, "#a08050", "center", 180); txt("敵を えらぶと", 262, 96, 9.5, "#a08050", "center", 90); txt("くわしく 見られます", 262, 110, 9.5, "#a08050", "center", 96); return; }
    if (sel < 0 || !save.met[sel]) sel = ks[page * per];
    ks.slice(page * per, page * per + per).forEach(function (id, i) { var x = 9 + (i % 4) * 48, y = 25 + (i / 4 | 0) * 56, p = RL.portrait(id), on = id === sel; DK.rr(g, x, y, 45, 53, 4); g.fillStyle = on ? "#ffe070" : "#d8bc80"; g.fill(); g.strokeStyle = on ? "#c03010" : "#8a5a28"; g.lineWidth = on ? 1.8 : 0.8; g.stroke(); DK.rr(g, x + 2.5, y + 2.5, 40, 36, 3); g.fillStyle = "#26347c"; g.fill(); if (p && p.width) { var z = Math.min(1.3334, 36 / p.width, 33 / p.height); g.imageSmoothingEnabled = z < 1; g.drawImage(p, x + 22.5 - p.width * z / 2, y + 37 - p.height * z, p.width * z, p.height * z); } else DK_star(g, x + 22.5, y + 20, 9, "#6a7cc8"); var e = RL.enemy(id); txt(e ? e.name : "", x + 22.5, y + 41, 8, INK, "center", 42); DS.hit("foe:" + id, x, y, 46, 55); });
    if (pg > 1) { DK.btn("prev", 9, 193, 40, 15, "まえ", false, { c: "#3850b0", c2: "#1c2c70", ink: "#fff", line: GOLD, z: 9.5 }); DK.btn("next", 159, 193, 40, 15, "つぎ", false, { c: "#3850b0", c2: "#1c2c70", ink: "#fff", line: GOLD, z: 9.5 }); dig((page + 1) + " / " + pg, 104, 205, 10, INK, "center"); }
    var e = RL.enemy(sel), m = save.met[sel], p = RL.portrait(sel); if (!e) return; DK.rr(g, 214, 9, 97, 74, 4); g.fillStyle = DK.grad(g, 0, 9, 0, 83, ["#3c4c9c", "#141c50"]); g.fill(); if (p && p.width) { var z = Math.min(2, 88 / p.width, 66 / p.height); z = z > 1 ? Math.floor(z * 3) / 3 : z; g.imageSmoothingEnabled = z < 1; g.drawImage(p, 262 - p.width * z / 2, 80 - p.height * z, p.width * z, p.height * z); }
    txt(e.name, 262, 88, 11.5, INK, "center", 98); [["HP", e.hp], ["こうげき", e.atk], ["ぼうぎょ", e.def], ["まほう こうげき", e.matk], ["まほう ぼうぎょ", e.mdef], ["たおした かず", m.n]].forEach(function (q, i) { var y = 105 + i * 11.4; txt(q[0], 214, y, 8.5, "#8a4a08", "left", 62); dig(String(q[1]), 311, y + 8.4, 9, INK, "right"); });
    txt("弱点", 214, 177, 8.5, "#b02008"); if (e.weak) chips(236, 176, e.weak, 75, 1.05); else txt("なし", 236, 177, 8.5, "#a08860"); txt("効かない", 214, 192, 8.5, "#4a4a60", "left", 30); if (e.nul) chips(247, 191, e.nul, 64, 1.05); else txt("なし", 248, 192, 8.5, "#a08860");
  }

  DS.dbg = function () { var M = RL.map, V = DS.V; return { tab: tab, bank: V.bank, room: V.room & 511, map: M ? { w: M.w, h: M.h, x0: M.x0, y0: M.y0, k: [M.kx, M.ky], fit: M.fit, chests: M.chests, me: [V.px >> 4, V.py >> 4], cam: RL.cam(M, V.sx, V.sy) } : null, foes: RL.foes.map(function (f) { return [f.id, (RL.enemy(f.id) || {}).name, f.hp, f.max, f.weak, f.nul]; }), party: RL.party, bag: RL.bag, crew: save.crew, met: save.met, msg: msg }; };
  DS.start({
    font: { rows: [], daku: "none" }, assets: {},
    init: function (V) { ["bank", "live", "room", "sx", "sy", "px", "py", "pz", "fp", "fpm"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); for (var i = 0; i < 5; i++) ["lv", "hp", "mh", "xp", "we", "ar", "ac"].forEach(function (k) { if (!(k + i in V)) V[k + i] = 0; }); },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawBattle, drawCrew, drawBook][tab](V); DK.tabs(TABS, tab, { bg: "#0a0c28", on: "#fff0b8", on2: "#f0c850", off: "#3850b0", off2: "#1c2868", inkOn: "#a01808", inkOff: "#fff4d0", line: "#6a4808", z: 12.5 }); },
    tap: function (id) {
      if (!id) return; if (id.indexOf("tab:") === 0) { tab = +id.slice(4); page = 0; back = -1; } else if (id === "zoom") { zoom = zoom ? 0 : 1; cam = null; } else if (id === "peek") { save.peek = save.peek ? 0 : 1; persist(); } else if (id === "heal") heal(DS.V); else if (id === "bag") page = (page + 1) % Math.max(1, Math.ceil(RL.bag.length / 9)); else if (id.indexOf("foe:") === 0) sel = +id.slice(4); else if (id === "prev" || id === "next") { var n = Math.max(1, Math.ceil(Object.keys(save.met).length / 12)); page = (page + (id === "next" ? 1 : n - 1)) % n; sel = -1; }
    }
  });
})();
