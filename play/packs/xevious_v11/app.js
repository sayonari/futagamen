/* ゼビウス 2画面目（読むだけ．書き込みはしない）
 *  レーダー … 砂漠の地上絵の上のレーダー盤．隠れたソルと旗の場所・あと何秒・左右どちらへ（「見せる」のときだけ），16 エリアのどこか
 *  場所   … 隠れキャラ（スペシャルフラッグ・ソル）の場所の一覧．場所は ROM の出現表から（assets/romdata.js．build.py が作る）
 *  げきつい … 倒した敵の種類ごとの数（敵の置き場所の移り変わりを下画面が数える）
*  きろく … 自己ベスト，ハイスコア，最高到達エリア，エリアごとのミス，最近のゲーム
 */
(function () {
  "use strict";
  var W = 320, H = 240, KEY = "xevious_ds";
  var HID = (window.XV_ROM && XV_ROM.hidden) || [];          // [エリア(0〜15), 行, "S"/"F", 横位置（F は -1＝毎回変わる）]
  var BORDER = 0x43;                                         // 実測：この行以下でやられると次のエリアから再開（test_restart.py）
  // 空の敵：置き場所の「処理番地」が $E2B4（爆発）に変わったら撃墜．直前の処理番地で種類が分かる（probe4.py の実測．名前は得点からの対応づけ）
  var AIR = [["toroid", "トーロイド", 30], ["giddo", "ギドスパリオ", 10], ["torkan", "タルケン", 50], ["zoshi", "ゾシー", 70], ["p100", "ザカート", 100], ["jara", "ジアラ", 150],
             ["b150", "黒い球", 150], ["kapi", "カピ", 300], ["b300", "黒い球", 300], ["b600", "ブラグザカート", 600], ["terrazi", "テラジ", 700], ["b1500", "大きい黒い球", 1500]];
  var GND = [["barra", "バーラ", 100], ["zolbak", "ゾルバク", 200], ["logram", "ログラム", 300], ["boza", "ボザログラムの砲台", 300], ["derota", "デロータ", 1000], ["sol", "ソル（破壊）", 2000], ["gother", "その他の地上物", 0]];
  var EXTRA = [["solup", "ソルを出した", 2000], ["flagup", "旗を出した", 1000], ["flagget", "旗を取った（1UP）", 0]];
  function airKind(p, k) {
    if (p >= 0xE000 && p < 0xE0F9) return k === 0x1C ? "jara" : "toroid";
    if (p >= 0xE0F9 && p < 0xE1DE) return "torkan";
    if (p >= 0xE1DE && p < 0xE241) return "zoshi";
    if (p >= 0xE241 && p < 0xE2B4) return "p100";
    if (p >= 0xE2EE && p < 0xE38D) return "kapi";
    if (p >= 0xE38D && p < 0xE495) return "terrazi";
    if (p >= 0xE495 && p < 0xE530) return "giddo";
    if ((p >= 0xE530 && p < 0xE56C) || (p >= 0xE5A4 && p < 0xE5CF)) return "b150";
    if ((p >= 0xE56C && p < 0xE5A4) || (p >= 0xE5CF && p < 0xE5FB)) return "b300";
    if (p >= 0xE5FB && p < 0xE640) return "b600";
    if (p >= 0xE640 && p < 0xE685) return "b1500";
    return null;
  }
  var GK = { 0x02: "logram", 0x34: "logram", 0x04: "derota", 0x06: "barra", 0x08: "zolbak", 0x2A: "boza", 0x2C: "boza", 0x2E: "boza", 0x30: "boza", 0x40: "boza", 0x42: "boza", 0x44: "boza", 0x46: "boza",
             0x3C: "sol", 0x0A: "gother", 0x0C: "gother", 0x0E: "gother", 0x32: "gother" };
  function boom(t) { return t === 0x10 || (t >= 0x1A && t <= 0x24); }

  var TABS = ["レーダー", "場所", "げきつい", "きろく"], tab = +(DS.q.get("tab") || 0);
  function blank() { return { deaths: {}, total: 0, best: 0, bestArea: 0, games: [], show: false, kills: {} }; }
  var save = DS.load(KEY, blank()), prev = null, sess = null, last = null, radar = null, dirty = false;
  if (DS.q.get("show")) save.show = true;
  function persist() { DS.save(KEY, save); }
  function playing(V) { return V.lives >= 1 && V.lives < 128; }      // エリアの番地は，やられたあとの読み込み中に一時 255 になる
  var areaNow = 0;
  function A(V) { if (V.area < 16) areaNow = V.area; return areaNow; }
  function digits(V, p) { var s = 0; for (var i = 0; i < 7; i++) s = s * 10 + (V[p + i] & 15); return s * 10; }
  function score(V) { return digits(V, "d"); }
  function prog(V) { return (255 - V.row) / 256; }
  function pct(row) { return Math.round((255 - row) / 2.56); }
  function num(str, x, y, size, c, align) {
    var g = DS.g; g.font = "bold " + size + "px 'Menlo','Courier New',monospace"; g.textBaseline = "top"; g.textAlign = align || "left";
    g.fillStyle = DS.COLORS[c] || c; g.fillText(str, x, y); g.textAlign = "left";
  }
  function count(k) { if (!k) return; if (sess) sess.kills[k] = (sess.kills[k] || 0) + 1; save.kills[k] = (save.kills[k] || 0) + 1; dirty = true; }

  function update(V) {
    var play = playing(V), sc = score(V), i;
    if (prev) {
      if (play && !prev.play) sess = { score: 0, area: 0, deaths: 0, kills: {} };
      // やられた：残機が 1 減った（場所は 1 つ前に届いた値）
      if (prev.play && V.lives === prev.lives - 1 && last) {
        var k = String(last.area);
        (save.deaths[k] = save.deaths[k] || []).push(Math.round(last.p * 100)); if (save.deaths[k].length > 30) save.deaths[k].shift();
        save.total++; if (sess) sess.deaths++; dirty = true;
      }
      if (play && prev.play) {
        // 空の敵 8 個：処理番地が爆発（$E2B4）に変わった
        for (i = 0; i < 8; i++) if (V["a" + i] === 0xE2B4 && prev.a[i] !== 0xE2B4) count(airKind(prev.a[i], prev.ak[i]));
        // 地上物 16 個：種類が爆発の絵に変わった／隠れキャラが出た・取った
        for (i = 0; i < 16; i++) {
          var t0 = prev.g[i], t1 = V["g" + i];
          if (t0 === t1) continue;
          if (boom(t1) && GK[t0]) count(GK[t0]);
          else if (t0 === 0x36 && (t1 === 0x3A || t1 === 0x3C)) count("solup");
          else if (t0 === 0x38 && t1 === 0x3E) count("flagup");
          else if (t0 === 0x3E && t1 === 0 && V.lives === prev.lives + 1) count("flagget");
        }
      }
      if (prev.play && !play && sess) { save.games.unshift(sess); save.games.length = Math.min(save.games.length, 6); sess = null; dirty = true; }
    }
    radar = null;
    if (play) {
      if (!sess) sess = { score: 0, area: 0, deaths: 0, kills: {} };
      sess.score = sc; sess.area = A(V);
      if (sc > save.best || A(V) + 1 > save.bestArea) { save.best = Math.max(save.best, sc); save.bestArea = Math.max(save.bestArea, A(V) + 1); dirty = true; }
      if (V.dying === 0 && V.area < 16) last = { area: V.area, p: prog(V) };
      for (i = 0; i < 16; i++) { var t = V["g" + i]; if (t === 0x36 || t === 0x38 || t === 0x3A || t === 0x3C || t === 0x3E) radar = { t: t, x: V["gx" + i], y: V.obj ? V.obj[i * 8 + 2] - (V.obj[i * 8 + 2] > 236 ? 256 : 0) : undefined }; }
    }
    if (dirty) { persist(); dirty = false; }
    var pa = [], pk = [], pg = [];
    for (i = 0; i < 8; i++) { pa.push(V["a" + i]); pk.push(V["ak" + i]); }
    for (i = 0; i < 16; i++) pg.push(V["g" + i]);
    prev = { play: play, lives: V.lives, a: pa, ak: pk, g: pg };
  }
  DS.dbg = function () { return { total: save.total, deaths: save.deaths, games: save.games, best: save.best, bestArea: save.bestArea, sess: sess, kills: save.kills, radar: radar }; };

  // ---- 絵：砂漠の地上絵と，レーダー盤 ----
  var INK = "#3a1c0c", SAND = "#e8c088", AMBER = "#ffd060", CY = "#70f0e0";
  // 線だけの地上絵（自作．0〜100 の座標）
  var GLYPH = {
    bird: [[[50, 8], [50, 22], [44, 30], [44, 44], [8, 34], [10, 40], [42, 52], [12, 48], [14, 54], [42, 58], [20, 60], [22, 65], [43, 64], [45, 74], [36, 94], [41, 94], [48, 78], [49, 96], [53, 96], [54, 78], [61, 94], [66, 94], [57, 74], [59, 64], [80, 65], [82, 60], [60, 58], [88, 54], [90, 48], [60, 52], [92, 40], [94, 34], [58, 44], [58, 30], [52, 22], [52, 8]]],
    spider: [[[50, 30], [42, 34], [42, 42], [50, 46], [58, 42], [58, 34], [50, 30]], [[50, 46], [38, 54], [36, 70], [50, 80], [64, 70], [62, 54], [50, 46]], [[42, 36], [28, 22], [22, 4]], [[42, 40], [20, 36], [8, 20]], [[43, 44], [18, 52], [6, 70]], [[45, 45], [26, 64], [20, 92]], [[58, 36], [72, 22], [78, 4]], [[58, 40], [80, 36], [92, 20]], [[57, 44], [82, 52], [94, 70]], [[55, 45], [74, 64], [80, 92]]]
  };
  function glyph(g, n, x, y, s, c, w, rot) { g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(s / 100, s / 100); g.translate(-50, -50); g.strokeStyle = c; g.lineWidth = w * 100 / s; g.lineJoin = g.lineCap = "round"; GLYPH[n].forEach(function (l) { g.beginPath(); l.forEach(function (p, i) { g[i ? "lineTo" : "moveTo"](p[0], p[1]); }); g.stroke(); }); g.restore(); }
  function spiral(g, x, y, r, c, w, turns) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (var i = 0; i <= turns * 24; i++) { var a = i * 0.2618, q = r * i / (turns * 24); g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.lineTo(x + r * 1.8, y + r * 0.4); g.stroke(); }
  function sand(g, w, h, seed) {
    var R = DK.rnd(seed || 5), i; g.fillStyle = DK.grad(g, 0, 0, w * 0.5, h, ["#d89c66", "#bc7c4a", "#985c34"]); g.fillRect(0, 0, w, h);
    for (i = 0; i < 26; i++) { var x = R() * w, y = R() * h, r = 14 + R() * 60; g.globalAlpha = 0.13; g.fillStyle = DK.rad(g, x, y, 0, r, [i & 1 ? "#f0b070" : "#3c1808", "rgba(120,60,20,0)"]); g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (i = 0; i < 90 * w * h / 76800; i++) { g.globalAlpha = 0.16; g.fillStyle = "#5c2c10"; g.beginPath(); g.ellipse(R() * w, R() * h, 1 + R() * 2.4, 0.7 + R(), R() * 3, 0, 6.3); g.fill(); }
    for (i = 0; i < 700 * w * h / 76800; i++) { g.globalAlpha = 0.25 * R(); g.fillStyle = i & 1 ? "#ffe0b0" : "#200c04"; g.fillRect(R() * w, R() * h, 0.8, 0.8); } g.globalAlpha = 1;
  }
  function desert(key) {
    DK.put("des" + (key || ""), 0, 0, 320, 240, function (g, w, h) {
      sand(g, w, h, 8); g.globalAlpha = 0.6; var L = "#fff0cc"; g.strokeStyle = L; g.lineWidth = 0.7; [[0, 60, 320, 10], [0, 66, 320, 22], [180, 240, 320, 90], [196, 240, 320, 106], [0, 200, 120, 240]].forEach(function (p) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.stroke(); });
      g.globalAlpha = key === "r" ? 0.4 : 0.85; glyph(g, "bird", 266, 172, 112, L, 1.7, 0.35); glyph(g, "spider", 24, 40, 60, L, 1, 0.2); spiral(g, 40, 196, 26, L, 1.1, 4); g.globalAlpha = 1; g.fillStyle = DK.rad(g, w / 2, h / 2, 90, 220, ["rgba(0,0,0,0)", "rgba(50,16,0,.5)"]); g.fillRect(0, 0, w, h);
    });
  }
  // 金属の盤
  function metal(x, y, w, h, key, o) { o = o || {}; DK.card(x, y, w, h, { c: o.c || "#5c6468", c2: o.c2 || "#262c30", kind: "steel", line: o.line || "#0c0e10", r: o.r || 6, key: "mt" + key, more: function (g, w, h) { g.strokeStyle = "rgba(255,255,255,.22)"; g.lineWidth = 0.8; DK.rr(g, 2, 2, w - 4, h - 4, (o.r || 6) - 1); g.stroke(); if (o.riv) [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]].forEach(function (p) { g.fillStyle = "#0a0c0e"; g.beginPath(); g.arc(p[0], p[1], 2.3, 0, 6.3); g.fill(); g.fillStyle = "#a8b0b4"; g.beginPath(); g.arc(p[0] - 0.3, p[1] - 0.3, 1.6, 0, 6.3); g.fill(); }); } }); }
  // ソル（球の塔．中心 x, y）と旗
  function solPic(x, y, s, ghost) {
    var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); if (ghost) g.globalAlpha = ghost; g.fillStyle = "#0c0a0a"; g.beginPath(); g.moveTo(3, 6); g.lineTo(16, 17); g.lineTo(13, 11); g.lineTo(9, 2); g.fill(); g.beginPath(); g.arc(0, 0, 9, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, -3, -3.4, 0.5, 11, ["#ffffff", "#b8b8c0", "#5c5c66", "#303038"]); g.beginPath(); g.arc(0, 0, 8.2, 0, 6.3); g.fill(); g.strokeStyle = "rgba(20,20,30,.5)"; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 4.4, 0, 6.3); g.stroke(); g.restore();
  }
  function flagPic(x, y, s) { var g = DS.g; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = "#1c0c04"; g.beginPath(); g.moveTo(-1.8, -9); g.lineTo(11, -3); g.lineTo(1, 2.4); g.lineTo(1, 9); g.lineTo(-1.8, 9); g.fill(); g.fillStyle = "#ffe040"; g.beginPath(); g.moveTo(-0.8, -7.4); g.lineTo(8.6, -3); g.lineTo(-0.8, 1.2); g.fill(); g.fillStyle = "#e8e0c0"; g.fillRect(-0.9, -7.4, 1.2, 15.6); DK.txt("S", -7, -7, 12, "#ff4830", "center", "#1c0c04", 2.4); g.restore(); }
  function thing(k, x, y, s) { if (k === "F") flagPic(x, y, s); else solPic(x, y, s); }

  function header(V) {
    var play = playing(V), g = DS.g, i; metal(3, 2, 314, 22, "hd", { r: 5 }); DS.sys("SCORE", 10, 8.5, 8, "#ff8060"); DK.num(score(V), 42, 7, 1.5, "#fff");
    for (i = 0; i < (play ? V.lives > 5 ? 3 : V.lives - 1 : 0); i++) DK.artc("ship", 142 + i * 15, 13, 0.85); if (play && V.lives > 5) DS.sys("+" + (V.lives - 4), 184, 8, 9, "#fff"); if (play && V.lives === 1) DS.sys("さいごの1機", 146, 8.5, 9, "#ffb080");
    DK.fitx("やられた", tab ? 236 : 282, 8.5, 8, "#b8c0c4", "right", 40); DK.num(save.total, tab ? 239 : 285, 7, 1.5, "#ffb080"); if (tab) { DK.fitx("エリア", 258, 9, 8, CY, "left", 26); DK.num(play ? A(V) + 1 : "-", 311, 7, 1.5, AMBER, { al: "right" }); }
  }
  function hintsOf(a) { return HID.filter(function (h) { return h[0] === a; }); }
  // つぎに来る隠れキャラ（このエリアの残り．無ければ次のエリアの最初）．n＝あと何行（1 行 16 コマ）
  function nextOne(V) {
    var best = null, a = A(V), na = a === 15 ? 6 : a + 1; HID.forEach(function (h) { var d = h[0] === a ? V.row - h[1] : h[0] === na ? V.row + 256 - h[1] : -1; if (d > 0 && (!best || d < best.d)) best = { h: h, d: d, next: h[0] !== a }; }); return best;
  }
  function secs(d) { return Math.max(0, Math.round(d * 16 / 60)); }

  // 地上の写真：ゲームの画面の並びから，本物の地形を描く（自前アプリのとき）
  function ground(V) {
    if (!V.nta || !V.ntb || !V.bpal || !DS.img.chr) return null; var a = V.nta, b = V.ntb;
    var ca = DK.nt("a", DS.img.chr, a, 32, 30, V.bpal, function (x, y) { return DK.attr(a.slice(960), x, y); }), cb = DK.nt("b", DS.img.chr, b, 32, 30, V.bpal, function (x, y) { return DK.attr(b.slice(960), x, y); }); return ca && cb ? [ca, cb] : null;
  }
  // ---- レーダー盤 ----
  var RX = 58, RY = 31, RW = 148, RH = 176, RS = 0.555, AHEAD = 77;       // 横 256 画素ぶん，たては画面の上に AHEAD 画素ぶん先まで
  function scope(V) {
    var g = DS.g, play = playing(V), i, cx = RX + RW / 2, x0 = RX + (RW - 256 * RS) / 2, y0 = RY + AHEAD * RS, p = DK.pulse(16); metal(RX - 7, RY - 5, RW + 14, RH + 9, "sc", { r: 16, riv: 1 });
    function X(x) { return x0 + x * RS; } function Y(y) { return y0 + y * RS; }
    g.save(); DK.rr(g, RX, RY, RW, RH, 13); g.clip(); g.drawImage(DK.tex("sandscope", RW, RH, function (g, w, h) { sand(g, w, h, 3); g.globalAlpha = 0.8; glyph(g, "bird", w / 2, h * 0.56, 118, "#fff2d0", 2, 0); g.globalAlpha = 1; }), RX, RY, RW, RH);
    var gr = play && DS.ext ? ground(V) : null;
    if (gr) { var top = (V.scy + (V.ctl & 2 ? 240 : 0)) % 480; g.imageSmoothingEnabled = true; for (i = -1; i < 2; i++) { var yy = i * 240 - top; if (yy < 240 && yy > -240) clipDraw(gr[(i + 2) % 2], yy); if (yy + 480 < 240 && yy + 480 > -240) clipDraw(gr[(i + 2) % 2], yy + 480); } g.imageSmoothingEnabled = false; g.fillStyle = "rgba(20,30,10,.28)"; g.fillRect(RX, Y(0), RW, RH); }
    function clipDraw(c, yy) { var s = Math.max(0, -yy), e = Math.min(240, 240 - yy); if (e > s) g.drawImage(c, 0, s, 256, e - s, X(0), Y(yy + s), 256 * RS, (e - s) * RS + 0.4); }
    // 輪とめもり
    g.strokeStyle = "rgba(140,255,220,.35)"; g.lineWidth = 0.8; [30, 60, 90, 120].forEach(function (r) { g.beginPath(); g.arc(cx, Y(208), r, 0, 6.3); g.stroke(); }); g.beginPath(); g.moveTo(cx, RY); g.lineTo(cx, RY + RH); g.stroke();
    if (play) { var an = -1.5708 + Math.sin(DS.tick * 0.06) * 1.15; g.save(); g.translate(X(128), Y(208)); g.rotate(an); g.fillStyle = "rgba(120,255,210,.14)"; for (i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 190, -0.06 * (i + 1), 0.02); g.fill(); } g.restore(); }
    g.fillStyle = "rgba(10,20,20,.45)"; g.fillRect(RX, RY, RW, Y(0) - RY); g.fillStyle = CY; for (i = 0; i < RW; i += 8) g.fillRect(RX + i, Y(0) - 0.4, 5, 0.8);
    if (!play) { g.fillStyle = "rgba(40,14,4,.45)"; g.fillRect(RX, RY, RW, RH); DK.txt("ゲームを始めると", cx, RY + 66, 14, "#fff4d8", "center", INK, 4); DK.txt("レーダーが 動きだす", cx, RY + 86, 14, "#fff4d8", "center", INK, 4); g.restore(); return; }
    DK.fitx("この先", RX + 9, RY + 4, 8, CY, "left", 30, true);
    // 見えている敵：空＝赤い三角，地上＝橙の四角
    if (DS.ext && V.air && V.obj) {
      for (i = 0; i < 16; i++) { var t = V.obj[i * 8]; if (GK[t] && t !== 0x3C && !V.obj[i * 8 + 1]) { var ox = X(V.obj[i * 8 + 3] + 8), oy = Y(V.obj[i * 8 + 2] + 8); g.strokeStyle = "#ffb040"; g.lineWidth = 1.3; g.strokeRect(ox - 4.5, oy - 4.5, 9, 9); } }
      for (i = 0; i < 8; i++) if (V["a" + i] !== 0xDF5E && V["a" + i] !== 0xE2B4) { var ax = X(V.air[i * 16 + 4] + 8), ay = Y(V.air[i * 16 + 7] + 8); g.fillStyle = "#400800"; g.beginPath(); g.arc(ax, ay, 3.8, 0, 6.3); g.fill(); g.fillStyle = "#ff5038"; g.beginPath(); g.arc(ax, ay, 2.8, 0, 6.3); g.fill(); }
    }
    // 隠れキャラ
    if (save.show) {
      var a = A(V); HID.forEach(function (h) { var d = h[0] === a ? h[1] - V.row : h[0] === a + 1 ? h[1] - 256 - V.row : -999, y = d * 8 - 8; if (y < -AHEAD - 20 || y >= -8) return; mark(h[2], h[2] === "F" ? null : h[3], y, false); });
      for (i = 0; i < 16; i++) { var k = V["g" + i]; if (k === 0x36 || k === 0x38 || k === 0x3A || k === 0x3C || k === 0x3E) mark(k === 0x38 || k === 0x3E ? "F" : "S", V["gx" + i], V.obj && DS.ext ? V.obj[i * 8 + 2] - (V.obj[i * 8 + 2] > 236 ? 256 : 0) : 80, true); }
    }
    function mark(kind, x, y, on) {
      var yy = Y(y + 8); if (x === null) { g.fillStyle = "rgba(255,224,64," + (0.25 + p * 0.3) + ")"; g.fillRect(X(16), yy - 3, 224 * RS, 6); thing("F", cx, yy, 0.9); return; }
      var xx = X(x + 8); g.fillStyle = DK.rad(g, xx, yy, 0, 22, ["rgba(255,240,120,.85)", "rgba(255,200,40,0)"]); g.fillRect(xx - 22, yy - 22, 44, 44); thing(kind, xx, yy, on ? 1 : 0.85); g.strokeStyle = on ? "#fff" : "#ffe060"; g.lineWidth = 1.8; g.beginPath(); g.arc(xx, yy, 12 + p * 5, 0, 6.3); g.stroke(); g.strokeStyle = "rgba(255,230,96,.5)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(xx, yy + 14); g.lineTo(xx, Y(232)); g.stroke();
    }
    // 自機と照準
    if (DS.ext && V.px !== undefined && V.obj) { var sx = X(V.px + 8), sy = Y(V.py + 8), ty = Y(V.py + 8 - 64); g.strokeStyle = CY; g.lineWidth = 1.2; g.strokeRect(sx - 6, ty - 6, 12, 12); g.beginPath(); g.moveTo(sx - 9, ty); g.lineTo(sx - 3, ty); g.moveTo(sx + 3, ty); g.lineTo(sx + 9, ty); g.moveTo(sx, ty - 9); g.lineTo(sx, ty - 3); g.moveTo(sx, ty + 3); g.lineTo(sx, ty + 9); g.stroke(); DK.sticker("ship", sx, sy, 0.9, { edge: 1.1, flat: 1 }); }
    g.fillStyle = DK.grad(g, RX, RY, RX + 60, RY + 80, ["rgba(255,255,255,.22)", "rgba(255,255,255,0)"]); g.beginPath(); g.moveTo(RX, RY); g.lineTo(RX + 96, RY); g.lineTo(RX, RY + 96); g.fill(); g.restore(); g.strokeStyle = "#0a0c0e"; g.lineWidth = 2; DK.rr(g, RX, RY, RW, RH, 13); g.stroke();
  }
  // 左：16 エリアの帯（地上絵の巻き物）
  function strip(V) {
    var g = DS.g, play = playing(V), i, x = 6, w = 42, top = 31, sh = 11; metal(3, 26, 48, 185, "st", { r: 6 });
    DK.put("strip", x, top - 1, w, sh * 16 + 2, function (g, w, h) { sand(g, w, h, 12); g.globalAlpha = 0.5; spiral(g, 26, 28, 9, "#ffe6b8", 0.8, 3); glyph(g, "spider", 24, 74, 30, "#ffe6b8", 0.8); glyph(g, "bird", 24, 128, 36, "#ffe6b8", 0.9); g.globalAlpha = 1; for (var i = 1; i < 16; i++) { g.fillStyle = "rgba(50,16,4,.6)"; g.fillRect(0, i * sh + 1, w, 0.8); } });
    for (i = 0; i < 16; i++) {
      var y = top + (15 - i) * sh, here = play && A(V) === i; if (here) { g.fillStyle = "rgba(255,220,90,.55)"; g.fillRect(x, y, w, sh); g.strokeStyle = "#ffe060"; g.lineWidth = 1.4; g.strokeRect(x, y, w, sh); }
      DK.num(i + 1, x + 13, y + 2, 0.9, here ? "#401004" : "#ffe8c0", { al: "right" });
      if (save.show) hintsOf(i).forEach(function (h) { var hy = y + sh - 2.4 - (sh - 5) * (255 - h[1]) / 256; if (h[2] === "F") { g.fillStyle = "#ffe040"; g.beginPath(); g.moveTo(x + 17, hy - 2.6); g.lineTo(x + 22, hy - 0.6); g.lineTo(x + 17, hy + 1.4); g.fill(); } else { var hx = x + 17 + (w - 21) * h[3] / 256; g.fillStyle = "#200c04"; g.fillRect(hx - 1.7, hy - 1.7, 3.6, 3.6); g.fillStyle = "#e8f4ff"; g.fillRect(hx - 1, hy - 1, 2.2, 2.2); } });
      if (here) { var py = y + sh - 1 - (sh - 2) * prog(V); g.fillStyle = "#e03018"; g.fillRect(x, py - 0.5, w, 1.1); DK.sticker("ship", x + w + 1, py, 0.62, { edge: 1.2, flat: 1 }); }
    }
  }
  // 右：つぎの隠れキャラの札と，見せる／かくす
  function showBtn(x, y, w, h) {
    var g = DS.g, on = save.show, p = on ? 0 : DK.pulse(18); DK.rr(g, x - 1.5, y - 1.5, w + 3, h + 3, 7); g.fillStyle = "#1c0c04"; g.fill(); DK.rr(g, x, y, w, h, 6); g.fillStyle = DK.grad(g, 0, y, 0, y + h, on ? ["#8c7058", "#54402c"] : p > 0.5 ? ["#ffec80", "#f0a020"] : ["#ffdc58", "#d88410"]); g.fill(); g.fillStyle = "rgba(255,255,255,.3)"; DK.rr(g, x + 3, y + 2, w - 6, h * 0.35, 4); g.fill(); eye(x + 16, y + h / 2, on); DK.fitx(on ? "かくす" : "見せる", x + w / 2 + 10, y + h / 2 - 7.5, 14, on ? "#ffe8c8" : "#401804", "center", w - 34, true); DS.hit("show", x - 3, y - 3, w + 6, h + 6);
  }
  function eye(x, y, off) { var g = DS.g; g.strokeStyle = off ? "#ffe8c8" : "#401804"; g.fillStyle = g.strokeStyle; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x, y - 8, x + 8, y); g.quadraticCurveTo(x, y + 8, x - 8, y); g.stroke(); g.beginPath(); g.arc(x, y, 2.6, 0, 6.3); g.fill(); if (off) { g.beginPath(); g.moveTo(x - 7, y + 6); g.lineTo(x + 7, y - 6); g.stroke(); } }
  function drawArea(V) {
    desert(); scope(V); strip(V); var g = DS.g, play = playing(V), x = 218, w = 97, c = x + w / 2, i;
    var hot = save.show && play && radar; DK.card(x, 28, w, 104, { kind: "paper", c: hot ? "#fff0a0" : "#f0d8a4", c2: hot ? "#ffd050" : "#d8b478", line: "#5c3010", lw: 1.4, r: 4, key: "nx" + (hot ? "h" : "") });
    if (!play) { DK.fitx("隠れた ソルと 旗の", c, 38, 10, INK, "center", w - 10, true); DK.fitx("場所が 分かる", c, 52, 10, INK, "center", w - 10, true); solPic(x + 32, 96, 1.7); flagPic(x + 70, 96, 1.7); }
    else if (!save.show) { DK.fitx("隠れキャラ", c, 34, 12, INK, "center", w - 12, true); DK.txt("？", c, 50, 46, "#8c4c20", "center", "#fff0c8", 3); DK.fitx("場所は かくしています", c, 113, 8.5, "#6c3c18", "center", w - 10, true); }
    else if (radar) {
      var F = radar.t === 0x38 || radar.t === 0x3E, up = radar.t === 0x3E || radar.t === 0x3C || radar.t === 0x3A; thing(F ? "F" : "S", c, 57, 1.65 + DK.pulse(10) * 0.15); DK.fitx(F ? (up ? "旗が 出た！" : "旗が いる！") : up ? "ソルが 出た！" : "ソルが いる！", c, 86, 15, "#c01c10", "center", w - 8, true);
      if (DS.ext && V.px !== undefined && radar.y !== undefined) { var dx = radar.x - V.px, dy = radar.y - (V.py - 64), s = up && F ? "さわって 取ろう" : Math.abs(dx) > 5 ? (dx > 0 ? "右へ" : "左へ") : Math.abs(dy) > 7 ? (dy > 0 ? "さがれ" : "前へ") : "いまだ！ 撃て！"; var arrow = Math.abs(dx) > 5 ? (dx > 0 ? 0 : Math.PI) : Math.abs(dy) > 7 ? (dy > 0 ? 1.5708 : -1.5708) : null; if (up && F) arrow = null; if (arrow !== null) { g.save(); g.translate(x + 24 + Math.cos(arrow) * DK.pulse(8) * 4, 116 + Math.sin(arrow) * DK.pulse(8) * 3); g.rotate(arrow); g.fillStyle = "#c01c10"; g.beginPath(); g.moveTo(10, 0); g.lineTo(0, -9); g.lineTo(0, -4); g.lineTo(-9, -4); g.lineTo(-9, 4); g.lineTo(0, 4); g.lineTo(0, 9); g.fill(); g.restore(); DK.fitx(s, x + 64, 108, 15, INK, "center", 50, true); } else DK.fitx(s, c, 108, 14, "#c01c10", "center", w - 8, true); }
      else { g.fillStyle = "#8c5c2c"; g.fillRect(x + 8, 115, w - 16, 1.4); g.fillStyle = "#c01c10"; g.beginPath(); g.arc(x + 8 + (w - 16) * radar.x / 256, 115.6, 4.5, 0, 6.3); g.fill(); }
    } else {
      var N = nextOne(V); DK.fitx(N && N.next ? "つぎの エリアの" : "つぎの 隠れキャラ", c, 34, 9.5, "#6c3c18", "center", w - 10, true);
      if (N) { var FF = N.h[2] === "F", s2 = secs(N.d), n2 = "" + s2, k2 = 2.67; thing(N.h[2], x + 27, 62, 1.5); DK.fitx(FF ? "旗" : "ソル", x + 68, 54, 19, "#a02010", "center", 48, true); DK.fitx("あと", x + 22, 98, 11, INK, "center", 24, true); DK.num(n2, x + 62, 87, n2.length > 2 ? 2 : k2, s2 <= 5 ? "#d02010" : INK, { al: "center" }); DK.fitx("秒", x + w - 13, 98, 11, INK, "center", 18, true); if (FF) DK.fitx("横の場所は 毎回変わる", c, 117, 8, "#6c3c18", "center", w - 10); else { g.fillStyle = "#8c5c2c"; g.fillRect(x + 10, 121, w - 20, 1.4); g.fillStyle = "#c01c10"; g.beginPath(); g.arc(x + 10 + (w - 20) * (N.h[3] + 8) / 256, 121.6, 4, 0, 6.3); g.fill(); DK.fitx("左", x + 5, 111, 7, "#6c3c18"); DK.fitx("右", x + w - 5, 111, 7, "#6c3c18", "right"); } }
      else DK.fitx("この先には 無い", c, 70, 12, INK, "center", w - 10, true);
    }
    // 進み具合：74% の線
    var p = play ? prog(V) : 0, bp = (255 - BORDER) / 256, ok = p >= bp; DK.card(x, 137, w, 40, { kind: "paper", c: "#f0d8a4", c2: "#d8b478", line: "#5c3010", lw: 1.2, r: 4, key: "pg" }); DK.fitx("エリア", x + 7, 142, 9, "#6c3c18", "left", 26, true); DK.num(play ? A(V) + 1 : "-", x + 34, 140, 1.67, "#a02010"); DK.num(Math.round(p * 100) + "", x + w - 16, 142, 1.2, INK, { al: "right" }); DS.sys("%", x + w - 14, 143, 9, INK);
    DK.well(x + 6, 156, w - 12, 8, "#5c3418"); g.fillStyle = ok ? "#58c848" : "#4090e0"; DK.rr(g, x + 7, 157, Math.max(2, (w - 14) * p), 6, 2); g.fill(); g.fillStyle = "#ffe040"; g.fillRect(x + 7 + (w - 14) * bp, 154, 1.6, 12); DK.fitx(ok ? "やられても 次のエリアから" : "黄色の線まで 進めば 次から", c, 167, 7.2, ok ? "#1c6c18" : "#6c3c18", "center", w - 8, true);
    showBtn(x + 2, 182, w - 4, 25);
  }
  function drawHint(V) {
    desert("r"); var g = DS.g, cur = playing(V) ? A(V) : -1, a; DK.card(4, 27, 206, 32, { kind: "paper", c: "#f0d8a4", c2: "#d8b478", line: "#5c3010", lw: 1.2, r: 4, key: "h1" }); solPic(20, 42, 1.05); flagPic(44, 43, 1.1); DK.fitx("隠れキャラの場所", 58, 31, 14, "#a02010", "left", 146, true); DK.fitx("ブラスターを 当てると 出てくる", 58, 47, 8.5, INK, "left", 148); showBtn(218, 29, 96, 28);
    if (!save.show) { DK.card(40, 80, 240, 92, { kind: "paper", c: "#e8cc94", c2: "#c89c60", line: "#5c3010", r: 4, key: "h0" }); DK.txt("？", 160, 82, 50, "#8c4c20", "center", "#fff0c8", 3); DK.fitx("ヒントはかくしています", 160, 138, 13, INK, "center", 220, true); DK.fitx("自力で探したいときはこのままで", 160, 155, 9.5, "#6c3c18", "center", 220); return; }
    for (a = 0; a < 16; a++) {
      var x = 4 + (a % 4) * 78.5, y = 64 + (a >> 2) * 33.5, hs = hintsOf(a), on = a === cur, nm = 0; DK.card(x, y, 76, 31, { c: on ? "#ffe880" : "#ecd09c", c2: on ? "#f8b838" : "#d0a868", line: on ? "#c02810" : "#5c3010", lw: on ? 2 : 1, r: 3, key: "hc" + on });
      DK.num(a + 1, x + 4, y + 3, 1.33, on ? "#a01808" : INK); if (!hs.length) DK.fitx("なし", x + 46, y + 10, 10, "#8c6438", "center", 40); g.fillStyle = "rgba(92,48,16,.45)"; g.fillRect(x + 5, y + 25.4, 66, 1);
      hs.slice().sort(function (p, q) { return p[2] < q[2] ? 1 : -1; }).forEach(function (h) { var hx = x + 5 + 66 * (255 - h[1]) / 256; if (h[2] === "F") flagPic(hx + 1, y + 20, 0.62); else solPic(hx, y + 23, 0.42); }); var sn = hs.filter(function (h) { return h[2] === "S"; }).length, fn = hs.length - sn, tx = x + 73; if (sn) { DK.num("×" + sn, tx, y + 4, 1, INK, { al: "right" }) || 0; tx -= 24; solPic(tx, y + 8, 0.5); tx -= 10; } if (fn) flagPic(tx - (sn ? 2 : 6), y + 8, 0.6);
    }
    DK.txt("線の左がエリアの入口，右が出口．旗の横の場所は 毎回変わる", 160, 200, 8.5, "#fff0d0", "center", INK, 2.4);
  }
  function drawKills(V) {
    desert("r"); var sk = (sess && sess.kills) || (save.games[0] && save.games[0].kills) || {}, y, tot = 0, all = 0, k; DK.card(4, 27, 312, 183, { kind: "paper", c: "#f0d8a4", c2: "#dcb880", line: "#5c3010", lw: 1.2, r: 4, key: "kl" });
    for (k in sk) if (k.indexOf("up") < 0 && k !== "flagget") tot += sk[k];
    for (k in save.kills) if (k.indexOf("up") < 0 && k !== "flagget") all += save.kills[k];
    DK.fitx(sess ? "今回たおした数" : "前回たおした数", 12, 32, 11, "#a02010", "left", 90, true); DK.num(tot, 104, 30, 1.67, INK); DK.fitx("通算", 156, 32, 11, "#6c3c18", "left", 30, true); DK.num(all, 184, 30, 1.67, INK); DK.fitx("左＝今回／右＝通算", 310, 34, 8, "#6c3c18", "right", 62);
    function row(e, x, yy, w) { var n = sk[e[0]] || 0, m = save.kills[e[0]] || 0; DK.fitx(e[1] + (e[2] ? "" : ""), x, yy, 8.5, n ? INK : "#8c6844", "left", w - 66, n > 0); DK.num(n, x + w - 34, yy, 1, n ? "#c02010" : "#b89468", { al: "right" }); DK.num(m, x + w, yy, 1, m ? INK : "#b89468", { al: "right" }); }
    function col(list, x, w, title, c) { DK.tag(title, x - 2, 48, { bg: c, z: 8.5, w: w + 4 }); y = 66; list.forEach(function (e) { row(e, x, y, w); y += 11.4; }); }
    col(AIR, 14, 138, "空の敵（ザッパー）", "#2c5c98"); col(GND, 168, 140, "地上物（ブラスター）", "#a85c10"); y += 3; DK.tag("隠れキャラ", 166, y, { bg: "#a02010", z: 8.5, w: 144 }); y += 17; EXTRA.forEach(function (e) { row(e, 168, y, 140); y += 11; });
    DK.fitx("走る地上物とボスは 数えていません", 14, 203 - 1, 7.5, "#8c6844", "left", 150);
  }
  var resetArm = 0;
  function drawRecord(V) {
    desert("r"); var g = DS.g, O = { kind: "paper", c: "#f0d8a4", c2: "#d8b478", line: "#5c3010", lw: 1.2, r: 4 }; function card(x, y, w, h, k) { DK.card(x, y, w, h, Object.assign({ key: k }, O)); }
    card(4, 28, 152, 62, "r1"); DK.fitx("自己ベスト", 12, 32, 10, "#a02010", "left", 100, true); DK.num(save.best, 12, 45, 2, INK); DK.fitx(save.bestArea ? "最高到達 エリア " + save.bestArea : "最高到達 −", 12, 64, 9, INK, "left", 136, true); DK.fitx("ゲームのハイスコア", 12, 77, 8, "#6c3c18", "left", 80); DK.num(digits(V, "h"), 150, 77, 1, INK, { al: "right" });
    card(162, 28, 154, 62, "r2"); DK.fitx("最近のゲーム", 170, 32, 10, "#a02010", "left", 100, true);
    for (var i = 0; i < 4; i++) { var gm = save.games[i]; if (!gm) break; DK.num(gm.score, 226, 46 + i * 11, 1, INK, { al: "right" }); DK.fitx("エリア" + (gm.area + 1) + " ミス" + gm.deaths, 234, 45 + i * 11, 9, "#6c3c18", "left", 78); }
    if (!save.games.length) DS.sys("まだありません", 170, 50, 9, "#8c6844");
    card(4, 95, 312, 115, "r3"); DK.fitx("エリアごとの やられた回数と 場所", 12, 100, 10, "#a02010", "left", 190, true); DK.fitx("下＝入口　上＝出口", 160, 114, 8, "#6c3c18", "center", 200);
    for (var a = 0; a < 16; a++) {
      var L = save.deaths[a] || [], x = 12 + a * 18.8; g.fillStyle = "rgba(108,60,24,.28)"; g.fillRect(x, 126, 15, 62); DK.num(a + 1, x + 7.5, 193, 1, INK, { al: "center" }); L.forEach(function (d, k) { g.fillStyle = "#c02010"; g.beginPath(); g.arc(x + 3 + k % 4 * 3, 185 - 56 * d / 100, 2, 0, 6.3); g.fill(); }); if (L.length) DK.num(L.length, x + 7.5, 117, 0.9, "#c02010", { al: "center" });
    }
    var arm = resetArm && DS.tick - resetArm < 45; DK.btn("reset", 226, 97, 84, 16, arm ? "もう一度で消す" : "記録を消す", arm, { c: "#a02818", c2: "#641008", z: 9 });
  }
  DS.start({
    assets: { art: "assets/art.png", chr: "assets/chr.png", font: "assets/font.png" },
    font: { rows: ["0123456789ABCDEF", "GHIJKLMNOP\u0000RSTUV", "WXYZ\u0000.-!"], daku: "none" },
    init: function (V) {
      var d = { lives: 0, alive: 0, area: 0, row: 255, dying: 0 }, i;
      for (i = 0; i < 7; i++) { d["d" + i] = 0; d["h" + i] = 0; }
      for (i = 0; i < 16; i++) { d["g" + i] = 0; d["gx" + i] = 0; }
      for (i = 0; i < 8; i++) { d["a" + i] = 0xDF5E; d["ak" + i] = 0; }
      for (var k in d) if (!(k in V)) V[k] = d[k];
      if (DS.q.get("fresh")) { save = blank(); if (DS.q.get("show")) save.show = true; }
      var b = blank(); for (var n in b) if (save[n] === undefined) save[n] = b[n];
    },
    update: update,
    draw: function (g, V) { [drawArea, drawHint, drawKills, drawRecord][tab](V); header(V); DK.tabs(TABS, tab, { bg: "#1c0c06", on: "#ffe0a0", on2: "#e8b050", off: "#7c4424", off2: "#54280f", inkOn: "#5a1c08", inkOff: "#f8dcb0", line: "#2c1006", z: 12.5 }); },
    tap: function (id) {
      if (!id) return;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id === "show") { save.show = !save.show; persist(); }
      else if (id === "reset") { if (resetArm && DS.tick - resetArm < 45) { var s = save.show; save = blank(); save.show = s; persist(); resetArm = 0; } else resetArm = DS.tick; }
    }
  });
})();
