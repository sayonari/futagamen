/* スーパーマリオブラザーズ 2画面目
 *  アイテム … はてなブロックの棚が4つ．しまったアイテムにさわると，上の画面の上から落ちてくる．下は先のコース図（敵・ひみつ・土管の先）
 *  コース   … コース全体図（ぜんたい・ひろく・ちかく）／ 記録 … コースごとの記録
 * しまうきまり（スーパーマリオワールドと同じ考え方）
 *  - スーパー／ファイアのときにキノコを取る → キノコをしまう
 *  - スーパーのときにフラワーを取る → ファイアになり，キノコをしまう
 *  - ファイアのときにフラワーを取る → フラワーをしまう
 *  - スター中にスターを取る → スターをしまう
 *  棚は4つ．いっぱいのときは，いちばん弱いものより良いもの（スター＞フラワー＞キノコ）だけ入れ替える
 * コース図は course.js，番地と確かめ方は NOTES.md */
(function () {
  "use strict";
  var TABS = ["アイテム", "コース", "記録"], tab = +(DS.q.get("tab") || 0), zoom = +(DS.q.get("zoom") || 0);
  var N = 4, NAME = ["キノコ", "フラワー", "スター"], ART3 = ["mush", "flower", "star"], INK = "#20140c";
  var save = DS.load("smb_ds", null) || {}, prev = null, msg = "", msgT = 0, dropping = null, lastLives = -1, cleared = false, camX = null, camY = 52, fly = null, land = null, sparks = [], shake = -1;
  (function () { var d = { best: {}, clear: {}, deaths: 0, drops: 0, stocked: 0, show: 2 }; for (var k in d) if (!(k in save)) save[k] = d[k];
    if (!save.shelf) save.shelf = [save.stock >= 0 ? save.stock : -1, -1, -1, -1]; delete save.stock; })();      // 前の版（しまえるのは1つ）の記録を引きつぐ
  var BX = 3.3333, BP = 79.6667, BY = 19, BS = 74.6667;      // 棚：左端，間隔，上端，大きさ（ゲームの絵の 14/3 倍）

  function persist() { DS.save("smb_ds", save); }
  function say(s, t) { msg = s; msgT = t || 40; }
  function playing(V) { return V.oper === 1 && V.task === 3; }
  function timeLeft(V) { return V.t0 * 100 + V.t1 * 10 + V.t2; }
  function key(V) { return (V.world + 1) + "-" + (V.lvl + 1); }
  function front() { for (var i = 0; i < N; i++) if (save.shelf[i] >= 0) return i; return -1; }
  function slotX(i) { return BX + i * BP; }
  function burst(x, y, n, c) { for (var i = 0; i < n; i++) { var a = i / n * 6.283 + 0.3, v = 2.4 + (i * 37 % 10) / 5; sparks.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, t: 0, c: c[i % c.length] }); } if (sparks.length > 90) sparks.splice(0, sparks.length - 90); }

  // ---- しまう・だす ----
  function stockIn(t) {
    var i, at = save.shelf.indexOf(-1);
    if (at < 0) { for (i = 0, at = 0; i < N; i++) if (save.shelf[i] < save.shelf[at]) at = i; if (save.shelf[at] >= t) { say("たなが いっぱい！"); return; } }
    save.shelf[at] = t; save.stocked++; persist(); land = { i: at, t: t, k: 0 }; DS.buzz(25); say(NAME[t] + "を しまった！", 50);
  }
  function collected(type, statusBefore, starBefore) {
    DK.kick("get"); DS.buzz(30);
    if (type === 0 && statusBefore >= 1) stockIn(0);
    else if (type === 1 && statusBefore === 1) stockIn(0);
    else if (type === 1 && statusBefore === 2) stockIn(1);
    else if (type === 2 && starBefore > 0) stockIn(2);
    else say(["パワーアップ！", "ファイアマリオ！", "むてき だ！", "1UP！"][type === 1 && statusBefore === 0 ? 0 : type] || "", 50);
  }
  function drop(V, i) {
    if (save.shelf[i] === undefined || save.shelf[i] < 0) { shake = i; DK.kick("no"); say("ここは からっぽ"); return; }
    if (!playing(V) || V.pstate !== 8 || V.pu_flag) { shake = i; DK.kick("no"); say(V.pu_flag && V.pu_id === 0x2E ? "いまの アイテムを とってから" : "いまは だせません"); return; }     // アイテム用の枠が使用中（ゴールの旗もここを使う）
    var t = save.shelf[i], x = CO.px(V), y = 0x20;
    // アイテム用の枠（5番）に直接書く．最後の1つ（$14）で出現する
    DS.writes([[0x1B, 0x2E], [0x39, t], [0x73, (x >> 8) & 255], [0x8C, x & 255], [0xBB, 1], [0xD4, y], [0x23, 0x80],
               [0x49F, 3], [0x3CA, 0], [0x5D, 0], [0xA5, 0], [0x4B, 1], [0x14, 1]]);
    if (t === 1) dropping = { y: y, to: Math.max(0x30, Math.min(0xB0, V.py)), wait: 3 };   // フラワーは自分では落ちないので下画面が下ろす
    save.shelf[i] = -1; save.drops++; persist(); DS.buzz(45); fly = { i: i, t: t, k: 0 }; burst(slotX(i) + BS / 2, BY + 34, 16, ["#fff", "#ffe060", "#ff9020"]); say(NAME[t] + "を おとした！", 50);
  }

  function update(V, first) {
    if (first) { lastLives = V.lives; prev = null; camX = null; }
    // 取ったかどうか：前回あったアイテムが消え，そのときマリオがすぐそばにいた
    if (prev && prev.pu_flag && prev.pu_id === 0x2E && !(V.pu_flag && V.pu_id === 0x2E) && prev.pu_hi === 1 && playing(V)) {
      var dx = Math.abs(prev.pu_page * 256 + prev.pu_x - CO.px(V)), dy = Math.abs(prev.pu_y - V.py);
      if (dx < 40 && dy < 56) collected(prev.pu_type, prev.status, prev.star);
    }
    // フラワーをゆっくり下ろす
    if (dropping) {
      if (dropping.wait > 0) dropping.wait--;
      else if (!(V.pu_flag && V.pu_id === 0x2E && V.pu_type === 1)) dropping = null;
      else if (dropping.y < dropping.to) { dropping.y = Math.min(dropping.to, dropping.y + 8); DS.write(0xD4, dropping.y); }
      else dropping = null;
    }
    // 記録
    if (lastLives >= 0 && V.lives < lastLives && V.oper === 1) { save.deaths++; persist(); }
    lastLives = V.lives;
    var goal = V.oper === 1 && (V.pstate === 4 || V.pstate === 5) || V.oper === 2;
    if (goal && !cleared) {
      cleared = true;
      var k = key(V), t = timeLeft(V);
      save.clear[k] = (save.clear[k] || 0) + 1; DK.kick("goal");
      if (!(k in save.best) || t > save.best[k]) { save.best[k] = t; say("しんきろく！ のこり " + t, 90); } else say("コース クリア！", 90);
      persist();
    }
    if (!goal && playing(V) && V.pstate === 8) cleared = false;
    prev = { pu_flag: V.pu_flag, pu_id: V.pu_id, pu_type: V.pu_type, pu_page: V.pu_page, pu_x: V.pu_x, pu_y: V.pu_y, pu_hi: V.pu_hi, status: V.status, star: V.star };
    CO.update(V);
  }

  // ---- 地 ----  水中 0，地上 1，地下 2，城 3
  var SKIN = [
    { bg: ["#2c74e8", "#1238a0"], plate: "#0a2470", line: "#58b8ff" }, { bg: ["#5c94fc", "#9cc0ff"], plate: "#7c2c10", line: "#ffd060" },
    { bg: ["#04242c", "#0c5060"], plate: "#04303c", line: "#40d0d8" }, { bg: ["#1c1420", "#4c1810"], plate: "#3c0c08", line: "#ff8040" }];
  function kind(V) { var a = CO.now(V); return a ? a.type : V.oper ? V.atype & 3 : 1; }
  function night(V) { var a = CO.now(V); return !!a && a.type === 1 && a.sky === "#000000"; }
  function backdrop(V) {
    var k = kind(V), n = night(V), c = SKIN[k], g = DS.g, i, x;
    DK.put("bg" + k + n, 0, 0, 320, 240, function (g, w) {
      g.fillStyle = DK.grad(g, 0, 0, 0, 112, n ? ["#050818", "#1c2c60"] : c.bg); g.fillRect(0, 0, 320, 240); var R = DK.rnd(5 + k), i;
      if (n) for (i = 0; i < 60; i++) { g.globalAlpha = 0.3 + R() * 0.7; g.fillStyle = "#fff"; g.fillRect(R() * w, R() * 90, 0.8, 0.8); }
      if (k === 0) for (i = 0; i < 7; i++) { g.globalAlpha = 0.12; g.fillStyle = "#bfe4ff"; x = R() * 320; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 22, 0); g.lineTo(x - 30, 110); g.lineTo(x - 70, 110); g.fill(); }
      if (k === 3) { g.fillStyle = DK.rad(g, 160, 120, 10, 210, ["rgba(255,110,20,.6)", "rgba(255,60,0,0)"]); g.fillRect(0, 0, 320, 120); }
      g.globalAlpha = 1;
    });
    if (k === 0) for (i = 0; i < 9; i++) { x = i * 37 + 12 + Math.sin(DS.tick / 12 + i) * 4; g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 0.8; g.beginPath(); g.arc(x, 105 - (DS.tick * (0.6 + i % 3 * 0.3) + i * 31) % 115, 1.5 + i % 3, 0, 6.3); g.stroke(); }
    if (k === 2) for (i = 0; i < 20; i++) DK.art("brick2", i * 16, 0, 1, { a: 0.5 });
    for (i = 0; i < 20; i++) DK.art("ground" + k, i * 16, 94, 1);                // 棚の足もと
  }
  function hud(V) {
    var t = timeLeft(V), on = V.oper > 0, E = { edge: INK };
    DK.num("WORLD " + (V.world + 1) + "-" + (V.lvl + 1), 6, 5, 1, "w", E);
    DK.artb(V.status === 2 ? "smallF" : "small", 114, 17, 0.8333); DK.num("×" + DS.pad(V.lives + 1 & 255, 2), 122, 5, 1, "w", E);
    DK.artc(((DS.tick >> 2) & 3) === 3 ? "coin" : "coin", 174, 9, 0.8333); DK.num("×" + DS.pad(V.coins, 2, "0"), 180, 5, 1, "#ffe070", E);
    if (on) DK.num("TIME " + DS.pad(t, 3, "0"), 314, 5, 1, on && playing(V) && t < 100 ? (DS.tick & 4 ? "#fff" : "#ff5030") : "w", { edge: INK, al: "right" });
  }

  // ---- 棚 ----
  function boxTex(full, hot) {
    return DK.tex("box" + full + hot, BS + 6, BS + 8, function (g) {
      var s = BS; g.translate(3, 3); g.fillStyle = "rgba(0,0,0,.4)"; DK.rr(g, 1.5, 4, s, s, 6); g.fill();
      g.fillStyle = INK; DK.rr(g, 0, 0, s, s, 6); g.fill();
      DK.rr(g, 1.7, 1.7, s - 3.4, s - 3.4, 4.6); g.fillStyle = full ? DK.grad(g, 0, 0, 0, s, ["#ffe25c", "#ffb01c", "#e87c08"]) : DK.grad(g, 0, 0, 0, s, ["#b8703c", "#8c4818", "#64300c"]); g.fill();
      g.save(); g.clip(); g.fillStyle = full ? "#fff4b0" : "#d89864"; g.fillRect(0, 0, s, 3.4); g.fillRect(0, 0, 3.4, s); g.fillStyle = full ? "#a84c00" : "#401c04"; g.fillRect(0, s - 4, s, 4); g.fillRect(s - 4, 0, 4, s); g.restore();
      [[7.5, 7.5], [s - 7.5, 7.5], [7.5, s - 7.5], [s - 7.5, s - 7.5]].forEach(function (p) { g.fillStyle = "#fff8"; g.fillRect(p[0] - 1.4, p[1] - 1.4, 3.6, 3.6); g.fillStyle = full ? "#8c3c00" : "#2c1000"; g.fillRect(p[0] - 1.8, p[1] - 1.8, 3.2, 3.2); });
      DK.rr(g, 10, 8, s - 20, 50, 5); g.fillStyle = full ? "#8c3c00" : "#401c04"; g.fill(); DK.rr(g, 11.5, 9.5, s - 23, 47, 4); g.fillStyle = full ? DK.rad(g, s / 2, 33, 2, 34, hot ? ["#7cd4ff", "#2468e0", "#101c70"] : ["#58b0ff", "#1c50c8", "#0c1858"]) : "#4c2408"; g.fill();
    });
  }
  function slot(V, i) {
    var g = DS.g, x = slotX(i), y = BY, t = save.shelf[i], full = t >= 0, can = playing(V) && V.pstate === 8 && !V.pu_flag, cx = x + BS / 2, cy = y + 33, k, a, j;
    if (fly && fly.i === i) y -= Math.sin(Math.min(1, fly.k / 6) * 3.14) * 9;
    if (land && land.i === i && land.k > 5) y += Math.sin(Math.min(1, (land.k - 5) / 5) * 3.14) * 4;
    if (shake === i && (k = DK.t("no", 8)) >= 0) x += Math.sin(k * 25) * 3;
    g.drawImage(boxTex(full, full && can), x - 3, y - 3, BS + 6, BS + 8);
    if (full && !(land && land.i === i && land.k < 6)) {
      g.save(); DK.rr(g, x + 11.5, y + 9.5, BS - 23, 47, 4); g.clip(); g.translate(cx, y + 33); g.fillStyle = "rgba(255,255,255," + (can ? 0.2 : 0.07) + ")";
      for (j = 0; j < 8; j++) { a = j * 0.785 + DS.tick / 26; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 50, Math.sin(a) * 50); g.lineTo(Math.cos(a + 0.36) * 50, Math.sin(a + 0.36) * 50); g.fill(); } g.restore();
      DK.artc(ART3[t], cx, y + 33 + (can ? Math.round(Math.sin(DS.tick / 5 + i * 1.3) * 6) / 3 : 0), 2.6667);
      if ((DS.tick + i * 17) % 46 < 8) DK.glint(cx + 14, y + 20, 7, "#fff");
      DK.fitx(NAME[t], cx - 5, y + 59.4, 10.5, "#4c1c00", "center", 42, true); g.fillStyle = "#c02008"; var ty = y + 63 + (can ? DK.pulse(12) * 2 : 0), tx = x + BS - 14.5; g.beginPath(); g.moveTo(tx - 4.5, ty); g.lineTo(tx + 4.5, ty); g.lineTo(tx, ty + 5.5); g.closePath(); g.fill();
    } else if (!full) { g.globalAlpha = 0.45; DK.artc(ART3[i % 3], cx, y + 33, 2, { sil: "#1c0a00" }); g.globalAlpha = 1; DK.fitx("から", cx, y + 60, 9, "#e8b888", "center", 50); }
    DS.hit(i === front() || front() < 0 && i === 0 ? "drop" : "drop:" + i, slotX(i), BY - 2, BP, BS + 4);
  }
  function effects() {
    var g = DS.g, k, i;
    if (land) { k = land.k++; var cx = slotX(land.i) + BS / 2; if (k < 6) DK.artc(ART3[land.t], cx, -24 + (k / 5) * (BY + 57), 2.6667); else if (k === 6) burst(cx, BY + 33, 14, ["#fff", "#80f0ff", "#ffe060"]); if (k > 14) land = null; }
    if (fly) {
      k = fly.k++; var x = slotX(fly.i) + BS / 2, y = BY + 33 - k * k * 0.9 - k * 5;
      g.fillStyle = "rgba(255,244,160," + Math.max(0, 0.75 - k / 14) + ")"; g.beginPath(); g.moveTo(x - 12, BY + 40); g.lineTo(x + 12, BY + 40); g.lineTo(x + 24, 0); g.lineTo(x - 24, 0); g.fill();
      for (i = 3; i > 0; i--) DK.artc(ART3[fly.t], x, y + i * (8 + k * 2), 3, { a: 0.22 }); DK.sticker(ART3[fly.t], x, y, 3.3333, { edge: 1.6, flat: true }); if (k > 12) fly = null;
    }
    sparks = sparks.filter(function (p) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.28; DK.star(p.x, p.y, 4.4 * (1 - p.t / 16), p.c, p.t / 3); return p.t < 15; });
  }

  // ---- 棚の下の帯：ひとこと と ゴールまで ----
  function banner(V) {
    var g = DS.g, k = kind(V), c = SKIN[k], a = CO.now(V), y = 95.3333, on = playing(V) || V.oper === 2; DK.rr(g, 3, y, 314, 14, 5); g.fillStyle = msgT > 0 ? "#ffd838" : c.plate; g.fill(); g.strokeStyle = msgT > 0 ? "#fff" : c.line; g.lineWidth = 1; g.stroke();
    if (msgT > 0) { DK.fitx(msg, 160, y + 1.2, 11, "#a01800", "center", 300, true); return; }
    if (!V.oper) { DK.fitx("ゲームが はじまると さわって おとせる！", 160, y + 1.6, 10.5, "#fff", "center", 300, true); return; }
    DK.fitx(front() >= 0 ? "さわると 上から おちてくる！" : "強いときに 取ると ここに しまえる", 9, y + 1.8, 10, front() >= 0 ? "#ffe890" : "#f4e0d0", "left", 148, true);
    if (!a || !on) return; var x0 = 172, w = 96, r = Math.max(0, Math.min(1, CO.px(V) / CO.goal(a))), gl = a.sub ? "出口" : a.flag ? "旗" : a.type === 3 ? "クッパ" : "出口";
    DS.rect(x0, y + 6, w, 3, "rgba(0,0,0,.55)"); DS.rect(x0, y + 6, w * r, 3, "#ffd838"); DS.rect(x0 + w, y + 2, 1, 9, "#fff"); g.fillStyle = "#38d048"; g.beginPath(); g.moveTo(x0 + w, y + 2); g.lineTo(x0 + w - 7, y + 4.4); g.lineTo(x0 + w, y + 6.8); g.fill();
    DK.artb(V.status === 2 ? "smallF" : "small", x0 + w * r, y + 12, 0.6667); DK.fitx(a.sub ? "おまけの部屋" : "あと " + CO.left(V, a) + " マス", 313, y + 2.2, 9, "#fff", "right", 41, true);
  }
  var SHOW = ["地形だけ", "てき だけ", "ぜんぶ 見せる"];
  function eye(x, y, w) {
    var g = DS.g, m = save.show; DK.rr(g, x, y, w, 16, 8); g.fillStyle = "rgba(16,10,24,.82)"; g.fill(); g.strokeStyle = m ? "#ffe060" : "#b0b0b8"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x + 5, y + 8); g.quadraticCurveTo(x + 11, y + 1.5, x + 17, y + 8); g.quadraticCurveTo(x + 11, y + 14.5, x + 5, y + 8); g.fill(); g.fillStyle = m === 2 ? "#e03010" : m ? "#2868e0" : "#888"; g.beginPath(); g.arc(x + 11, y + 8, 2.6, 0, 6.3); g.fill(); if (!m) { g.strokeStyle = "#ff5040"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 5, y + 13); g.lineTo(x + 17, y + 3); g.stroke(); }
    DK.fitx(SHOW[m], x + 20 + (w - 24) / 2, y + 2.8, 9, m ? "#ffe890" : "#c8c8d0", "center", w - 26, true); DS.hit("show", x - 4, y - 5, w + 8, 27);
  }
  function drawItems(V) {
    var g = DS.g, i, a = CO.now(V), sx = 0, sy = 109.6667, sh = 104.3333, s = 2 / 3; backdrop(V);
    for (i = 0; i < N; i++) slot(V, i);
    // 先の図
    if (V.oper && a) {
      var tx = Math.max(0, Math.min(Math.max(0, a.width - 480), CO.px(V) - 84)), ty = V.phi === 1 && V.py - 32 < 76 ? Math.max(0, V.py - 32 - 24) : 52; if (camX === null || Math.abs(camX - tx) > 400) { camX = tx; camY = ty; } camX += (tx - camX) * 0.45; camY += (ty - camY) * 0.3;
      var ox = Math.round(camX * 2) / 2, oy = Math.round(camY * 2) / 2; CO.view(V, sx, sy, 320, sh, s, ox, oy, save.show, { es: 1 });
      var ex = (CO.cam(V) + 256 - ox) * s; if (ex > 0 && ex < 312 && !a.sub) { g.fillStyle = "rgba(255,240,120,.10)"; g.fillRect(ex, sy, 320 - ex, sh); g.strokeStyle = "#fff"; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(ex, sy); g.lineTo(ex, sy + sh); g.stroke(); g.setLineDash([]); g.fillStyle = "#fff"; var q = DK.pulse(14) * 3; DK.rr(g, ex, sy + sh - 14, 46, 13, 0); g.fill(); g.beginPath(); g.moveTo(ex + 46, sy + sh - 14); g.lineTo(ex + 54 + q, sy + sh - 7.5); g.lineTo(ex + 46, sy + sh - 1); g.fill(); DK.fitx("この先", ex + 24, sy + sh - 13, 10, "#c02008", "center", 40, true); }
      if (a.sub) DK.txt(CO.destName(a.ptr), 8, sy + 4, 11, "#ffe890", "left", INK, 3);
    } else {
      a = CO.first(); if (a) CO.view(V, sx, sy, 320, sh, s, DS.tick * 0.7 % (a.width - 480), 52, 1, { area: a, demo: true, es: 1 }); else DS.rect(0, sy, 320, sh, "#6888fc");
    }
    DS.rect(0, sy, 320, 1, INK); eye(222, sy + 4, 94);
    DS.hit("goto", 0, sy + 30, 320, sh - 30);
    banner(V); effects(); var t = DK.t("get", 14); if (t >= 0) { g.fillStyle = "rgba(255,255,255," + 0.5 * (1 - t) + ")"; g.fillRect(0, sy, 320, sh); }
  }

  // ---- コース ----
  var ZOOM = ["ぜんたい", "ひろく", "ちかく"];
  function drawMap(V) {
    var g = DS.g, a = V.oper ? CO.now(V) : null, k = kind(V), live = !!a, i; if (!a) a = CO.first();
    DK.bg("grid", { key: "m" + k, c: ["#0c3c8c", "#2c4c9c", "#083c48", "#401818"][k], c2: ["#081c50", "#182858", "#041c24", "#180808"][k] });
    if (!a) return;
    var opt = live ? {} : { area: a, demo: true }, T = 41, B = 212;
    DK.num(live ? "WORLD " + key(V) : "WORLD 1-1", 8, 6, 1.3333, "w", { edge: INK }); DK.fitx(live ? (a.sub ? CO.destName(a.ptr) : "ゴールまで あと " + CO.left(V, a) + " マス") : "コースの全体図", 8, 22, 10.5, "#ffe890", "left", 118, true);
    for (i = 0; i < 3; i++) DK.btn("zoom:" + i, 130 + i * 32, 4, 31, 17, ZOOM[i], zoom === i, { c: "#3c50a0", c2: "#202c60", ink: "#e0e8ff", on: "#ffe060", on2: "#f0a020", z: 9 }); eye(226, 4, 90);
    if (zoom === 2) { var ox = Math.max(0, Math.min(a.width - 390, CO.px(V) - 90)); T = 25; CO.view(V, 0, 38, 320, 174, 5 / 6, live ? ox : DS.tick % 2000, 0, save.show, opt); }
    else if (zoom === 1) { CO.view(V, 0, 62, 320, 104, 0.5, live ? Math.max(0, Math.min(a.width - 640, CO.px(V) - 200)) : DS.tick % 2000, 0, save.show, Object.assign({ es: 2 / 3, ms: 2 / 3 }, opt)); }
    else {
      // 段に折り返して全部見せる
      var rows = a.width > 4400 ? 4 : a.width > 2600 ? 3 : a.width > 1300 ? 2 : 1, per = Math.ceil(a.width / rows), sc = Math.min(312 / per, (B - T - 4 * rows) / rows / 208), rh = 208 * sc, w = per * sc, x0 = (320 - w) / 2, gap = (B - T - rows * rh) / (rows + 1);
      for (i = 0; i < rows; i++) {
        var yy = T + gap + i * (rh + gap), ww = Math.min(per, a.width - i * per) * sc; DS.rect(x0 - 1.5, yy - 1.5, ww + 3, rh + 3, "#fff"); CO.view(V, x0, yy, ww, rh, sc, i * per, 0, save.show, Object.assign({ small: true, all: true, es: 0.4 }, opt));
        if (i < rows - 1) { g.fillStyle = "#ffe060"; g.beginPath(); g.moveTo(x0 + ww - 7, yy + rh / 2 - 5); g.lineTo(x0 + ww, yy + rh / 2); g.lineTo(x0 + ww - 7, yy + rh / 2 + 5); g.fill(); }
      }
      if (live) {
        var px = CO.px(V), r = Math.max(0, Math.min(rows - 1, Math.floor(px / per))), mx = x0 + (px + 8 - r * per) * sc, my = T + gap + r * (rh + gap) + Math.max(17, Math.min(208 * sc, (V.phi === 1 ? V.py : V.phi > 1 ? 208 : 0) * sc)), cw = 256 * sc, c0 = x0 + (CO.cam(V) - r * per) * sc;
        g.strokeStyle = "#fff"; g.lineWidth = 1; g.strokeRect(Math.max(x0, c0), T + gap + r * (rh + gap), Math.min(cw, x0 + w - c0), rh);
        g.strokeStyle = "#ff3010"; g.lineWidth = 1.6; g.beginPath(); g.arc(mx, my - 6, 9 + DK.pulse(14) * 3, 0, 6.3); g.stroke(); DK.sticker(V.status === 2 ? "smallF" : "small", mx, my - 7, 1, { edge: 1.1, flat: true });
      }
    }
    if (zoom) { var gy = 188, r2 = CO.px(V) / CO.goal(a); if (zoom === 1) { DS.rect(20, gy, 280, 4, "#0008"); if (live) { DS.rect(20, gy, 280 * Math.min(1, r2), 4, "#ffd838"); DK.artb("small", 20 + 280 * Math.min(1, r2), gy + 6, 1.3333); } DS.rect(300, gy - 14, 1.5, 20, "#fff"); g.fillStyle = "#38d048"; g.beginPath(); g.moveTo(300, gy - 14); g.lineTo(288, gy - 10); g.lineTo(300, gy - 6); g.fill(); } }
    DS.hit("zoom", 0, T, 320, B - T);
  }

  // ---- 記録 ----
  function drawRecord(V) {
    var g = DS.g, w, l, n = 0, kk; backdrop(V); DS.rect(0, 0, 320, 240, "rgba(10,10,40,.45)"); for (kk in save.clear) n++;
    DK.card(6, 5, 308, 146, { kind: "paper", c: "#fff4d0", c2: "#f4dca0", line: "#a06020", r: 5, key: "rec", seed: 3 });
    DK.fitx("クリアしたときの のこりタイム", 16, 11, 11.5, "#a01800", "left", 190, true); DK.fitx("クリア " + n + " / 32", 304, 11, 11.5, INK, "right", 90, true);
    for (w = 0; w < 8; w++) {
      var y = 30 + (w % 4) * 29, x = 14 + (w >> 2) * 150; DK.rr(g, x, y, 24, 25, 4); g.fillStyle = V.oper && V.world === w ? "#e03810" : "#c08850"; g.fill(); DK.num(w + 1, x + 12, y + 7, 1.3333, "w", { al: "center" });
      for (l = 0; l < 4; l++) { var k = (w + 1) + "-" + (l + 1), bx = x + 27 + l * 29.5, cur = V.oper && V.world === w && V.lvl === l, ok = k in save.best; DK.rr(g, bx, y, 27.5, 25, 3); g.fillStyle = ok ? "#58c840" : cur ? "#fff" : "rgba(160,96,32,.18)"; g.fill(); if (cur) { g.strokeStyle = "#e03810"; g.lineWidth = 1.6; g.stroke(); } DS.sys(k, bx + 13.7, y + 2, 8, ok ? "#0c4000" : "#a08050", "center"); DK.num(ok ? DS.pad(save.best[k], 3, "0") : "--", bx + 13.7, y + 13, 1, ok ? "w" : "#c8a878", { al: "center" }); }
    }
    [["small", "やられた", save.deaths], ["mush", "しまった", save.stocked], ["star", "おとした", save.drops]].forEach(function (r, i) {
      var x = 6 + i * 104; DK.card(x, 156, 100, 52, { c: "#fff8e0", c2: "#f0d090", line: "#a06020", r: 5, key: "st" }); DK.artb(r[0], x + 23, 200, 2); DS.sys(r[1], x + 92, 161, 10, "#a05010", "right"); DK.num(r[2], x + 92, 180, 2, INK, { al: "right" });
    });
  }

  DS.dbg = function () { return { shelf: save.shelf, show: save.show, zoom: zoom, area: (CO.now(DS.V) || {}).ptr }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOPQRSTUV", "WXYZ \u0000\u0000\u0000-×\u0000!"], daku: "none" },
    init: function (V) {
      var d = { oper: 0, task: 0, pstate: 0, status: 0, world: 0, lvl: 0, area: 0, atype: 1, lives: 2, coins: 0, t0: 0, t1: 0, t2: 0, ppage: 0, px: 40, py: 176, phi: 1,
                spage: 0, sx: 0, pu_flag: 0, pu_id: 0, pu_type: 0, pu_page: 0, pu_x: 0, pu_y: 0, pu_hi: 0, star: 0, adl: 0, adh: 0, hard: 0, hard1: 0, face: 1, air: 0 };
      for (var i = 0; i < 5; i++) ["f", "e", "ep", "ex", "ey"].forEach(function (n) { d[n + i] = 0; });
      for (var k in d) if (!(k in V)) V[k] = d[k];
      var q = DS.q.get("stock"); if (q) q.split(",").forEach(function (t, i) { if (i < N) save.shelf[i] = +t; });
    },
    update: update,
    draw: function (g, V) {
      if (msgT > 0) msgT--;
      [drawItems, drawMap, drawRecord][tab](V);
      if (tab === 0) hud(V);
      DK.tabs(TABS, tab, { bg: INK, on: "#ffe25c", on2: "#f0a020", off: "#c83818", off2: "#801c08", inkOn: "#801800", inkOff: "#ffe8c8", line: INK, icons: ["mush", "hill", "coin"], z: 13 });
    },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "drop") drop(DS.V, Math.max(0, front()));
      else if (id.indexOf("drop:") === 0) drop(DS.V, +id.slice(5));
      else if (id === "show") { save.show = (save.show + 2) % 3; persist(); }
      else if (id === "goto") tab = 1;
      else if (id === "zoom") zoom = (zoom + 1) % 3;
      else if (id.indexOf("zoom:") === 0) zoom = +id.slice(5);
    }
  });
})();
