/* ZANZO DRIVE・計器盤．GPL-3.0-or-later
 * 本体の $0700〜 を読んで描く．探知機にさわると，残像を出す・動かす注文を $07D0〜 に書く（中身は docs/state_block.md）． */
(function () {
  "use strict";
  var PANEL = "#4f9f97", DEEP = "#2b6560", PALE = "#8fd0c6", INK = "#1b2a33", CREAM = "#f7efd8", ORANGE = "#f07a2a", RED = "#c93424", MAG = "#ff74dc", PHOS = "#86f5a0", GOLD = "#f2b632", BLACK = "#11181a";
  var ZD = window.ZD, AT = ZD.at, SKY = ["暁の雲海", "結晶洞", "溶鉱都市", "潮流回廊", "虚数宙域"], BOSS = ["天輪機ガランドウ", "晶蛇ミズチ", "炉心ヘパイトス", "潮母ウミツキ", "虚核ゼロ"], DIF = ["やさしい", "ふつう", "むずかしい"];
  var WPN = ["", "単発", "連装", "拡散"];
  // 探知機の枠：ゲームの 256x216（y 24〜240）を写す
  var SX = 11, SY = 57, K = 0.70, SW = 256 * K, SH = 216 * K, BTN = { x: 208, y: 161, w: 104, h: 45 };
  var B = [], g, finger = null, lastSend = 0, lastBeat = -99, auto = DS.load("zanzo.auto", false), rec = DS.load("zanzo.rec", { hi: [0, 0, 0, 0, 0, 0], reach: 0, clear: [0, 0, 0] }), note = "", noteT = 0, used = DS.load("zanzo.used", false);
  var ease = {}, evLast = -1, booms = [], shake = 0, odo = [0, 0, 0, 0, 0, 0], prev = {}, press = {}, wantHi = 0, chartX = null, seenT = {}, kick = 0;
  var now = function () { return Date.now() / 1000; };
  function v(n, i) { var a = AT["sb_" + n] || AT["cm_" + n]; return a ? (B[a[0] + (i || 0)] || 0) : 0; }
  function v2(n) { return v(n) + 256 * v(n, 1); }
  function at(n) { return ZD.base + (AT["cm_" + n] || AT["sb_" + n])[0]; }
  function ok() { return DS.connected && v("magic") === 90 && v("magic", 1) === 68; }
  function E(k, t, r) { var c = ease[k]; if (c === undefined) c = t; c += (t - c) * (r || .3); return (ease[k] = c); }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function playing() { var s = v("gstate"); return s >= 1 && s <= 4; }

  // ---------- 描く道具 ----------
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function line(p, c, w) { g.strokeStyle = c; g.lineWidth = w || 1; g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); g.stroke(); }
  function poly(p, c) { g.fillStyle = c; g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); g.closePath(); g.fill(); }
  function T(s, x, y, z, c, al, lim, o) {      // 文字．lim より長ければ横に縮める
    s = DS.tr(s); g.font = "bold " + z + "px 'Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "middle"; g.textAlign = al || "left"; lim = lim || 400; var w = g.measureText(s).width, m = w > lim ? lim : undefined;
    if (o) { g.lineJoin = "round"; g.lineWidth = o[1] || 2; g.strokeStyle = o[0]; g.strokeText(s, x, y, m); } g.fillStyle = c; g.fillText(s, x, y, m); g.textAlign = "left"; return Math.min(w, lim);
  }
  function engr(s, x, y, z, al, lim) { T(s, x, y + .6, z, "rgba(12,40,38,.75)", al, lim); T(s, x, y, z, CREAM, al, lim); }      // 板に彫った字
  function spr(sx, sy, w, h, x, y, z, rot) { var im = DS.img.sprites; if (!im) return; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(im, sx, sy, w, h, -w * z / 2, -h * z / 2, w * z, h * z); g.restore(); }
  function foe(k, s, x, y, z) { if (k >= 1 && k <= 9) spr((k - 1) * 32, 16 + s * 32, 32, 32, x, y, z); }
  function stops(gr, a) { if (!gr || !gr.addColorStop) return "#0a2a20"; for (var i = 0; i < a.length; i += 2) gr.addColorStop(a[i], a[i + 1]); return gr; }
  function screw(x, y, a) { g.fillStyle = "rgba(0,0,0,.3)"; circ(x + .3, y + .8, 2.6); g.fill(); g.fillStyle = "#c9cfc8"; circ(x, y, 2.4); g.fill(); g.fillStyle = "#eef2ec"; circ(x - .5, y - .6, 1.2); g.fill(); line([x - Math.cos(a) * 1.9, y - Math.sin(a) * 1.9, x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9], "#54605e", .7); }

  // ---------- 動かない板（1 度だけ） ----------
  var bg = null, bgS = 0, photos = [];
  function plate(x, y, w, h, r, c) { g.fillStyle = "rgba(10,38,36,.45)"; rr(x - .5, y + 1.4, w + 1, h + .6, r); g.fill(); g.fillStyle = c || PANEL; rr(x, y, w, h, r); g.fill(); g.strokeStyle = "rgba(220,255,245,.4)"; g.lineWidth = .7; rr(x + .5, y + .5, w - 1, h - 1, r); g.stroke(); }
  function drawBg(s) {
    var c = document.createElement("canvas"), old = g, r = rng(41), i; c.width = 320 * s; c.height = 240 * s; g = c.getContext("2d"); g.setTransform(s, 0, 0, s, 0, 0);
    g.fillStyle = DEEP; g.fillRect(0, 0, 320, 240); plate(1.5, 1.5, 317, 237, 6); g.save(); rr(1.5, 1.5, 317, 237, 6); g.clip();
    for (i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? "rgba(255,255,255,.05)" : "rgba(0,40,40,.07)"; circ(r() * 320, r() * 240, .5 + r() * 1.3); g.fill(); }      // ちぢみ塗り
    for (i = 0; i < 26; i++) { var e = r() * 4 | 0, x = e < 2 ? r() * 320 : e === 2 ? 3 : 317, y = e < 2 ? (e ? 237 : 3) : r() * 240; g.fillStyle = "rgba(225,235,225,.4)"; circ(x, y, .4 + r() * 1.2); g.fill(); }      // ふちの塗りはげ
    g.restore();
    [[7, 7], [313, 7], [7, 233], [313, 233]].forEach(function (p, k) { screw(p[0], p[1], .5 + k * .9); });
    // 航路図の窓
    g.fillStyle = "rgba(10,36,34,.55)"; rr(13, 4, 294, 40, 4); g.fill(); g.fillStyle = BLACK; rr(14, 5, 292, 38, 3); g.fill();
    // 探知機の枠
    g.fillStyle = "rgba(10,38,36,.5)"; rr(SX - 6, SY - 4, SW + 12, SH + 11, 9); g.fill(); g.fillStyle = "#23302f"; rr(SX - 6, SY - 6, SW + 12, SH + 12, 9); g.fill(); g.strokeStyle = "#7d8f8a"; g.lineWidth = 1; rr(SX - 5, SY - 5, SW + 10, SH + 10, 8); g.stroke();
    // 吸収計の台
    g.fillStyle = "rgba(10,38,36,.45)"; circ(260, 104, 49.5); g.fill(); g.fillStyle = "#2a3635"; circ(260, 102.6, 49); g.fill(); g.strokeStyle = "#a9bab4"; g.lineWidth = 1.2; circ(260, 102.6, 47.6); g.stroke(); g.fillStyle = BLACK; circ(260, 102.6, 46); g.fill();
    [[311, 60]].forEach(function (p, k) { screw(p[0], p[1], 1.1 + k * .7); });
    g = old; bg = c; bgS = s;
  }

  // ---------- 航路図（記録紙） ----------
  function chart(t) {
    var s = v("stage"), Z = ZD.stages[Math.min(4, s)], x0 = 16, y0 = 7, w = 288, h = 34, cw = 1.55, col = v2("mcol") - 32, i;
    chartX = chartX === null || Math.abs(col - chartX) > 6 ? col : chartX + (col - chartX) * .25;
    g.save(); rr(x0, y0, w, h, 2); g.clip(); g.fillStyle = "#f3ead0"; g.fillRect(x0, y0, w, h);
    g.lineWidth = .4; for (i = Math.floor(chartX / 8) * 8; (i - chartX) * cw < w; i += 8) { var gx = x0 + (i - chartX) * cw; line([gx, y0, gx, y0 + h], i % 32 ? "rgba(90,150,140,.25)" : "rgba(90,150,140,.6)", .5); }
    for (i = 1; i < 4; i++) line([x0, y0 + h * i / 4, x0 + w, y0 + h * i / 4], "rgba(90,150,140,.25)", .5);
    var Y = function (y) { return y0 + 1 + (y - 24) / 216 * (h - 2); };
    ["ceil", "floor"].forEach(function (k, q) {      // 地形
      g.beginPath(); g.moveTo(x0, q ? y0 + h + 2 : y0 - 2); for (i = Math.max(0, Math.floor(chartX)); i < Z[k].length && (i - chartX) * cw < w + 4; i++) { var yy = q ? Math.min(240, Z[k][i]) : Math.max(22, Z[k][i]); g.lineTo(x0 + (i - chartX) * cw, Y(yy) + (q ? .6 : -.6)); } g.lineTo(x0 + (i - chartX) * cw, q ? y0 + h + 2 : y0 - 2); g.closePath(); g.fillStyle = "rgba(43,84,110,.38)"; g.fill(); g.strokeStyle = "#24506a"; g.lineWidth = .9; g.stroke();
    });
    Z.foes.forEach(function (f) { var x = x0 + (f[0] - chartX) * cw; if (x < x0 + 52 || x > x0 + w + 8) return; var y = f[2]; if (f[1] === 4) y = Math.min(228, Z.floor[Math.min(Z.floor.length - 1, f[0] | 0)]) - 8; if (f[1] === 5) y = Math.max(28, Z.ceil[Math.min(Z.ceil.length - 1, f[0] | 0)]) + 8; foe(f[1], s, x, Y(y), .5); if (f[3]) { g.strokeStyle = ORANGE; g.lineWidth = 1; circ(x, Y(y), 5.6); g.stroke(); } });
    // 面の終わり＝大物
    var ex = x0 + (Z.floor.length - chartX) * cw; if (ex < x0 + w + 40) { g.fillStyle = "rgba(201,52,36,.18)"; g.fillRect(ex, y0, 200, h); line([ex, y0, ex, y0 + h], RED, 1.4); if (DS.img.boss) g.drawImage(DS.img.boss, s * 128, 0, 128, 96, ex + 4, y0 + 2, 40, 30); }
    // いま上の画面に見えている所
    g.fillStyle = "rgba(240,122,42,.13)"; g.fillRect(x0, y0, 32 * cw, h); line([x0 + 32 * cw, y0, x0 + 32 * cw, y0 + h], ORANGE, 1.1); spr(0, 0, 24, 16, x0 + v("px") / 8 * cw, Y(v("py")), .5);
    g.restore(); g.strokeStyle = "rgba(255,255,255,.25)"; g.lineWidth = .6; rr(x0 + .5, y0 + .5, w - 1, h - 1, 2); g.stroke();
    // 残りの時間
    var left = Math.max(0, Z.floor.length - v2("mcol")) * 8 / Z.speed / 60, st = v("gstate"); engr((s + 1) + " " + DS.tr(SKY[s]), 60, 47.4, 7.4, "left", 90); engr(st === 3 || left < 1 ? "大物が来る！" : DS.tr("大物まで") + " " + Math.ceil(left) + DS.tr("秒"), 199, 47.4, 7.4, "right", 74); engr("航路図", 17, 47.4, 7.4, "left", 40);
  }
  function target(t) {      // 大物の札
    var s = v("stage"), x0 = 16, y0 = 7, w = 288, h = 34, hp = v("bo_hp"), hm = Math.max(1, v("bo_hpmax")), f = E("hp", hp / hm, .25), vul = v("bo_vul"), ph = v("bo_ph"), i;
    g.save(); rr(x0, y0, w, h, 2); g.clip(); g.fillStyle = "#f3ead0"; g.fillRect(x0, y0, w, h); g.fillStyle = INK; g.fillRect(x0, y0, 52, h); if (DS.img.boss) g.drawImage(DS.img.boss, s * 128, 0, 128, 96, x0 + 5, y0 + 1, 42, 31.5);
    T(BOSS[s], x0 + 59, y0 + 9, 11, INK, "left", 118);
    T(ph === 0 ? "近づいてくる" : ph === 255 ? "くずれていく！" : vul ? "弱点が開いた！" : "弱点は閉じている", x0 + w - 8, y0 + 9, 9, vul && ph === 1 ? RED : "#5a6a6a", "right", 100);
    var gx = x0 + 59, gw = w - 67; g.fillStyle = "#2a3635"; rr(gx - 1.5, y0 + 17.5, gw + 3, 12.5, 2); g.fill(); for (i = 0; i < 28; i++) { g.fillStyle = (i + .5) / 28 < f ? (f < .3 ? RED : f < .55 ? ORANGE : "#3f9d74") : "#46545a"; g.fillRect(gx + i * gw / 28 + .6, y0 + 19, gw / 28 - 1.2, 9.5); }
    line([gx + gw / 2, y0 + 16, gx + gw / 2, y0 + 31], CREAM, 1); g.restore(); engr("標的", 17, 47.4, 7.4, "left", 40); engr(reach() ? "起爆が弱点に届く！" : "残像を弱点のそばへ", 199, 47.4, 7.4, "right", 130);
  }
  function radius() { return 24 + 6 * v("m_charge"); }
  function reach() { return v("m_on") && v("bo_vul") && v("boss_on") === 1 && Math.abs(v("mx") - v("wx")) < radius() && Math.abs(v("my") - v("wy")) < radius(); }

  // ---------- 探知機 ----------
  function X(x) { return SX + x * K; } function Y(y) { return SY + (y - 24) * K; }
  function scope(t) {
    var i, on = v("m_on"), s = Math.min(4, v("stage")), boss = v("boss_on") === 1, mx = E("mx", X(v("mx")), .5), my = E("my", Y(v("my")), .5), px = E("px", X(v("px")), .55), py = E("py", Y(v("py")), .55); if (!on) { ease.mx = px; ease.my = py; }
    g.save(); rr(SX, SY, SW, SH, 6); g.clip(); g.fillStyle = "#08231a"; g.fillRect(SX, SY, SW, SH); var gr = g.createRadialGradient(SX + SW / 2, SY + SH / 2, 10, SX + SW / 2, SY + SH / 2, 118); g.fillStyle = stops(gr, [0, "rgba(40,150,95,.42)", 1, "rgba(0,20,14,.35)"]); g.fillRect(SX, SY, SW, SH);
    for (i = 1; i < 8; i++) line([SX + i * SW / 8, SY, SX + i * SW / 8, SY + SH], "rgba(134,245,160,.11)", .6); for (i = 1; i < 7; i++) line([SX, SY + i * SH / 7, SX + SW, SY + i * SH / 7], "rgba(134,245,160,.11)", .6);
    if (playing() || v("gstate") === 5) {
      if (!v("boss_on")) {      // 地形
        var Z = ZD.stages[s], c0 = v2("mcol") - 33 + ((v2("mcol") >= Z.floor.length) ? 0 : 0), q; for (q = 0; q < 2; q++) { var A = q ? Z.floor : Z.ceil; g.beginPath(); g.moveTo(SX, q ? SY + SH + 2 : SY - 2); for (i = 0; i <= 33; i++) { var a = A[Math.max(0, Math.min(A.length - 1, c0 + i))]; g.lineTo(SX + i * 8 * K, Y(q ? Math.min(242, a) : Math.max(20, a))); } g.lineTo(SX + SW + 4, q ? SY + SH + 2 : SY - 2); g.closePath(); g.fillStyle = "rgba(70,170,110,.34)"; g.fill(); g.strokeStyle = "rgba(134,245,160,.8)"; g.lineWidth = .9; g.stroke(); }
      }
      if (boss) { if (DS.img.boss) { g.globalAlpha = v("bo_ph") === 255 ? .5 + .4 * Math.sin(t * 30) : .92; g.drawImage(DS.img.boss, s * 128, 0, 128, 96, X(v("bo_x")), Y(v("bo_y")), 128 * K, 96 * K); g.globalAlpha = 1; }
        var wx = X(v("wx")), wy = Y(v("wy")); if (v("bo_ph") === 1) { var vu = v("bo_vul"), r = vu ? 9 + Math.sin(t * 10) * 1.6 : 8; g.lineWidth = vu ? 1.8 : 1; g.strokeStyle = vu ? GOLD : "rgba(255,255,255,.45)"; circ(wx, wy, r); g.stroke(); if (vu) for (i = 0; i < 4; i++) { var a4 = i * Math.PI / 2; line([wx + Math.cos(a4) * (r + 1), wy + Math.sin(a4) * (r + 1), wx + Math.cos(a4) * (r + 5), wy + Math.sin(a4) * (r + 5)], GOLD, 1.8); } } }
      // 敵の狙い：だれを見ているか
      var tx = on ? mx : px, ty = on ? my : py; for (i = 0; i < 10; i++) { var k = v("etype", i), ex = v("e_x", i), ey = v("e_y", i); if (!k || ex === 255) continue; if (k === 3 || k === 4 || k === 5 || k === 7 || k === 8) { if (g.setLineDash) g.setLineDash([2, 3]); line([X(ex), Y(ey), tx, ty], on ? "rgba(255,116,220,.55)" : "rgba(255,150,90,.5)", .8); if (g.setLineDash) g.setLineDash([]); } }
      for (i = 0; i < 10; i++) { k = v("etype", i); ex = v("e_x", i); if (k && ex !== 255) foe(k, s, X(ex), Y(v("e_y", i)), k === 8 ? .72 : .8); }
      for (i = 0; i < 28; i++) { var bx = v("b_x", i); if (bx) { g.fillStyle = GOLD; circ(X(bx), Y(v("b_y", i)), 2.1); g.fill(); g.fillStyle = "#fff8dc"; circ(X(bx), Y(v("b_y", i)), 1); g.fill(); } }
      if (on) {      // 残像と，いま起爆したときの範囲
        var R = E("R", radius() * K, .3), full = v("m_charge") >= 8, blink = v("m_t") < 30 && (t * 10 | 0) & 1; g.fillStyle = full ? "rgba(242,182,50,.20)" : "rgba(255,116,220,.15)"; circ(mx, my, R); g.fill(); g.strokeStyle = full ? GOLD : MAG; g.lineWidth = 1.3; if (g.setLineDash) { g.setLineDash([4, 3]); g.lineDashOffset = -t * 14; } circ(mx, my, R); g.stroke(); if (g.setLineDash) g.setLineDash([]); if (!blink) spr(64, 0, 24, 16, mx, my, .95);
        if (finger) { line([mx, my, finger.x, finger.y], "rgba(255,255,255,.4)", .8); }
      }
      if (!v("p_dead") && !(v("p_inv") && (t * 12 | 0) & 1)) spr((t * 10 | 0) & 1 ? 32 : 0, 0, 24, 16, px, py, .95);
      if (finger && playing()) { g.strokeStyle = CREAM; g.lineWidth = 1.2; circ(finger.x, finger.y, 9 + Math.sin(t * 9)); g.stroke(); line([finger.x - 14, finger.y, finger.x - 5, finger.y], CREAM, 1); line([finger.x + 5, finger.y, finger.x + 14, finger.y], CREAM, 1); line([finger.x, finger.y - 14, finger.x, finger.y - 5], CREAM, 1); line([finger.x, finger.y + 5, finger.x, finger.y + 14], CREAM, 1); }
      booms = booms.filter(function (b) { return t - b.t < .6; }); booms.forEach(function (b) { var a = (t - b.t) / .6; g.globalAlpha = 1 - a; g.strokeStyle = GOLD; g.lineWidth = 5 * (1 - a) + 1; circ(b.x, b.y, b.r * Math.min(1, a * 2.4)); g.stroke(); g.globalAlpha = 1; });
      if (!used && v("gstate") === 2 && v("m_cd") === 0 && !on && !finger) ghost(t, px, py);
      if (v("paused")) { g.fillStyle = "rgba(4,22,16,.7)"; g.fillRect(SX, SY, SW, SH); T("ひとやすみ", SX + SW / 2, SY + SH / 2 - 9, 18, CREAM, "center", 170); T("START でつづける", SX + SW / 2, SY + SH / 2 + 12, 9, PHOS, "center", 170); }
      if (noteT > t) { g.fillStyle = "rgba(4,22,16,.85)"; rr(SX + 14, SY + SH - 25, SW - 28, 17, 3); g.fill(); T(note, SX + SW / 2, SY + SH - 16, 9.5, MAG, "center", SW - 36); }
    } else { T("出撃を待っている", SX + SW / 2, SY + SH / 2, 12, PHOS, "center", 170); }
    for (i = 0; i < SH; i += 2) { g.fillStyle = "rgba(0,0,0,.10)"; g.fillRect(SX, SY + i, SW, .7); }
    g.fillStyle = "rgba(255,255,255,.055)"; g.beginPath(); g.moveTo(SX, SY); g.lineTo(SX + SW * .55, SY); g.quadraticCurveTo(SX + SW * .2, SY + SH * .2, SX, SY + SH * .62); g.closePath(); g.fill(); g.restore();
  }
  function ghost(t, px, py) {      // 初めての人へ：指の見本
    var a = (t % 2.8) / 2.8, x = X(168), y = Y(96), k = Math.max(0, Math.min(1, (a - .22) / .4)); if (a > .2) { g.globalAlpha = .9 * Math.min(1, (1 - a) * 5); spr(64, 0, 24, 16, px + (x - px) * k, py + (y - py) * k, .95); g.globalAlpha = 1; }
    var d = a < .2 ? (1 - a / .2) * 7 : 0; g.fillStyle = CREAM; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 2.4, y + d); g.quadraticCurveTo(x, y - 4 + d, x + 2.6, y + d); g.lineTo(x + 3, y + 9 + d); g.quadraticCurveTo(x + 11, y + 9 + d, x + 10, y + 16 + d); g.lineTo(x + 8, y + 23 + d); g.lineTo(x - 3, y + 23 + d); g.quadraticCurveTo(x - 9, y + 15 + d, x - 6, y + 12 + d); g.lineTo(x - 2.4, y + 14 + d); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(4,22,16,.88)"; rr(SX + 8, SY + SH - 27, SW - 16, 20, 4); g.fill(); T("さわった所へ 残像が飛ぶ", SX + SW / 2, SY + SH - 16.5, 10.5, CREAM, "center", SW - 24);
  }

  // ---------- 吸収計 ----------
  function dial(t) {
    var cx = 260, cy = 102.6, on = v("m_on"), ch = v("m_charge"), cd = v("m_cd"), i, a, full = on && ch >= 8, f = E("mt", on ? v("m_t") / 150 : cd ? 1 - Math.min(1, cd / 90) : 1, on ? .5 : .35), P = Math.PI;
    g.lineWidth = 3.4; g.strokeStyle = "#2a3a3a"; g.beginPath(); g.arc(cx, cy, 42.4, 0, 7); g.stroke(); g.strokeStyle = on ? (v("m_t") < 40 ? RED : MAG) : cd ? "#7b8d8a" : "#6fd69a"; g.beginPath(); g.arc(cx, cy, 42.4, -P / 2, -P / 2 + P * 2 * f); g.stroke();
    for (i = 0; i < 8; i++) { a = -P / 2 + (i + .5) * P / 4; var x = cx + Math.cos(a) * 31.4, y = cy + Math.sin(a) * 31.4, lit = on && i < ch; if (lit) { g.fillStyle = full ? "rgba(242,182,50,.35)" : "rgba(255,116,220,.32)"; circ(x, y, 9.4 + Math.sin(t * 12 + i) * .7); g.fill(); } g.fillStyle = "#75827f"; circ(x, y, 6.6); g.fill(); g.fillStyle = lit ? (full ? GOLD : MAG) : "#3a2734"; circ(x, y, 5.3); g.fill(); g.fillStyle = lit ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.18)"; circ(x - 1.6, y - 1.8, 1.4); g.fill(); }
    var w = on ? 3 + 2 * ch : 0; T(on ? String(ch) : "–", cx, cy - 6, 25, full ? GOLD : on ? CREAM : "#697876", "center"); T(on ? (full ? "満タン" : "吸った弾") : cd ? "冷却中" : "使える", cx, cy + 11.5, 8, full ? GOLD : on ? MAG : cd ? "#9fb0ac" : "#8ff0b4", "center", 40);
    engr("残像", 205, 60, 8.4, "left", 24); engr("範囲", 205, 137, 7.6, "left", 21);
    engr(String(on ? radius() : 24), 206, 147.5, 10, "left"); engr("威力", 315, 137, 7.6, "right", 21); engr(String(on ? (v("boss_on") === 1 ? 6 + 5 * ch : w) : v("boss_on") === 1 ? 6 : 3), 314, 147.5, 10, "right"); if (seenT.k !== ch) { if (ch > (seenT.k || 0)) DS.buzz(8); seenT.k = ch; }
  }

  // ---------- 起爆のボタン（黄黒の枠） ----------
  function trigger(t) {
    var b = BTN, on = v("m_on"), full = on && v("m_charge") >= 8, hot = on && (full || reach()), dn = press.b && t - press.b < .16 ? 2 : 0, i; g.fillStyle = "rgba(10,38,36,.5)"; rr(b.x - 1, b.y + 1.4, b.w + 2, b.h + 1, 5); g.fill();
    g.save(); rr(b.x, b.y, b.w, b.h, 5); g.clip(); g.fillStyle = GOLD; g.fillRect(b.x, b.y, b.w, b.h); for (i = -4; i < 16; i++) poly([b.x + i * 12, b.y + b.h, b.x + i * 12 + 6, b.y + b.h, b.x + i * 12 + 6 + b.h, b.y, b.x + i * 12 + b.h, b.y], "#20282a"); g.restore();
    var x = b.x + 6, y = b.y + 5.5, w = b.w - 12, h = b.h - 13; g.fillStyle = "#5c1009"; rr(x, y + 1, w, h + 3.6, 5); g.fill(); g.fillStyle = on ? (hot && (t * 7 | 0) & 1 ? "#ff6a3c" : RED) : v("m_cd") ? "#7d5a55" : "#a8388c"; rr(x, y + dn, w, h, 5); g.fill(); g.fillStyle = on ? "rgba(255,255,255,.26)" : "rgba(255,255,255,.1)"; rr(x + 3, y + 2 + dn, w - 6, 6, 3); g.fill();
    T(on ? "起爆" : v("m_cd") ? "冷却中" : "残像を置く", x + w / 2, y + h / 2 + 1.5 + dn, on ? 19 : 13.5, on || !v("m_cd") ? "#fff6e0" : "#e0c4ba", "center", w - 10, ["rgba(70,8,4,.8)", 2]); DS.hit("blast", b.x - 3, b.y - 6, b.w + 9, b.h + 10);
  }

  // ---------- 下の段 ----------
  function bottom(t) {
    var x = 9, y = 221, i;      // 自動射撃のつまみ
    DS.hit("auto", 0, 214, 84, 26); g.fillStyle = "#23302f"; rr(x, y - 1, 27, 14, 7); g.fill(); g.fillStyle = auto ? "#4fd08a" : "#53625f"; rr(x + 2, y + 1, 23, 10, 5); g.fill(); var kx = E("auto", auto ? x + 19 : x + 8, .4); g.fillStyle = "rgba(0,0,0,.4)"; circ(kx, y + 7.2, 6.6); g.fill(); g.fillStyle = "#e9ede6"; circ(kx, y + 5.8, 6.4); g.fill(); g.fillStyle = "#fff"; circ(kx - 1.4, y + 4.2, 2); g.fill(); engr("自動射撃", 40, y + 6, 8.2, "left", 40);
    // 得点の回転数字
    var ox = 88; g.fillStyle = "#23302f"; rr(ox - 2, y - 4, 96, 19, 3); g.fill(); for (i = 0; i < 7; i++) { var d = i < 6 ? v("score", i) : 0, c = odo[i] || 0; if (i < 6) { var df = (d - c + 10) % 10; if (df > .02) c = (c + Math.min(df, Math.max(.12, df * .25))) % 10; else c = d; odo[i] = c; } var X0 = ox + i * 13.2; g.save(); g.beginPath(); g.rect(X0, y - 2, 12.2, 15); g.clip(); g.fillStyle = "#f4eedd"; g.fillRect(X0, y - 2, 12.2, 15); var fr = c - Math.floor(c); T(String(Math.floor(c) % 10), X0 + 6.1, y + 6 - fr * 15, 12.5, INK, "center"); if (fr) T(String((Math.floor(c) + 1) % 10), X0 + 6.1, y + 21 - fr * 15, 12.5, INK, "center"); var lg = g.createLinearGradient(0, y - 2, 0, y + 13); g.fillStyle = stops(lg, [0, "rgba(0,0,0,.4)", .28, "rgba(0,0,0,0)", .75, "rgba(0,0,0,0)", 1, "rgba(0,0,0,.4)"]); g.fillRect(X0, y - 2, 12.2, 15); g.restore(); }
    // 倍率，残り，武器
    var m = Math.max(1, v("mult")); g.fillStyle = m > 1 ? ORANGE : "#3a7d77"; rr(186, y - 3, 20, 17, 3); g.fill(); T("×" + m, 196, y + 6, 10.5, CREAM, "center"); if (v("combo_t")) { g.fillStyle = CREAM; g.fillRect(187, y + 15.5, 18 * v("combo_t") / 150, 1.4); }
    var n = v("lives"); for (i = 0; i < Math.min(5, n); i++) spr(0, 0, 24, 16, 216 + i * 10, y + 6, .44); if (!n) engr("残りなし", 214, y + 6, 8, "left", 46);
    engr("武器", 268, y + 6, 7.4, "left", 16); for (i = 0; i < 3; i++) { g.fillStyle = i < v("pw") ? GOLD : "#2f6a65"; g.fillRect(284 + i * 8, y + 12 - (i + 1) * 4.4, 6.4, (i + 1) * 4.4); }
  }

  // ---------- 紙の上の場面（題名・結果・終わり） ----------
  function paper(x, y, w, h) { g.fillStyle = "rgba(5,25,24,.55)"; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(0,0,0,.35)"; rr(x + 2, y + 3, w, h, 3); g.fill(); g.fillStyle = "#f5ecd4"; rr(x, y, w, h, 3); g.fill(); g.strokeStyle = "rgba(43,101,96,.55)"; g.lineWidth = .8; g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  function button(id, x, y, w, h, s, on, c) { g.fillStyle = "rgba(20,40,40,.35)"; rr(x, y + 1.6, w, h, 4); g.fill(); g.fillStyle = on ? (c || "#2f7f78") : "#e2d6b6"; rr(x, y, w, h, 4); g.fill(); g.strokeStyle = on ? "rgba(255,255,255,.5)" : "#a89a72"; g.lineWidth = .9; rr(x + 1, y + 1, w - 2, h - 2, 3); g.stroke(); T(s, x + w / 2, y + h / 2 + .5, Math.min(12, h * .55), on ? CREAM : "#5a5038", "center", w - 8); DS.hit(id, x - 1, y - 2, w + 2, h + 4); }
  function title(t) {
    paper(8, 6, 304, 228); var im = DS.img.logo, i; if (im) { g.fillStyle = "#14263a"; rr(16, 13, 122, 53, 3); g.fill(); g.drawImage(im, 22, 17, 108, 43); }
    T("出撃の計画書", 150, 22, 13, INK, "left", 150); T("行き先の写真にさわると出撃", 150, 38, 9, "#4c6562", "left", 154); T(DS.tr("最高") + " " + rec.hi.join("") + "0", 150, 54, 11, RED, "left", 154);
    for (i = 0; i < 5; i++) { var open = i <= rec.reach, x = 15 + i * 58.4, y = 76 + (i % 2) * 5, pr = press.s === i && t - press.st < 1; g.save(); g.translate(x + 28, y + 35); g.rotate([-.035, .025, -.02, .03, -.025][i]); if (pr) g.scale(1.06, 1.06); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(-26.5, -32, 56, 72); g.fillStyle = "#fffdf4"; g.fillRect(-28, -34, 56, 72); if (DS.img.stages) { g.imageSmoothingEnabled = true; g.drawImage(DS.img.stages, i * 128, 0, 128, 96, -25, -31, 50, 42); g.imageSmoothingEnabled = false; } if (!open) { g.fillStyle = "rgba(24,38,46,.80)"; g.fillRect(-25, -31, 50, 42); T("まだ遠い", 0, -10, 8.5, "#c6d3d0", "center", 46); } else if (DS.img.boss) g.drawImage(DS.img.boss, i * 128, 0, 128, 96, -7, -15, 30, 22.5); T(String(i + 1), -22, 18.5, 9.5, RED, "left"); T(SKY[i], 5, 18.5, 8.2, INK, "center", 38); T(open ? "出撃" : "―", 0, 30, 8.6, open ? "#2f7f78" : "#a9a187", "center", 48); g.fillStyle = "rgba(240,122,42,.8)"; g.fillRect(-7, -37.5, 14, 6); g.restore(); if (open) DS.hit("go:" + (i + 1), x - 1, y - 4, 58, 80); }
    T("難しさ", 16, 169, 10, INK, "left", 40); for (i = 0; i < 3; i++) { button("dif:" + (i + 1), 58 + i * 84, 160, 78, 19, DIF[i], v("diff") === i, i === 2 ? RED : i ? "#2f7f78" : "#4b8f3a"); if (rec.clear[i]) { g.strokeStyle = RED; g.lineWidth = 1.4; circ(58 + i * 84 + 71, 162, 7); g.stroke(); T("済", 58 + i * 84 + 71, 162.4, 8, RED, "center", 11); } }
    T("A 撃つ　　B 残像を置く／起爆　　START ひとやすみ", 160, 193, 9, "#4c6562", "center", 284); T("下の探知機にさわると，残像をあやつれる", 160, 206, 9.5, INK, "center", 284); T("敵の狙いは残像へ向かう．弾を吸わせて，ふくらんだら起爆", 160, 220, 9.5, INK, "center", 284);
  }
  function table(y, t) {
    var i, D = v("st_done"); T("行き先", 30, y, 8.4, "#4c6562"); T("撃墜", 176, y, 8.4, "#4c6562", "right", 40); T("被弾", 222, y, 8.4, "#4c6562", "right", 40); T("時間", 284, y, 8.4, "#4c6562", "right", 40);
    for (i = 0; i < 5; i++) { var q = y + 16 + i * 16, d = D >> i & 1; line([26, q + 8, 294, q + 8], "rgba(43,101,96,.3)", .6); T((i + 1) + " " + DS.tr(SKY[i]), 30, q, 10, d ? INK : "#b0a688", "left", 100); if (!d) continue; T(String(v("st_kills", i)), 176, q, 10.5, INK, "right"); T(String(v("st_deaths", i)), 222, q, 10.5, v("st_deaths", i) ? RED : "#3f9d74", "right"); var s = v("st_time", i) * 2; T((s / 60 | 0) + ":" + ("0" + s % 60).slice(-2), 284, q, 10.5, INK, "right"); }
  }
  function stamp(s, x, y, c, t0, t) { var a = Math.min(1, (t - t0) / .18), z = 2 - a; g.save(); g.translate(x, y); g.rotate(-.16); g.scale(z, z); g.globalAlpha = a * .9; g.strokeStyle = c; g.lineWidth = 2.4; rr(-34, -14, 68, 28, 4); g.stroke(); T(s, 0, .8, 17, c, "center", 60); g.restore(); g.globalAlpha = 1; }
  function facts(y) { var sh = v2("shots"), h = v2("hits"); T(DS.tr("命中") + " " + (sh ? Math.min(100, Math.round(h / sh * 100)) : 0) + "%", 30, y, 9.5, INK, "left", 62); T(DS.tr("吸った弾") + " " + v2("absorb"), 94, y, 9.5, "#b0359a", "left", 62); T(DS.tr("消した弾") + " " + v2("cancels"), 165, y, 9.5, ORANGE, "left", 60); T(DS.tr("最大連続") + " " + v("maxcombo"), 290, y, 9.5, INK, "right", 58); }
  function result(t) { paper(16, 22, 288, 196); T("航空日誌", 30, 40, 14, INK, "left", 120); T(DS.tr("得点") + " " + score(), 290, 40, 12, RED, "right", 130); table(62, t); facts(168); T("つぎの空へ向かう……", 160, 196, 10, "#4c6562", "center", 260); stamp("突破", 254, 192, RED, prev.t5 || t, t); }
  function score() { var s = "", i; for (i = 0; i < 6; i++) s += v("score", i) % 10; return s + "0"; }
  function over(t) { paper(16, 22, 288, 196); T("帰投せず", 30, 40, 14, RED, "left", 120); T(DS.tr("得点") + " " + score(), 290, 40, 12, INK, "right", 130); table(62, t); facts(168); button("ov:1", 34, 182, 148, 26, "この空からもう一度", true); button("ov:2", 194, 182, 92, 26, "終わる", false); }
  function ending(t) { paper(16, 14, 288, 212); T("全航路 突破", 30, 33, 15, INK, "left", 140); T(DS.tr("得点") + " " + score(), 290, 33, 12, RED, "right", 130); table(55, t); facts(161); T("夜明けの空は，あなたのもの．", 30, 182, 11, "#2f7f78", "left", 170); var d = v("deaths") + v("continues") * 3; stamp(d ? DIF[v("diff")] : "無傷", 252, 196, d ? RED : GOLD, prev.t7 || t, t); button("end", 34, 196, 130, 22, "題名へもどる", true); }

  // ---------- 本体とのやりとり ----------
  function say(s) { note = s; noteT = now() + 1.4; }
  function beat() { var a = [[at("beat"), 180], [at("auto"), auto ? 1 : 0]]; DS.writes(a); lastBeat = v2("frame"); }
  function aim(x, y) { var gx = Math.max(20, Math.min(240, Math.round((x - SX) / K))), gy = Math.max(36, Math.min(228, Math.round((y - SY) / K + 24))); return [[at("tx"), gx], [at("ty"), gy]]; }
  function inScope(x, y) { return x >= SX - 6 && x < SX + SW + 5 && y >= SY - 6 && y < SY + SH + 6; }
  function put(w) { DS.writes([[at("beat"), 180]].concat(w, [[at("put"), v("put") + 1]])); DS.buzz(15); if (!used) { used = true; DS.save("zanzo.used", true); } }
  function blast() { press.b = now(); if (v("m_on")) { DS.writes([[at("beat"), 180], [at("blast"), v("blast") + 1]]); DS.buzz(60); } else if (v("m_cd")) say("冷却中．少し待つ"); else put([[at("tx"), 0]]); }
  function down(id, x, y) {
    if (!ok()) return; var s = v("gstate"), q = String(id).split(":"), t = now();
    if (s === 0) { if (q[0] === "go") { press.s = q[1] - 1; press.st = t; DS.writes([[at("beat"), 180], [at("start"), +q[1]]]); DS.buzz(30); } if (q[0] === "dif") { DS.writes([[at("beat"), 180], [at("diff"), +q[1]]]); DS.buzz(12); } return; }
    if (s === 6 && q[0] === "ov") { DS.writes([[at("beat"), 180], [at("start"), +q[1]]]); DS.buzz(25); return; }
    if (s === 7 && id === "end") { DS.writes([[at("beat"), 180], [at("start"), 1]]); return; }
    if (id === "auto") { auto = !auto; DS.save("zanzo.auto", auto); beat(); DS.buzz(12); return; }
    if (!playing()) return; if (id === "blast") return blast();
    if (v("paused")) { if (inScope(x, y)) DS.writes([[at("beat"), 180], [at("pause"), v("pause") + 1]]); return; }
    if (inScope(x, y)) { finger = { x: x, y: y, x0: x, y0: y, t: t, on: v("m_on"), near: v("m_on") && Math.hypot(x - X(v("mx")), y - Y(v("my"))) < 13, put: false }; if (!v("m_on")) { if (v("m_cd")) say("冷却中．少し待つ"); else { put(aim(x, y)); finger.put = true; } } else if (!finger.near) { DS.writes(aim(x, y)); lastSend = t; } }
  }
  function move(e) { if (!finger) return; var p = pos(e), t = now(); finger.x = Math.max(SX, Math.min(SX + SW, p[0])); finger.y = Math.max(SY, Math.min(SY + SH, p[1])); if (Math.hypot(finger.x - finger.x0, finger.y - finger.y0) > 5) finger.mv = true; if (finger.mv && t - lastSend > .05) { DS.writes(aim(finger.x, finger.y)); lastSend = t; } }
  function up() { if (!finger) return; var f = finger; finger = null; if (f.mv) DS.writes(aim(f.x, f.y)); else if (f.near && now() - f.t < .35) blast(); }      // 残像をぽんとたたくと起爆
  var cv; function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }

  function update(V, first) {
    if (!V.block) return; B = V.block; if (!ok()) return; var t = now(), s = v("gstate"), n = v("ev_n"), i;
    if (first || evLast < 0) { evLast = n; wantHi = 0; for (i = 0; i < 6; i++) odo[i] = v("score", i); }
    var d = n - evLast & 255; if (d > 8) { evLast = n - 8 & 255; d = 8; }
    for (; d > 0; d--) { var c = v("ev", evLast & 7); evLast = evLast + 1 & 255; if (c === 4) { booms.push({ x: ease.mx || 0, y: ease.my || 0, r: (prev.r || 24) * K + 4, t: t }); shake = 6; } if (c === 2) { shake = 9; DS.buzz(120); } if (c === 9) { DS.buzz(40); } if (c === 8) DS.buzz(200); }
    if (v("m_on")) prev.r = radius(); if (s !== prev.s) { if (s === 5) prev.t5 = t; if (s === 7) prev.t7 = t; if (s !== 2) finger = null; chartX = null; if (s === 7 && !rec.clear[v("diff")]) { rec.clear[v("diff")] = 1; DS.save("zanzo.rec", rec); } if (s === 0) wantHi = 0; prev.s = s; }
    if (v("reach") > rec.reach) { rec.reach = v("reach"); DS.save("zanzo.rec", rec); }
    var a = rec.hi.join(""), b = ""; for (i = 0; i < 6; i++) b += v("hiscore", i); var sc = score().slice(0, 6); if (sc > b && s > 0) b = sc; if (b > a) { rec.hi = b.split("").map(Number); DS.save("zanzo.rec", rec); } else if (a > b && s === 0 && !wantHi) { wantHi = 1; DS.writes(rec.hi.map(function (x, k) { return [at("hiscore") + k, x]; })); }
    if (v("beat") < 120 && v2("frame") - lastBeat & 65520 || v("auto") !== (auto ? 1 : 0) && v2("frame") - lastBeat & 65520) beat();
  }
  function draw(G, V) {
    g = G; var t = now(), sc = Math.max(1, cv.width / 320); if (!bg || bgS !== sc) drawBg(sc);
    g.save(); if (shake > 0) { shake--; g.translate(Math.sin(t * 90) * shake * .22, Math.cos(t * 77) * shake * .22); } g.drawImage(bg, 0, 0, 320, 240);
    if (!ok()) { scope(t); dial(t); paper(50, 84, 220, 62); T("ZANZO DRIVE", 160, 104, 16, INK, "center"); T("ゲームの信号を待っている", 160, 126, 10, "#4c6562", "center", 200); g.restore(); return; }
    var s = v("gstate"); if (v("boss_on") && s === 4 || s === 5) target(t); else chart(t); scope(t); dial(t); trigger(t); bottom(t); g.restore();
    if (s === 0) title(t); else if (s === 5 && t - (prev.t5 || 0) > .5) result(t); else if (s === 6) over(t); else if (s === 7) ending(t);
  }
  DS.dbg = function () { return { gs: v("gstate"), rec: rec, auto: auto, missing: Object.keys(DS.missing) }; };
  DS.start({ w: 320, h: 240, assets: { sprites: "assets/sprites.png", boss: "assets/boss.png", stages: "assets/stages.png", logo: "assets/logo.png" },
    init: function () { cv = document.getElementById("c"); cv.addEventListener("pointermove", move); if (window.addEventListener) { addEventListener("pointerup", up); addEventListener("pointercancel", up); } cv.style && (cv.style.touchAction = "none"); var pd = function (e) { try { cv.setPointerCapture(e.pointerId); } catch (x) {} }; cv.addEventListener("pointerdown", pd); }, update: update, draw: draw, tap: down });
})();
