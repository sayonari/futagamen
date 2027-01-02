/* 星のカービィ（ゲームボーイ）：部屋の全体図・元気のビン・ステージえらび．
 * 部屋の図は，ゲームが $C100 に広げている部屋のマス（幅 $D03F × 高さ $D040）と $C600 のマスの絵の組み合わせ，それに VRAM の絵から，その場で組み立てる（素材のファイルは無い） */
(function () {
  "use strict";
  var INK = "#4a2038", TABS = ["ちず", "元気のビン", "ステージ"], MAX = 12;
  var STAGE = ["グリーン グリーンズ", "キャッスル ロロロ", "フロート アイランズ", "バブリー クラウズ", "デデデ大王の城"], SCOL = ["#58b848", "#c86848", "#38a8c8", "#8888d8", "#b05890"];
  var TONES = [["ピンク", [0xFFFAF4FF, 0xFFC49CF4, 0xFF8040C0, 0xFF381040]], ["みどり", [0xFFD0F8E0, 0xFF70C088, 0xFF566834, 0xFF201808]], ["しろくろ", [0xFFFFFFFF, 0xFFB4B4B4, 0xFF646464, 0xFF101010]]];      // 0xAABBGGRR
  var tab = +(DS.q.get("tab") || 0), near = DS.q.get("near") === "1", msg = "", msgT = 0, room = null, busy = false, age = 0, who = null, whoB = false, camX = null, last = null, pick = -1, face = null, fly = [], shape = "";
  var save = Object.assign({ jar: 0, auto: false, tone: 0, far: 0, best: 0, stage: {}, deaths: 0, used: 0 }, DS.load("kirbygb_ds", {}));
  function persist() { DS.save("kirbygb_ds", save); }
  function say(s, t) { msg = s; msgT = t || 50; }
  function live(V) { return V.rw > 0 && V.rh > 0 && V.lives > 0; }
  function title(V) { return !V.rw && !V.lives; }
  function score(V) { return (V.s0 * 10000 + V.s1 * 1000 + V.s2 * 100 + V.s3 * 10 + V.s4) * 10; }
  function cx(V) { return (V.bx - 1) * 16 + (V.scx & 15); }
  function cy(V) { return (V.by - 1) * 16 + (V.scy & 15); }

  // ---- 部屋の図 ----
  function load(V) {
    busy = true; var w = V.rw, h = V.rh, n = w * h, sh = shape, tone = TONES[save.tone][1];
    VR.many([[0xC100, 0x500], [0xC600, 0x400], [VR.VRAM, 0x2000], [0xFF40, 1], [0xFF47, 1]], function (a) {
      busy = false; if (!a || n > 0x500 || sh !== shape) return; var key = sum(a[0], n) + ":" + sum(a[1], 0x400) + ":" + sum(a[2], 0x1800) + ":" + save.tone + ":" + a[4][0] + sh; if (room && room.key === key) return;
      if (a[4][0] === 0 || a[4][0] === 0xFF) return;      // 場面の切り替えで真っ白・真っ黒の間は写さない
      var p = VR.pic(w * 16, h * 16), pal = VR.shade(a[4][0], tone), hi = a[3][0] & 16;
      for (var i = 0; i < n; i++) for (var k = 0; k < 4; k++) { var t = a[1][a[0][i] * 4 + k]; VR.gb(p, a[2], (hi || t > 127 ? t : t + 256) * 16, pal, (i % w) * 16 + (k & 1) * 8, (i / w | 0) * 16 + (k >> 1) * 8); }
      room = { key: key, shape: sh, c: p.done(), w: w * 16, h: h * 16, m: a[0].slice(0, n) };
    });
  }
  function sum(b, n) { var s = 7; for (var i = 0; i < n; i++) s = (s * 31 + b[i]) >>> 0; return s; }
  // いま出ている人物（OAM）．カービィのまわりは顔の絵としても覚えておく
  function people(V) {
    if (whoB) return; whoB = true;
    VR.many([[0xFE00, 160], [VR.VRAM, 0x1000], [0xFF48, 2], [0xFF40, 1]], function (a) {
      whoB = false; if (!a || !live(DS.V)) return; var p = VR.pic(160, 144), o = a[0], tone = TONES[save.tone][1], pals = [VR.shade(a[2][0], tone), VR.shade(a[2][1], tone)], tall = a[3][0] & 4;
      for (var i = 39; i >= 0; i--) { var y = o[i * 4] - 16, x = o[i * 4 + 1] - 8, n = o[i * 4 + 2], f = o[i * 4 + 3]; if (y <= -16 || y >= 128 || x <= -8 || x >= 160) continue; if (tall) { n &= 254; VR.gb(p, a[1], (n + (f & 64 ? 1 : 0)) * 16, pals[f >> 4 & 1], x, y, f & 32, f & 64, true); VR.gb(p, a[1], (n + (f & 64 ? 0 : 1)) * 16, pals[f >> 4 & 1], x, y + 8, f & 32, f & 64, true); } else VR.gb(p, a[1], n * 16, pals[f >> 4 & 1], x, y, f & 32, f & 64, true); }
      var c = p.done(); who = { c: c, x: cx(V), y: cy(V) };
      if (age % 5 === 0 && V.hp > 0) { var q = document.createElement("canvas"); q.width = 20; q.height = 20; q.getContext("2d").drawImage(c, V.kx - 10, V.ky - 18, 20, 20, 0, 0, 20, 20); face = q; }
    });
  }

  function update(V, first) {
    age++; var on = live(V), s = V.stage + ":" + V.roomno + ":" + V.rw + "x" + V.rh; if (on && s !== shape) { shape = s; room = null; camX = null; }
    if (on && !busy && (!room || age % 10 === 0)) load(V);
    if (on && tab === 0 && age % 2 === 0) people(V); if (on && !face) people(V);
    if (!on) { who = null; }
    if (title(V) && pick >= 0) { if (V.stage !== pick) DS.write(0xD03B, pick); }
    if (on && pick >= 0) pick = -1;
    if (on && V.stage < 5 && V.stage > save.far) { save.far = V.stage; persist(); }
    if (on) { var sc = score(V); if (sc > save.best) { save.best = sc; if (age % 40 === 0) persist(); } }
    if (last && !first && on) {
      if (V.lives < last.lives && last.lives < 100 && last.on) { save.deaths++; persist(); }
      if (save.auto && V.hp === 1 && last.hp > 1 && save.jar > 0) { var n = Math.min(save.jar, V.hpmax - V.hp); give(V, n); say("あぶない！ ビンから " + n + "つ 足した", 80); }
    }
    last = { hp: V.hp, lives: V.lives, on: on };
  }
  function give(V, n) { save.jar -= n; save.used += n; V.hp += n; DS.write(0xD086, V.hp); persist(); DS.buzz(20); for (var i = 0; i < n; i++) fly.push({ k: -i * 3, up: true }); }
  function take(V) { save.jar++; V.hp--; DS.write(0xD086, V.hp); persist(); DS.buzz(20); fly.push({ k: 0, up: false }); }

  // ---- 部品 ----
  function backdrop(k) {
    DK.put("bg" + k, 0, 0, 320, 240, function (g, w, h) {
      g.fillStyle = DK.grad(g, 0, 0, 0, 214, k ? ["#ffe4f0", "#ffc4dc", "#ff9cc4"] : ["#c8ecff", "#e8f8ff", "#fff0f8"]); g.fillRect(0, 0, w, h); var R = DK.rnd(4), i;
      for (i = 0; i < 22; i++) { g.save(); g.translate(R() * 320, R() * 214); g.rotate(R() * 2); g.globalAlpha = 0.5; g.fillStyle = k ? "#fff" : "#ffd8ec"; g.beginPath(); for (var j = 0; j < 10; j++) { var a = j * 0.6283, r = (j & 1 ? 0.45 : 1) * (3 + R() * 6); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); }
    });
  }
  function heart(x, y, s, full) {      // 体力の玉
    var g = DS.g; g.fillStyle = INK; g.beginPath(); g.arc(x, y, s + 1.2, 0, 6.3); g.fill(); g.fillStyle = full ? DK.rad(g, x - s * 0.3, y - s * 0.3, 0.5, s * 1.3, ["#ffe0ec", "#ff5c98", "#d82468"]) : "#e8c8d8"; g.beginPath(); g.arc(x, y, s, 0, 6.3); g.fill(); if (full) { g.fillStyle = "rgba(255,255,255,.8)"; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.24, 0, 6.3); g.fill(); }
  }
  function head(V) {
    var g = DS.g, i, on = live(V); DK.card(4, 3, 312, 21, { c: "#ff86b4", c2: "#ec4c88", line: "#fff", r: 9, key: "h" });
    if (!on) { DK.fitx(title(V) ? "ほしのカービィ 2画面" : "・・・", 14, 8, 12, "#fff", "left", 160, true); return; }
    DK.fitx(STAGE[V.stage] || "", 12, 8, 11.5, "#fff", "left", 104, true); for (i = 0; i < V.hpmax; i++) heart(126 + i * 12, 13.5, 4, i < V.hp);
    if (V.boss) { DK.tag("ボス " + V.boss, 200, 5.4, { bg: "#6c2c88", z: 9.5 }); } else DK.fitx("のこり " + Math.max(0, V.lives - 1), 204, 8.4, 11, "#fff", "left", 44, true); DK.fitx(score(V) + " 点", 308, 8, 11.5, "#fff", "right", 60, true);
  }
  function me(x, y, s) { var g = DS.g, q = DK.pulse(14) * 2; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, s + q, 0, 6.3); g.stroke(); g.strokeStyle = "#f02070"; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, s + q, 0, 6.3); g.stroke(); }
  function pic(V, x, y, w, h, s, ox, oy) {      // 部屋の図の (ox, oy) からを枠に描く
    var g = DS.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = s < 1; g.drawImage(room.c, x - ox * s, y - oy * s, room.w * s, room.h * s); if (who) g.drawImage(who.c, x + (who.x - ox) * s, y + (who.y - oy) * s, 160 * s, 144 * s); g.restore();
  }

  // ---- 1．ちず ----
  function drawMap(V) {
    backdrop(0); head(V); var g = DS.g, i, X = 6, Y = 45, W = 308, H = 165;
    DK.btn("near:0", 6, 27, 52, 15, "ぜんたい", !near, { c: "#a0a8e0", c2: "#7078c0", on: "#ffe878", on2: "#f8c040", z: 9.5 }); DK.btn("near:1", 61, 27, 52, 15, "ちかく", near, { c: "#a0a8e0", c2: "#7078c0", on: "#ffe878", on2: "#f8c040", z: 9.5 });
    DK.fitx("いろ", 214, 30, 9.5, INK, "right", 30, true); TONES.forEach(function (t, k) { var x = 219 + k * 32; DK.rr(g, x, 27, 29, 14, 7); g.fillStyle = save.tone === k ? "#fff" : "rgba(255,255,255,.4)"; g.fill(); if (save.tone === k) { g.strokeStyle = "#f02070"; g.lineWidth = 1.2; g.stroke(); } [0, 1, 2, 3].forEach(function (j) { var c = t[1][j]; g.fillStyle = "rgb(" + (c & 255) + "," + (c >> 8 & 255) + "," + (c >> 16 & 255) + ")"; g.fillRect(x + 5 + j * 5, 30, 5, 8); }); DS.hit("tone:" + k, x - 1, 24, 31, 19); });
    if (!live(V) || !room) { DK.card(X, Y, W, H, { c: "#fff8fc", c2: "#ffe0ee", line: "#ff90b8", r: 10, key: "w" }); DK.fitx(title(V) ? "START を おすと 部屋の 全体図が 出ます" : "部屋を うつしています…", 160, 112, 13, INK, "center", 280, true); if (title(V)) DK.fitx("「ステージ」で はじめる所を えらべます", 160, 134, 11, "#c04878", "center", 280); if (face) { g.imageSmoothingEnabled = false; g.drawImage(face, 140, 62 + Math.sin(DS.tick / 6) * 3, 40, 40); } return; }
    var kx = cx(V) + V.kx, ky = cy(V) + V.ky - 8;
    if (near) {
      var s = room.h * 1.25 <= H ? 1.25 : 1, vw = W / s, vh = Math.min(H / s, room.h), tx = Math.max(0, Math.min(room.w - vw, kx - vw * 0.4)); if (room.w < vw) tx = (room.w - vw) / 2; camX = camX === null || Math.abs(camX - tx) > 300 ? tx : camX + (tx - camX) * 0.35; var oy = Math.max(0, Math.min(room.h - vh, ky - vh / 2)), y = Y + (H - vh * s) / 2;
      DS.rect(X - 2, y - 2, W + 4, vh * s + 4, INK); DS.rect(X, y, W, vh * s, "#fff"); pic(V, X, y, W, vh * s, s, camX, oy); g.save(); g.beginPath(); g.rect(X, y, W, vh * s); g.clip(); g.strokeStyle = "rgba(240,32,112,.8)"; g.lineWidth = 1.2; g.setLineDash([5, 4]); g.strokeRect(X + (cx(V) - camX) * s, y + (cy(V) - oy) * s, 160 * s, 128 * s); g.setLineDash([]); g.restore();
    } else {
      var best = null, r; for (r = 1; r <= 8; r++) { var per = Math.ceil(room.w / 16 / r) * 16, q = Math.min(1.25, W / per, (H - 5 * (r - 1)) / r / room.h); if (!best || q > best.s + 0.001) best = { r: r, s: q, per: per }; }
      var rh = room.h * best.s, gap = Math.min(8, (H - best.r * rh) / (best.r + 1)), y0 = Y + (H - best.r * rh - gap * (best.r - 1)) / 2, x0 = X + (W - best.per * best.s) / 2;
      for (i = 0; i < best.r; i++) { var ox = i * best.per, ww = Math.min(best.per, room.w - ox) * best.s, yy = y0 + i * (rh + gap); if (ww <= 0) break; DS.rect(x0 - 1.6, yy - 1.6, ww + 3.2, rh + 3.2, "#fff"); pic(V, x0, yy, ww, rh, best.s, ox, 0); if (kx >= ox && kx < ox + best.per) { g.strokeStyle = "rgba(240,32,112,.55)"; g.lineWidth = 1; var a = Math.max(x0, x0 + (cx(V) - ox) * best.s); g.strokeRect(a, yy + cy(V) * best.s, Math.min(160 * best.s, x0 + ww - a), Math.min(rh, 128 * best.s)); me(x0 + (kx - ox) * best.s, yy + ky * best.s, 9 * Math.max(0.6, best.s)); } }
    }
    DS.hit("near", X, Y, W, H);
  }

  // ---- 2．元気のビン ----
  function drawJar(V) {
    backdrop(1); head(V); var g = DS.g, i, on = live(V), full = V.hp >= V.hpmax;
    // ビン
    var x = 112, y = 44, w = 96, h = 160; g.fillStyle = "rgba(120,30,70,.25)"; g.beginPath(); g.ellipse(160, 204, 54, 6, 0, 0, 6.3); g.fill(); DK.rr(g, x, y + 14, w, h - 14, 20); g.fillStyle = "rgba(255,255,255,.55)"; g.fill();
    g.save(); g.clip(); var lv = (h - 26) * save.jar / MAX; g.fillStyle = "rgba(255,120,170,.35)"; g.beginPath(); g.moveTo(x, y + h); for (i = 0; i <= 12; i++) g.lineTo(x + i * 8, y + h - lv + Math.sin(DS.tick / 7 + i) * 1.6); g.lineTo(x + w, y + h); g.fill(); g.restore();
    for (i = 0; i < save.jar; i++) heart(x + 21 + i % 3 * 27, y + h - 18 - (i / 3 | 0) * 32 + Math.sin(DS.tick / 9 + i * 2) * 1.5, 11, true);
    DK.rr(g, x, y + 14, w, h - 14, 20); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.strokeStyle = "#f07ca8"; g.lineWidth = 1; g.stroke(); DK.rr(g, x + 14, y, w - 28, 16, 5); g.fillStyle = DK.grad(g, 0, y, 0, y + 16, ["#ffe88c", "#f0a838"]); g.fill(); g.strokeStyle = INK; g.stroke(); g.fillStyle = "rgba(255,255,255,.65)"; DK.rr(g, x + 8, y + 32, 6, 74, 3); g.fill();
    DK.fitx(save.jar + " / " + MAX, 160, y + 2, 11, INK, "center", 60, true);
    // しまう・だす
    var a = on && V.hp > 1 && save.jar < MAX, b = on && !full && save.jar > 0;
    [["take", 8, "しまう", "元気を 1つ ビンへ", a, "#58b0f0", "#2878c8"], ["give", 216, "だす", "ビンから 1つ もどす", b, "#ff70a0", "#d83070"]].forEach(function (q) {
      DK.card(q[1], 44, 96, 76, { c: q[4] ? q[5] : "#c8b8c4", c2: q[4] ? q[6] : "#a898a4", line: "#fff", r: 14, key: "b" }); DK.fitx(q[2], q[1] + 48, 60, 21, "#fff", "center", 84, true); DK.fitx(q[3], q[1] + 48, 94, 9.5, "#fff", "center", 88); DS.hit(q[0], q[1], 44, 96, 76);
    });
    DK.card(216, 128, 96, 76, { c: save.auto ? "#fff0a0" : "#fff8fc", c2: save.auto ? "#ffd050" : "#f4dce8", line: "#fff", r: 14, key: "a" }); DK.fitx("おまもり", 264, 134, 12, INK, "center", 84, true); DK.rr(g, 240, 153, 48, 20, 10); g.fillStyle = save.auto ? "#40c060" : "#b0a0ac"; g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(save.auto ? 278 : 250, 163, 8, 0, 6.3); g.fill(); DK.fitx("のこり1で じどうで だす", 264, 183, 9, INK, "center", 88); DS.hit("auto", 216, 128, 96, 76);
    DK.card(8, 128, 96, 76, { c: "#fff8fc", c2: "#ffdcea", line: "#fff", r: 14, key: "s" }); if (face) { g.imageSmoothingEnabled = false; g.drawImage(face, 36, 130, 40, 40); } DK.fitx(msgT > 0 ? msg : on ? full ? "まんたん！" : "あと " + (V.hpmax - V.hp) + "つで まんたん" : "ゲームが はじまったら つかえます", 56, 178, 10, msgT > 0 ? "#d82468" : INK, "center", 88, true); DK.fitx("つかった数 " + save.used, 56, 192, 8.5, "#a06080", "center", 88);
    fly = fly.filter(function (f) { f.k++; if (f.k < 0) return true; var t = f.k / 12, x0 = f.up ? 160 : 156, y0 = f.up ? 110 : 14, x1 = f.up ? 156 : 160, y1 = f.up ? 14 : 110; heart(x0 + (x1 - x0) * t + Math.sin(t * 3.14) * 34, y0 + (y1 - y0) * t, 9, true); return f.k < 12; });
  }

  // ---- 3．ステージ ----
  function drawStage(V) {
    backdrop(1); head(V); var g = DS.g, i, t = title(V); DK.fitx(t ? (pick >= 0 ? "START を おすと「" + STAGE[pick] + "」から！" : "行ったことの ある ステージから はじめられます") : "ステージは タイトル画面で えらべます", 160, 29, 11.5, INK, "center", 306, true);
    for (i = 0; i < 5; i++) {
      var y = 46 + i * 26.5, ok = i <= save.far, on = t ? pick === i : live(V) && V.stage === i; DK.card(8, y, 214, 23, { c: ok ? on ? "#fff" : "#fff4fa" : "#d8c4d0", c2: ok ? on ? "#ffe890" : "#ffe0ee" : "#c0acb8", line: on ? "#f02070" : "#fff", lw: on ? 2 : 1, r: 11, key: "st" + on }); g.fillStyle = ok ? SCOL[i] : "#a090a0"; g.beginPath(); g.arc(21, y + 11.5, 8.4, 0, 6.3); g.fill(); DK.fitx(String(i + 1), 21, y + 5.4, 12, "#fff", "center", 14, true); DK.fitx(ok ? STAGE[i] : "？？？", 36, y + 5.4, 12, ok ? INK : "#806878", "left", 140, true);
      if (on) DK.star(208, y + 11.5, 7, "#ffb020", DS.tick / 20); if (ok) DS.hit("stage:" + i, 8, y, 214, 23);
    }
    DK.card(230, 46, 82, 129, { c: "#fff8fc", c2: "#ffdcea", line: "#fff", r: 12, key: "rc" }); [["さいこう点", save.best], ["やられた", save.deaths + " 回"], ["ビンを 使った", save.used + " つ"]].forEach(function (q, k) { DK.fitx(q[0], 271, 52 + k * 41, 10, "#c04878", "center", 74, true); DK.fitx(String(q[1]), 271, 66 + k * 41, 15, INK, "center", 74, true); });
    DK.fitx(t ? "えらばなければ，いつもどおり はじめから" : "このゲームには セーブが ないので，次に 遊ぶとき 便利です", 160, 187, 10.5, "#a04870", "center", 300);
  }

  DS.dbg = function () { return { jar: save.jar, room: room ? [room.w / 16, room.h / 16] : null, pick: pick, far: save.far }; };
  DS.start({
    assets: {}, font: { rows: [], daku: "none" },
    init: function (V) { ["stage", "roomno", "rw", "rh", "bx", "by", "scx", "scy", "kx", "ky", "hp", "lives", "boss", "s0", "s1", "s2", "s3", "s4", "lcdc", "bgp"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); if (!("hpmax" in V)) V.hpmax = 6; },
    update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; [drawMap, drawJar, drawStage][tab](V); DK.tabs(TABS, tab, { bg: "#d84880", on: "#fff8fc", on2: "#ffd8e8", off: "#f890b8", off2: "#e86898", inkOn: "#c01860", inkOff: "#fff", line: "#fff", z: 12.5 }); },
    tap: function (id) {
      var V = DS.V; if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "near") { near = !near; camX = null; } else if (id.indexOf("near:") === 0) { near = id === "near:1"; camX = null; }
      else if (id.indexOf("tone:") === 0) { save.tone = +id.slice(5); persist(); if (live(V) && !busy) load(V); }
      else if (id === "auto") { save.auto = !save.auto; persist(); DS.buzz(15); }
      else if (id === "take") { if (!live(V)) say("ゲームの とちゅうで"); else if (V.hp <= 1) say("元気が たりないよ"); else if (save.jar >= MAX) say("ビンが いっぱい"); else { take(V); say("しまった！"); } }
      else if (id === "give") { if (!live(V)) say("ゲームの とちゅうで"); else if (V.hp >= V.hpmax) say("もう まんたん"); else if (!save.jar) say("ビンが からっぽ"); else { give(V, 1); say("げんき アップ！"); } }
      else if (id.indexOf("stage:") === 0) { if (title(V)) { var k = +id.slice(6); pick = pick === k ? -1 : k; if (pick < 0) DS.write(0xD03B, 0); DS.buzz(15); } else say(""); }
    }
  });
})();
