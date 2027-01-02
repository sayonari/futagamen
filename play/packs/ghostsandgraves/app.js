/* 墓守の芝生 … Ghosts And Graves（作：Anthony Bongers，Unlicense）の下画面．絵はすべてここで描いている（作品の絵は使っていない）．GPL-3.0-or-later
 * 盤（$066E〜）を読んで大きく描き，触ったマスへカーソル（$60/$61）を動かして A か B を押す．盤へは直接書かないので，音も上の画面も判定も，ゲームの規則どおりに動く． */
(function () {
  "use strict";
  var INK = "#16382a", LAWN = "#1f9150", LAWN2 = "#2aa35d", LDK = "#0f5c36", MINT = "#bdf0d0", CREAM = "#fff3dd", RED = "#e0483a", GOLD = "#f0b03c", SOIL = "#6b3d22", SOILD = "#4a2715", STONE = "#a79bd8", STD = "#5b4a9e", WOOD = "#8a5a34";
  var g, T = 0, real = false, snap = null, over = 0, tool = 0, want = {}, busy = {}, order = [], hold = null, note = "", noteT = -9, noteC = INK, bad = {}, badT = -9, viewW = 0, seenW = -1, rep = 0, all = 0, drag = null, pops = {}, prevB = null, parts = [], lastScr = -1, winT = -9, press0 = null;
  var now = function () { return Date.now() / 1000; };
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

  // ---------- 描く道具 ----------
  function poly(p, close) { g.beginPath(); for (var i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[0], p[1]); if (close) g.closePath(); }
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); }
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fill(c) { g.fillStyle = c; g.fill(); }
  function line(c, w) { g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
  function txt(s, x, y, z, c, al, w, edge) {      // y は字の中央．w を越えるときは，字を小さくして収める
    s = DS.tr(s); var f = "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.font = "bold " + z + f; g.textBaseline = "middle"; g.textAlign = al || "center";
    if (w) { var m = g.measureText(s).width; if (m > w) { z = Math.max(z * .62, z * w / m); g.font = "bold " + z + f; } }
    if (edge) { g.lineJoin = "round"; g.strokeStyle = edge; g.lineWidth = Math.max(2, z * .24); g.strokeText(s, x, y, w || 320); }
    g.fillStyle = c; g.fillText(s, x, y, w || 320); g.textAlign = "left";
  }
  function para(s, x, y, w, z, c, lh) {      // 折り返し．英語は語の切れ目で
    s = DS.tr(s); g.font = "bold " + z + "px 'Hiragino Maru Gothic ProN','Hiragino Kaku Gothic ProN','Noto Sans CJK JP','Noto Sans JP',sans-serif"; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = c;
    var en = DS.lang !== "ja", u = en ? s.split(/(?<= )/) : Array.from(s), l = "", out = [];
    u.forEach(function (q) { if (q === "\n") { out.push(l); l = ""; return; } if (g.measureText(l + q.trimEnd()).width > w && l && !/^[，．）」]$/.test(q)) { out.push(l); l = ""; } l += q; }); if (l) out.push(l);
    out.forEach(function (t, i) { g.fillText(t, x, y + i * (lh || z * 1.45)); }); return out.length;
  }
  var cache = {}, nCache = 0;
  function spr(key, w, h, fn) {      // 作り置き（画面の細かさに合わせて一度だけ描く）
    var s = document.getElementById("c") ? (document.getElementById("c").width / 320 || 3) : 3; key += "@" + s; var c = cache[key]; if (c) return c;
    if (++nCache > 90) { cache = {}; nCache = 1; }
    c = document.createElement("canvas"); c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); var o = g; g = c.getContext("2d"); g.setTransform(s, 0, 0, s, 0, 0); fn(); g = o; c.lw = c.width / s; c.lh = c.height / s; return (cache[key] = c);
  }
  function put(c, x, y) { g.drawImage(c, x, y, c.lw, c.lh); }

  // ---------- 絵 ----------
  function ghostArt(z, mood, t) {      // 中心 (0,0)，だいたい z 四方．mood 0 ふつう 1 こまり 2 うれしい 3 てれ
    var k = z / 20, i; g.save(); g.scale(k, k);
    g.beginPath(); g.moveTo(-6.6, 1); g.bezierCurveTo(-7, -9.6, 7, -9.6, 6.6, 1); g.lineTo(6.8, 6.4); for (i = 0; i < 4; i++) { var x = 6.8 - i * 3.4; g.quadraticCurveTo(x - .9, 9.2 + Math.sin(t * 4 + i) * .7, x - 1.7, 7.2); g.quadraticCurveTo(x - 2.5, 5.4, x - 3.4, 6.6); } g.closePath();
    g.save(); g.translate(.5, 1); fill("rgba(10,50,30,.28)"); g.restore(); fill(mood === 1 ? "#ffd2c4" : CREAM); line(INK, 1.25);
    g.beginPath(); g.moveTo(-4.9, 5); g.bezierCurveTo(-5.6, -6.8, -1.6, -7.2, -.6, -6.9); line("rgba(255,255,255,.95)", 1);
    g.fillStyle = INK; if (mood === 2) { g.lineWidth = 1.2; g.strokeStyle = INK; g.beginPath(); g.arc(-2.4, -1.2, 1.3, 3.3, 6.1); g.stroke(); g.beginPath(); g.arc(2.8, -1.2, 1.3, 3.3, 6.1); g.stroke(); }
    else { g.beginPath(); g.ellipse(-2.4, -1.4, 1.05, mood === 3 ? .5 : 1.6, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(2.8, -1.4, 1.05, mood === 3 ? .5 : 1.6, 0, 0, 7); g.fill(); }
    if (mood === 1) { g.beginPath(); g.arc(.2, 3.6, 1.5, 3.4, 6); line(INK, 1.1); } else { g.beginPath(); g.ellipse(.2, 1.9, mood === 2 ? 1.7 : 1.1, mood === 2 ? 1.5 : .9, 0, 0, 7); fill(mood === 2 ? "#c2543f" : INK); }
    g.fillStyle = mood === 3 ? "rgba(235,100,90,.65)" : "rgba(240,140,120,.5)"; g.beginPath(); g.ellipse(-4.4, 1, 1.3, .8, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(4.8, 1, 1.3, .8, 0, 0, 7); g.fill(); g.restore();
  }
  function graveArt(z, dir, paid) {      // dir 0 なし 1 上 2 右 3 下 4 左
    var k = z / 20; g.save(); g.scale(k, k);
    g.beginPath(); g.ellipse(0, 7.6, 8.6, 2.3, 0, 0, 7); fill("rgba(8,45,28,.4)");
    g.beginPath(); g.moveTo(-6.4, 7.4); g.lineTo(-6.4, -2.4); g.bezierCurveTo(-6.4, -10.6, 6.4, -10.6, 6.4, -2.4); g.lineTo(6.4, 7.4); g.closePath(); fill(STD); line(INK, 1.3);
    g.beginPath(); g.moveTo(-5, 5.8); g.lineTo(-5, -2.2); g.bezierCurveTo(-5, -9, 4.6, -9, 4.6, -2.2); g.lineTo(4.6, 5.8); g.closePath(); fill(STONE);
    g.beginPath(); g.moveTo(-3.8, 4.4); g.lineTo(-3.8, -2); g.bezierCurveTo(-3.6, -6.6, -.8, -7.2, 0, -7.2); line("#e6e0ff", 1.1);
    if (dir) { g.save(); g.rotate((dir - 1) * Math.PI / 2); poly([0, -5, 3.9, -.4, 1.4, -.4, 1.4, 4, -1.4, 4, -1.4, -.4, -3.9, -.4], 1); fill(GOLD); line(INK, .9); g.restore(); }
    else { g.fillStyle = STD; g.fillRect(-2.8, -3, 5.4, 1.1); g.fillRect(-2.8, -.7, 3.2, 1.1); g.fillRect(1.2, -.7, 1.4, 1.1); g.fillRect(-2.8, 1.6, 5.4, 1.1); }
    rr(-8, 5.6, 16, 3.2, 1.4); fill("#8478bd"); line(INK, 1.1);
    if (paid) { [[-6, 4.6, "#f7a7b8"], [6.2, 4.9, "#ffd96b"]].forEach(function (f) { for (var i = 0; i < 5; i++) { circ(f[0] + Math.cos(i * 1.257) * 1.3, f[1] + Math.sin(i * 1.257) * 1.3, 1); fill(f[2]); } circ(f[0], f[1], .8); fill("#fff"); }); }
    g.restore();
  }
  function soilArt(z, seed) {
    var r = rng(seed * 97 + 5), i, n = 18, p = [], q = [], k = z / 20; g.save(); g.scale(k, k);
    for (i = 0; i < n; i++) { var a = i / n * 6.283, u = Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), -.25) * (7.7 + r() * .9); p.push(Math.cos(a) * u, Math.sin(a) * u); q.push(Math.cos(a) * u * .8, Math.sin(a) * u * .8 + .8); }
    poly(p, 1); fill("#b5713e"); poly(q, 1); fill(SOILD); g.save(); poly(q, 1); g.clip(); g.translate(0, 1.6); poly(q, 1); fill(SOIL); for (i = 0; i < 9; i++) { circ(r() * 12 - 6, r() * 12 - 6, .4 + r() * .8); fill(r() < .5 ? "#8c5533" : SOILD); } g.restore(); g.restore();
  }
  function tuft(x, y, s, c) { g.strokeStyle = c; g.lineWidth = .7 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 1.8 * s, y - 2.4 * s); g.moveTo(x + .4 * s, y); g.lineTo(x + .5 * s, y - 3.4 * s); g.moveTo(x + .9 * s, y); g.lineTo(x + 2.7 * s, y - 2 * s); g.stroke(); g.lineCap = "butt"; }
  function hedge(x, y, w, h) {      // 波うつ縁の芝生
    var i, n = Math.round(w / 9), m = Math.round(h / 9), r = 5.2; function row(o, c, d) { g.fillStyle = c; for (i = 0; i <= n; i++) { circ(x + w * i / n, y + o, r + d); g.fill(); circ(x + w * i / n, y + h + o, r + d); g.fill(); } for (i = 0; i <= m; i++) { circ(x, y + h * i / m + o, r + d); g.fill(); circ(x + w, y + h * i / m + o, r + d); g.fill(); } }
    row(2.6, "rgba(20,90,55,.35)", 1); row(0, INK, 1.2); row(0, LDK, 0); g.fillStyle = LDK; g.fillRect(x, y, w, h);
    g.fillStyle = "rgba(90,200,130,.45)"; for (i = 0; i <= n; i++) { circ(x + w * i / n - 1, y - 2, 1.5); g.fill(); }
  }
  function meadow() {      // 盤のまわりの草原
    put(spr("meadow", 320, 240, function () {
      var r = rng(41), i; g.fillStyle = MINT; g.fillRect(0, 0, 320, 240);
      for (i = 0; i < 26; i++) { g.beginPath(); g.ellipse(r() * 320, r() * 240, 20 + r() * 40, 8 + r() * 14, 0, 0, 7); fill(r() < .5 ? "rgba(255,255,255,.14)" : "rgba(80,190,130,.10)"); }
      for (i = 0; i < 90; i++) tuft(r() * 320, r() * 240, .8 + r() * .5, r() < .6 ? "#6fcf98" : "#8adcae");
      for (i = 0; i < 26; i++) { var x = r() * 320, y = r() * 240; g.save(); g.translate(x, y); g.rotate(r() * 6); poly([-2.6, 0, 0, -1.3, 2.6, 0, 0, 1.3], 1); fill(["#3b6b4d", "#d98d4a", "#e9b65c"][i % 3]); g.restore(); }
    }), 0, 0);
  }

  // ---------- 盤 ----------
  var B = { x: 0, y: 0, c: 20, hd: 16, w: 0, h: 0 };
  function geom(w, h) { var c = Math.floor(Math.min(200 / (w + .75), 220 / (h + .75), 36) * 2) / 2, hd = Math.max(14, c * .78); B.c = c; B.hd = hd; B.w = w; B.h = h; B.x = Math.round(108 + (206 - (w * c + hd)) / 2 + hd); B.y = Math.round(10 + (220 - (h * c + hd)) / 2 + hd); }
  function at(x, y) { var i = Math.floor((x - B.x) / B.c), j = Math.floor((y - B.y) / B.c); return i < 0 || j < 0 || i >= B.w || j >= B.h ? -1 : j * B.w + i; }
  function isG(b, x, y, w, h) { return x >= 0 && y >= 0 && x < w && y < h && b[y * w + x] >= 2 && b[y * w + x] <= 6; }
  function near4(b, k, w, h) { var x = k % w, y = k / w | 0; return isG(b, x - 1, y, w, h) || isG(b, x + 1, y, w, h) || isG(b, x, y - 1, w, h) || isG(b, x, y + 1, w, h); }
  function look(s) {      // いまの盤から，見れば分かることだけを数える（答えの盤は使わない）
    var b = s.b, w = s.w, h = s.h, r = { row: [], col: [], ghosts: 0, graves: 0, touch: {}, lone: {} }, x, y, k, i, j;
    for (y = 0; y < h; y++) r.row[y] = 0; for (x = 0; x < w; x++) r.col[x] = 0;
    for (k = 0; k < w * h; k++) { x = k % w; y = k / w | 0; if (b[k] >= 2 && b[k] <= 6) r.graves++; if (b[k] !== 1) continue; r.ghosts++; r.row[y]++; r.col[x]++; if (!near4(b, k, w, h)) r.lone[k] = 1;
      for (j = -1; j < 2; j++) for (i = -1; i < 2; i++) if ((i || j) && x + i >= 0 && y + j >= 0 && x + i < w && y + j < h && b[(y + j) * w + x + i] === 1) r.touch[k] = 1; }
    return r;
  }
  function sure(s, r) {      // 数字と隣り合いの決まりだけで「幽霊はいない」と分かる空きマス
    var out = [], w = s.w, h = s.h, k, i, j; for (k = 0; k < w * h; k++) { if (s.b[k] !== 0) continue; var x = k % w, y = k / w | 0, no = r.row[y] >= s.rows[y] || r.col[x] >= s.cols[x] || !near4(s.b, k, w, h);
      for (j = -1; j < 2 && !no; j++) for (i = -1; i < 2; i++) if (x + i >= 0 && y + j >= 0 && x + i < w && y + j < h && s.b[(y + j) * w + x + i] === 1) no = true;
      if (no) out.push(k); } return out;
  }
  function cur() { var w = V("w"), h = V("h"), b = V("board", []); if (!w || !h || w > 10 || h > 11 || b.length < w * h) return null; return { w: w, h: h, b: b.slice(0, w * h), rows: V("rows", []).slice(0, h), cols: V("cols", []).slice(0, w), type: V("type"), a: V("ans", []) }; }
  function playing() { return V("scr") === 3 && V("prev") === 3 && !V("ok") && !!cur(); }

  // ---------- ゲームへ伝える ----------
  // カーソルを置き，押しっぱなし扱いを消し（$0A=0），A か B を2コマ押す．同じコマで読まれるので，続けて触っても1回ずつ数えられる
  function hit(k, btn) { DS.writes([[0x60, k % B.w], [0x61, k / B.w | 0], [0x0A, 0]]); DS.press(btn, 2); }
  function go(btn) { DS.write(0x0A, 0); DS.press(btn, 3); DS.buzz(12); }
  function wish(k, t) { if (!(k in want)) order.push(k); want[k] = t; pump(); }
  function pump() {
    if (!playing()) { want = {}; order = []; busy = null; return; }
    var s = cur(), t = now(); if (busy && busy.k !== undefined) { if (s.b[busy.k] === busy.from && t - busy.t < .4 && t >= busy.t) return; busy = null; }
    while (order.length) {
      var k = order[0], c = s.b[k], w = want[k]; if (c === w || (c >= 2) !== (w >= 2) && c !== 7 && w !== 7) { delete want[k]; order.shift(); continue; }
      var btn = "a"; if (c >= 2 && c <= 6) btn = (w - c + 5) % 5 <= 2 ? "a" : "b"; else if (s.type !== 2) { var cyc = [0, 7, 1], f = (cyc.indexOf(w) - cyc.indexOf(c) + 3) % 3; btn = f === 1 ? "a" : "b"; }
      busy = { k: k, from: c, t: t }; hit(k, btn); return;
    }
  }
  function val(k) { return k in want ? want[k] : cur().b[k]; }
  function say(s, c) { note = s; noteT = now(); noteC = c || CREAM; }

  // ---------- 触る ----------
  var TOOLS = [["順番に", "空き→掘る→幽霊"], ["掘る", "幽霊のいない所"], ["幽霊", "ここにいる"]];
  function nextOf(k) { var c = val(k), s = cur(), ns = s.type === 2; if (c >= 2 && c <= 6) return c === 6 ? 2 : c + 1; if (tool === 2 || ns) return c === 1 ? 0 : 1; if (tool === 1) return c === 7 ? 0 : 7; return c === 0 ? 7 : c === 7 ? 1 : 0; }
  function down(id, x, y) {
    if (playing()) { var k = at(x, y); if (k >= 0) { var c = val(k), n = nextOf(k); drag = { id: id, k0: k, last: k, from: c, to: n, moved: false }; wish(k, n); DS.buzz(10); pops[k] = now(); return; } }
    var h = hitAt(x, y); if (h) act(h);
  }
  function move(id, x, y) {      // なぞると，つづけて掘る（原作で A を押したまま動くのと同じ）
    if (!drag || drag.id !== id || !playing()) return; var k = at(x, y); if (k < 0 || k === drag.last) return; drag.last = k; if (drag.from >= 1 && drag.from <= 6 || cur().type === 2) return;
    if (!drag.moved) { drag.moved = true; if (drag.from === 0 && drag.to !== 7) wish(drag.k0, 7); if (drag.from === 7) wish(drag.k0, 0); }
    if (val(k) === drag.from) { wish(k, drag.from === 0 ? 7 : 0); pops[k] = now(); DS.buzz(6); }
  }
  function up(id) { if (drag && drag.id === id) drag = null; }
  var hits = [];
  function hot(id, x, y, w, h) { hits.push([id, x, y, w, h]); }
  function hitAt(x, y) { for (var i = hits.length - 1; i >= 0; i--) { var h = hits[i]; if (x >= h[1] && x < h[1] + h[3] && y >= h[2] && y < h[2] + h[4]) return h[0]; } return null; }
  function act(h) {
    press0 = [h, now()]; var s, r, k, a = h.split(":");
    if (a[0] === "tool") { if (cur().type === 2 && a[1] === "1") return say("この問題は シャベル禁止"); tool = +a[1]; DS.save("gg.tool", tool); DS.buzz(8); }
    if (h === "sure") { s = cur(); if (s.type === 2) return say("この問題は シャベル禁止"); a = sure(s, look(s)); if (!a.length) return say("すぐに掘れる所は もう無い"); a.forEach(function (k) { wish(k, 7); }); DS.buzz(20); say(a.length + "マス 掘る"); }
    if (h === "hold") { s = cur(); if (!hold) { hold = s.b; say("ここから 仮に置いてみる", GOLD); } else { for (k = 0; k < s.b.length; k++) if (s.b[k] !== hold[k] && (hold[k] < 2 || hold[k] === 7)) wish(k, hold[k]); hold = null; say("仮置きの前へ もどした", GOLD); } DS.buzz(16); }
    if (h === "keep") { hold = null; say("仮置きを 決まりにした", GOLD); DS.buzz(16); }
    if (h === "check") { s = cur(); bad = {}; r = 0; for (k = 0; k < s.b.length; k++) if (s.b[k] === 1 && s.a[k] !== 1 || s.b[k] === 7 && s.a[k] === 1) { bad[k] = 1; r++; } badT = now(); say(r ? "ちがう所が " + r + "つ" : "いまの所 まちがいなし", r ? "#ffb3a3" : "#c9f7b0"); DS.buzz(r ? 60 : 16); }
    if (h === "leave") { if (now() - askT < 3) { askT = -9; go("select"); } else { askT = now(); say("もう一度さわると 地図へもどる"); } }
    if (h === "next") go("a");
    if (h === "start") go("start");
    if (h === "w-" || h === "w+") { viewW = Math.max(0, Math.min(24, viewW + (h === "w+" ? 1 : -1))); DS.buzz(8); }
    if (h === "learn") go("select");
    if (a[0] === "lv") { k = +a[1]; var p = V("world") * 28 + V("level"); if (k > front()) return; if (!DS.ext && k !== p) return; if (k !== p && !rep) { rep = front() + 1; DS.save("gg.rep", rep); }
      DS.writes([[0x6000, k / 28 | 0], [0x6001, k % 28], [0x0A, 0]]); DS.press("a", 3); DS.buzz(16); }
  }
  var askT = -9, back = false;
  function front() { return all ? 699 : rep ? rep - 1 : V("world") * 28 + V("level"); }

  // ---------- 場面 ----------
  function sign(x, y, w, h, c) { rr(x + 1, y + 2, w, h, 4); fill("rgba(10,50,30,.35)"); rr(x, y, w, h, 4); fill(c || WOOD); line(INK, 1.3); g.save(); rr(x, y, w, h, 4); g.clip(); g.strokeStyle = "rgba(60,30,12,.25)"; g.lineWidth = .7; for (var i = 1; i < h / 6; i++) { g.beginPath(); g.moveTo(x, y + i * 6); g.bezierCurveTo(x + w * .3, y + i * 6 - 2, x + w * .7, y + i * 6 + 2, x + w, y + i * 6); g.stroke(); } g.fillStyle = "rgba(255,230,180,.25)"; g.fillRect(x, y + .8, w, 1.2); g.restore(); }
  function btn(id, x, y, w, h, s, o) {      // 石の押し板
    o = o || {}; var p = press0 && press0[0] === id && now() - press0[1] < .14 ? 1.5 : 0; rr(x, y + 2.4, w, h, 5); fill(INK); rr(x, y + p, w, h, 5); fill(o.on ? GOLD : o.c || "#e9f7e4"); line(INK, 1.2); rr(x + 1.6, y + 1.4 + p, w - 3.2, 3, 2); fill("rgba(255,255,255,.55)");
    if (o.icon) { g.save(); g.translate(x + 12, y + h / 2 + p); o.icon(); g.restore(); } var tx = o.icon ? x + 23 : x + w / 2; txt(s, tx, y + h / 2 + p + .5, o.z || 11, o.off ? "rgba(22,56,42,.4)" : INK, o.icon ? "left" : "center", o.icon ? w - 26 : w - 6); hot(id, x - 1, y - 1, w + 2, h + 4);
  }
  var MODE = ["", "ふつう", "シャベル禁止", "てれ屋の幽霊", "時間と競争"], MC = ["", "#2f7f56", "#2f6fb5", "#7a5fc0", "#d2603a"];
  function shovel(k) { g.save(); g.scale(k, k); g.rotate(.7); g.beginPath(); g.moveTo(0, -7); g.lineTo(0, 1); line(INK, 3); line("#c98a4c", 1.6); g.beginPath(); g.moveTo(-3.2, 0); g.lineTo(3.2, 0); g.lineTo(3, 4); g.quadraticCurveTo(0, 9.4, -3, 4); g.closePath(); fill("#cfd6e4"); line(INK, 1); g.beginPath(); g.moveTo(-2, -7.2); g.lineTo(2, -7.2); line(INK, 2.4); g.restore(); }
  function clockIc(k) { circ(0, 0, 6.6 * k); fill("#fff"); line(INK, 1.4 * k); poly([0, -4 * k, 0, 0, 3 * k, 1.4 * k]); line(RED, 1.4 * k); }
  function side(s, r, t) {
    var y0, d = V("time", [0, 0, 0, 0]), lv = V("level") + 1, tm = V("time", []); sign(6, 6, 96, 46);
    txt("世界 " + (V("world") + 1) + "　" + lv + "問め", 54, 16, 11.5, CREAM, "center", 88); rr(12, 24, 84, 11.5, 5.7); fill(MC[s.type] || MC[1]); txt(MODE[s.type] || "", 54, 30, 9, "#fff", "center", 78);
    var ms = "" + d[2] + d[3] + ":" + d[0] + d[1], hot1 = s.type === 4 && !d[2] && !d[3] && d[0] < 3; txt(ms, 54, 44, 11, hot1 ? "#ffd36b" : "#f2dcb4");
    // 幽霊の残り
    var left = r.graves - r.ghosts; rr(6, 57, 96, 22, 6); fill("rgba(255,255,255,.72)"); line(INK, 1); g.save(); g.translate(20, 68 + Math.sin(t * 2)); ghostArt(17, left < 0 ? 1 : 0, t); g.restore(); txt("あと", 33, 68.5, 9.5, INK, "left", 24); txt(String(left), 71, 68.5, 16, left < 0 ? RED : INK, "center"); txt("体", 88, 69, 9.5, INK, "center", 18);
    var ns = s.type === 2, ic = [function () { soilArt(11, 3); g.translate(3, 2); ghostArt(10, 0, 0); }, function () { shovel(.95); }, function () { ghostArt(15, 2, 0); }];
    if (ns) { rr(6, 84, 96, 88, 6); fill("rgba(255,255,255,.72)"); line(INK, 1); g.save(); g.translate(54, 104); shovel(1.9); poly([-13, 13, 13, -13]); line(RED, 3); g.restore(); para("さわると すぐに幽霊．掘った印は 付けられない", 13, 131, 84, 9.5, INK, 12.5); }
    else for (var i = 0; i < 3; i++) btn("tool:" + i, 6, 84 + i * 23, 96, 19, TOOLS[i][0], { on: tool === i, icon: ic[i] });
    y0 = ns ? 178 : 156; if (!ns) { btn("sure", 6, y0, 96, 18, "分かる所を掘る", { c: "#d8e9ff", z: 10 }); y0 += 22; }
    if (hold) { btn("hold", 6, y0, 47, 18, "もどす", { on: 1, z: 10 }); btn("keep", 55, y0, 47, 18, "決まり", { on: 1, z: 10 }); } else btn("hold", 6, y0, 96, 18, "仮に置いてみる", { c: "#d8e9ff", z: 10 });
    btn("check", 6, y0 + 22, 47, 18, "点検", { c: "#d8e9ff", z: 10 }); btn("leave", 55, y0 + 22, 47, 18, "地図へ", { c: "#e8dcc8", z: 10 });
  }
  function board(s, r, t, done) {
    geom(s.w, s.h); var c = B.c, x, y, k;
    put(spr("lawn" + s.w + "x" + s.h, 320, 240, function () {
      hedge(B.x - B.hd + 1, B.y - B.hd + 1, B.w * c + B.hd - 1, B.h * c + B.hd - 1); var q = rng(s.w * 31 + s.h);
      for (y = 0; y < s.h; y++) for (x = 0; x < s.w; x++) { rr(B.x + x * c + .5, B.y + y * c + .5, c - 1, c - 1, 2); fill((x + y) & 1 ? LAWN : LAWN2); for (k = 0; k < 2; k++) tuft(B.x + x * c + 3 + q() * (c - 7), B.y + y * c + 6 + q() * (c - 8), c / 26, (x + y) & 1 ? "#4bbd7c" : "#177a42"); }
    }), 0, 0);
    // 数字
    var z = Math.min(16, c * .62);
    function num(n, need, px, py) { var hid = need === 7, ok = !hid && n === need, ov = !hid && n > need; if (ov) { circ(px, py, z * .66); fill(RED); } txt(hid ? "?" : String(need), px, py + .5, z, hid ? "#d9c4ff" : ov ? "#fff" : ok ? (need ? "#f2c75c" : "rgba(200,240,215,.45)") : CREAM); if (ok && need) { var qx = px + z * .46, qy = py + z * .34, q = z * .22; circ(qx, qy, q * 1.5); fill(LDK); poly([qx - q, qy, qx - q * .2, qy + q * .8, qx + q, qy - q * .8]); g.lineCap = "round"; line("#8ff0b4", 1.4); g.lineCap = "butt"; } }
    for (y = 0; y < s.h; y++) num(r.row[y], s.rows[y], B.x - B.hd * .5, B.y + (y + .5) * c); for (x = 0; x < s.w; x++) num(r.col[x], s.cols[x], B.x + (x + .5) * c, B.y - B.hd * .5);
    if (!done && drag && drag.last >= 0) { g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(B.x, B.y + (drag.last / s.w | 0) * c, s.w * c, c); g.fillRect(B.x + drag.last % s.w * c, B.y, c, s.h * c); }
    // マス
    for (k = 0; k < s.w * s.h; k++) {
      var v = !done && k in want ? want[k] : s.b[k], cx = B.x + (k % s.w + .5) * c, cy = B.y + ((k / s.w | 0) + .5) * c, pa = pops[k] ? Math.max(0, 1 - (t - pops[k]) / .22) : 0, sc = 1 + pa * .16;
      if (!done && hold && hold[k] !== v && v < 2 + 6 && (v === 1 || v === 7)) { rr(cx - c / 2 + 1, cy - c / 2 + 1, c - 2, c - 2, 3); fill("rgba(240,176,60,.42)"); }
      if (v >= 2 && v <= 6) { (function (v, p) { put(spr("gv" + v + c + p, c * 1.2, c * 1.2, function () { g.translate(c * .6, c * .6); graveArt(c * .98, v - 2, p); }), cx - c * .6, cy - c * .6); })(v, done === 1); }
      else if (v === 7) (function (q) { g.save(); g.translate(cx, cy); g.scale(sc, sc); put(spr("so" + q + "_" + c, c * 1.1, c * 1.1, function () { g.translate(c * .55, c * .55); soilArt(c * .98, q); }), -c * .55, -c * .55); g.restore(); })(k % 5);
      else if (v === 1) { var m = done === 1 ? 2 : r.touch[k] || r.lone[k] ? 1 : 0; g.save(); g.translate(cx, cy + Math.sin(t * 2.6 + k * 1.7) * c * .04 - (done === 1 ? Math.abs(Math.sin(t * 5 + k)) * c * .16 : 0)); g.scale(sc, sc); ghostArt(c * .98, m, t + k); g.restore(); }
      if (bad[k] && t - badT < 4) { rr(cx - c / 2 + 1, cy - c / 2 + 1, c - 2, c - 2, 3); line(RED, 2.2); poly([cx - c * .28, cy - c * .28, cx + c * .28, cy + c * .28]); line(RED, 2); poly([cx + c * .28, cy - c * .28, cx - c * .28, cy + c * .28]); line(RED, 2); }
    }
    if (!done) for (k in r.touch) { var kx = k % s.w, ky = k / s.w | 0;[[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(function (d) { var x2 = kx + d[0], y2 = ky + d[1]; if (x2 < 0 || x2 >= s.w || y2 >= s.h || !r.touch[y2 * s.w + x2]) return; var mx = B.x + (kx + x2 + 1) / 2 * c, my = B.y + (ky + y2 + 1) / 2 * c; circ(mx, my, c * .15); fill(RED); line("#fff", 1); txt("!", mx, my + .4, c * .24, "#fff"); }); }
    if (!done) { var ux = B.x + V("cx") * c, uy = B.y + V("cy") * c, e = 1 + Math.sin(t * 4) * .5, L = c * .28; g.lineCap = "round"; [[0, 0, 1, 1], [c, 0, -1, 1], [0, c, 1, -1], [c, c, -1, -1]].forEach(function (q) { poly([ux + q[0] - q[2] * e * .5 + q[2] * L, uy + q[1] - q[3] * e * .5, ux + q[0] - q[2] * e * .5, uy + q[1] - q[3] * e * .5, ux + q[0] - q[2] * e * .5, uy + q[1] - q[3] * e * .5 + q[3] * L]); line(INK, 2.8); line("#ffe08a", 1.5); }); g.lineCap = "butt"; }
  }
  function bubble(t) { var a = t - noteT; if (a > 2.6 || a < 0) return; g.globalAlpha = Math.min(1, (2.6 - a) * 3); g.font = "bold 10px sans-serif"; var w = Math.min(200, g.measureText(DS.tr(note)).width + 26); rr(212 - w / 2, 218, w, 17, 8); fill("rgba(14,42,30,.92)"); txt(note, 212, 227, 10, noteC, "center", w - 12); g.globalAlpha = 1; }
  function credit(c) { txt("原作：Anthony Bongers　下画面：フタガメン", 314, 235, 6.6, c || "rgba(22,56,42,.75)", "right", 170); }

  function sceneGame(t) { var s = cur(); if (!s) return; if (tool === 1 && s.type === 2) tool = 0; var r = look(s); meadow(); board(s, r, t, 0); side(s, r, t); if (B.y + B.h * B.c < 224) credit(); else txt("原作：Anthony Bongers　下画面：フタガメン", 6, 235, 5.6, "rgba(22,56,42,.75)", "left", 98); bubble(t); }
  function sceneOver(t) {
    meadow(); var s = snap, win = V("ok") === 1; if (s && win) s = Object.assign({}, s, { b: s.b.map(function (v, k) { return s.a[k] === 1 ? 1 : v === 1 ? 0 : v; }) }); if (s) board(s, look(s), t, win ? 1 : 2);
    sign(6, 14, 96, 74); if (win) { txt("とけた！", 54, 32, 18, "#ffe08a", "center", 88); var d = V("time", [0, 0, 0, 0]); if (s && s.type === 4) txt("時間内！", 54, 62, 15, CREAM, "center", 88); else txt("かかった時間", 54, 53, 9, CREAM, "center", 88), txt("" + d[2] + d[3] + ":" + d[0] + d[1], 54, 70, 16, CREAM); }
    else { txt("時間ぎれ", 54, 32, 16, "#ffb3a3", "center", 88); para("だいじょうぶ．もう一度 できる", 14, 53, 82, 9, CREAM, 12); }
    g.save(); g.translate(54, 134 + Math.sin(t * 3) * 3); ghostArt(56, win ? 2 : 1, t); g.restore();
    if (win) for (var i = 0; i < 14; i++) { var a = (t - winT) * .5 + i * .37, y = (a % 1) * 260 - 10, x = 104 + (i * 53) % 212 + Math.sin(t * 2 + i) * 6; for (var j = 0; j < 5; j++) { circ(x + Math.cos(j * 1.257 + t) * 2, y + Math.sin(j * 1.257 + t) * 2, 1.5); fill(["#f7a7b8", "#ffd96b", "#cbb8ff"][i % 3]); } circ(x, y, 1.1); fill("#fff"); }
    if (V("wait") >= 60) btn("next", 10, 182, 88, 26, "つぎへ", { on: 1, z: 14 }); hot("next", 0, 0, 320, 240); credit();
  }
  function sceneMap(t) {
    meadow(); var p = V("world") * 28 + V("level"), f = front(), i; if (seenW !== V("world") + 1) { seenW = V("world") + 1; viewW = f / 28 | 0; } var w = viewW;
    put(spr("mapbg", 320, 240, function () { hedge(12, 46, 296, 164); var q = rng(8); g.fillStyle = LAWN; rr(12, 46, 296, 164, 3); g.fill(); for (var i = 0; i < 90; i++) tuft(16 + q() * 288, 52 + q() * 154, 1, i % 2 ? "#177a42" : "#4bbd7c"); for (i = 0; i < 4; i++) { rr(20, 74 + i * 40, 280, 6, 3); fill("rgba(180,125,75,.55)"); } }), 0, 0);
    sign(60, 5, 200, 30); txt("世界 " + (w + 1), 160, 16, 14, CREAM, "center", 120); var done = Math.max(0, Math.min(28, all ? 28 : f - w * 28)); rr(110, 25.5, 100, 5, 2.5); fill("rgba(40,18,6,.6)"); if (done) { rr(110, 25.5, 100 * done / 28, 5, 2.5); fill(GOLD); } txt(done + "/28", 236, 28, 8.5, CREAM);
    if (w > 0) btn("w-", 20, 8, 34, 22, "◀", { z: 13 }); if (w < 24 && (w + 1) * 28 <= f) btn("w+", 266, 8, 34, 22, "▶", { z: 13 });
    for (i = 0; i < 28; i++) {
      var id = w * 28 + i, x = 36 + (i % 7) * 41.3, y = 62 + (i / 7 | 0) * 40, open = id <= f, solved = all ? true : id < f, here = id === f && !all;
      if (here) { g.globalAlpha = .5 + .2 * Math.sin(t * 3); circ(x, y + 1, 19); fill("#ffe9a0"); g.globalAlpha = 1; }
      g.globalAlpha = open ? 1 : .38; (function (sv) { put(spr("mg" + sv, 32, 34, function () { g.translate(16, 17); graveArt(27, 0, sv); }), x - 16, y - 17); })(solved); g.globalAlpha = 1;
      if (i >= 21) { circ(x + 11, y - 11, 6.4); fill("#fff"); line(INK, 1); g.save(); g.translate(x + 11, y - 11); if (i < 24) ghostArt(10, 3, 0); else if (i < 27) { shovel(.62); poly([-4, 4, 4, -4]); line(RED, 1.6); } else clockIc(.72); g.restore(); }
      txt(String(i + 1), x, y + 14.5, 9.5, open ? "#fff" : "rgba(255,255,255,.55)", "center", 0, open ? INK : undefined);
      if (here) { g.save(); g.translate(x - 12, y - 9 + Math.sin(t * 3) * 2); ghostArt(17, 2, t); g.restore(); } else if (id === p) { rr(x - 17, y - 18, 34, 36, 5); line("#ffe08a", 2); }
      if (open) hot("lv:" + id, x - 20, y - 19, 40, 39);
    }
    btn("learn", 14, 217, 78, 17, "遊び方", { z: 10 }); txt(DS.ext ? "墓石にさわると はじまる．解いた問題も もう一度遊べる" : "光る墓石にさわると はじまる", 204, 222, 9, INK, "center", 214); credit();
  }
  // 遊び方（原作の14枚の説明を，指での遊び方も加えて，自分の言葉で書いた物）
  var LEARN = [["ようこそ 墓地へ", "お墓のとなりに隠れている幽霊を，数字を手がかりに ぜんぶ見つける遊び"], ["お墓1つに 幽霊1体", "どのお墓にも，上下左右のどこかに 自分の幽霊が 1体だけいる"], ["まわりの数字", "その行，その列にいる 幽霊の数．0 なら だれもいない"], ["お墓のとなりだけ", "幽霊は お墓の上下左右にしか出ない．ぽつんと離れた所にはいない"], ["幽霊は くっつかない", "幽霊どうしは，ななめでも となり合わない．くっつくと 赤い ! が出る"], ["さわって 印をつける", "マスにさわるたびに 空き，掘った土，幽霊 と替わる"], ["掘った土は 覚え書き", "「ここにはいない」の印．付けなくても解ける．なぞると まとめて掘れる"], ["お墓の矢印", "お墓にさわると矢印が回る．どの幽霊の お墓なのかを 覚えておける"], ["地図へもどるとき", "「地図へ」を2回さわる．上の画面なら SELECT"], ["いちばん下の列は 特別", "各世界の22問めからは，変わった決まりの問題がならぶ"], ["てれ屋の幽霊", "数字のいくつかが ? になる．ほかの数字から 考えよう"], ["シャベル禁止", "掘った印が付けられない．頭の中で 考える上級者向け"], ["時間と競争", "時間が 0 になる前に 解ききろう"], ["さあ はじめよう", "世界は25，問題は ぜんぶで700"]];
  var DEMO = [["0200", "2100"], ["0200", "0120", "2001"], 0];
  function mini(st, x, y, t) {      // 説明の絵（このために作った 4x4 の問題）
    var b = [0, 2, 1, 0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0, 0, 2], rows = [1, 1, 1, 0], cols = [1, 0, 1, 1], k, ty = 1, ph = Math.floor(t / 1.1) % 3;
    if (st === 0 || st === 1) b = ph || st ? b : b.map(function (v) { return v === 1 ? 0 : v; }); if (st === 3) { b[4] = 0; b[5] = 0; b[13] = 1; } if (st === 4) { b[4] = 0; b[7] = 1; } if (st === 5) { b[2] = [0, 7, 1][ph]; } if (st === 6 || st === 5) [12, 13, 14, 5, 6].forEach(function (k) { b[k] = 7; }); if (st === 7) { b[1] = 4; b[8] = 3; b[15] = 3; }
    if (st === 10) { rows[1] = 7; cols[2] = 7; ty = 3; } if (st === 11) b = b.map(function (v) { return v; });
    var s = { w: 4, h: 4, b: b, rows: rows, cols: cols, type: ty }, r = look(s), o = [want, hold, bad, pops, drag]; want = {}; hold = null; bad = {}; pops = {}; drag = null; g.save(); g.translate(x, y); g.scale(.72, .72);
    var kx = V("cx"); DS.V.cx = 2; DS.V.cy = 0; if (st !== 5) DS.V.cx = -99; board(s, r, t, 0); DS.V.cx = kx; if (st === 5) { g.beginPath(); circ(B.x + 2.75 * B.c, B.y + .9 * B.c, 6 + (t % 1.1) * 4); line("rgba(255,255,255," + (1 - (t % 1.1) / 1.1) + ")", 2.5); } g.restore(); want = o[0]; hold = o[1]; bad = o[2]; pops = o[3]; drag = o[4];
  }
  function sceneLearn(t) {
    meadow(); var i = Math.min(13, V("step")), L = LEARN[i], j; if (i === 9 || i > 10) { g.save(); g.translate(72, 100 + Math.sin(t * 2) * 3); if (i === 9 || i === 13) ghostArt(100, 2, t); else if (i === 11) { shovel(6); poly([-40, 40, 40, -40]); line(RED, 8); } else clockIc(6.5); g.restore(); } else mini(i, -76, 14, t);
    rr(150, 24, 160, 150, 8); fill("rgba(255,255,255,.82)"); line(INK, 1.4); rr(150, 24, 160, 28, 8); fill(LDK); txt(L[0], 230, 38.5, 13, CREAM, "center", 150); para(L[1], 160, 71, 142, 13, INK, 19);
    for (j = 0; j < 14; j++) { circ(161 + j * 10.6, 163, j === i ? 3.6 : 2.2); fill(j === i ? RED : j < i ? LAWN : "#b9d8c6"); }
    btn("next", 176, 186, 108, 26, i === 13 ? "はじめる" : "つぎへ", { on: 1, z: 14 }); hot("next", 0, 0, 320, 240); credit();
  }
  function sceneTitle(t) {
    put(spr("title", 320, 240, function () { var a = g.createLinearGradient(0, 0, 0, 240), q = rng(5), i; a.addColorStop(0, "#12304a"); a.addColorStop(.6, "#2d6f73"); a.addColorStop(1, "#6fc79c"); g.fillStyle = a; g.fillRect(0, 0, 320, 240); for (i = 0; i < 60; i++) { circ(q() * 320, q() * 120, .4 + q() * .8); fill("rgba(255,250,220," + (.3 + q() * .6) + ")"); }
      circ(246, 52, 30); fill("rgba(255,244,200,.14)"); circ(246, 52, 23); fill("#fff1c4"); circ(239, 46, 4); fill("rgba(225,195,130,.5)"); circ(254, 60, 5.6); fill("rgba(225,195,130,.45)");
      g.beginPath(); g.moveTo(0, 150); g.quadraticCurveTo(80, 118, 170, 148); g.quadraticCurveTo(250, 170, 320, 138); g.lineTo(320, 240); g.lineTo(0, 240); fill(LDK); g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(120, 150, 320, 182); g.lineTo(320, 240); g.lineTo(0, 240); fill(LAWN); for (i = 0; i < 80; i++) tuft(q() * 320, 178 + q() * 60, 1.4, i % 2 ? "#177a42" : "#54c986");
      [[40, 150, 34], [286, 156, 40], [98, 146, 24], [226, 148, 26]].forEach(function (p) { g.save(); g.translate(p[0], p[1]); graveArt(p[2], 0, 0); g.restore(); }); g.save(); g.translate(128, 176); graveArt(84, 0, 1); g.restore(); }), 0, 0);
    g.save(); g.translate(194, 160 + Math.sin(t * 1.8) * 5); ghostArt(82, 2, t); g.restore();
    txt("GHOSTS AND GRAVES", 108, 38, 17, CREAM, "center", 186, "#12304a"); txt("墓守の芝生", 108, 62, 13, "#ffe08a", "center", 200, "#12304a"); var e = .65 + .35 * Math.sin(t * 2.4); g.globalAlpha = e; txt(V("scr") === 7 || !V("scr") ? "墓地の門が開くのを待っています" : "さわって はじめる", 160, 220, 13, "#fff", "center", 260, INK); g.globalAlpha = 1; hot("start", 0, 0, 320, 240); credit("rgba(255,255,255,.9)");
  }
  function sceneEnd(t) { sceneTitle(t); rr(40, 84, 240, 56, 10); fill("rgba(255,255,255,.9)"); line(INK, 1.4); txt("700問 ぜんぶ解いた！", 160, 104, 17, INK, "center", 220); txt("墓地に 静かな朝が来た．おつかれさま", 160, 125, 10.5, INK, "center", 220); hits = []; hot("next", 0, 0, 320, 240); }

  function draw(g_, v, tick) {
    g = g_; hits = []; T = now(); var s = V("scr"); g.fillStyle = MINT; g.fillRect(0, 0, 320, 240);
    if (s === 3) sceneGame(T); else if (s === 2) sceneOver(T); else if (s === 5) sceneMap(T); else if (s === 6) sceneLearn(T); else if (s === 1) sceneEnd(T); else sceneTitle(T);
  }
  function update(v, first) {
    var s = V("scr"); if (first) { rep = DS.load("gg.rep", 0); all = DS.load("gg.all", 0); want = {}; order = []; busy = null; }
    if (s !== lastScr) { if (s === 3) { hold = null; bad = {}; pops = {}; drag = null; badT = -9; } if (s === 2) { winT = now(); if (V("ok")) DS.buzz(80); } back = s === 5; if (back) seenW = -1; lastScr = s; }
    if (s === 3 && V("prev") === 3) { var c = cur(); if (c && c.b.some(function (x) { return x; })) { if (prevB && prevB.length === c.b.length) for (var k = 0; k < c.b.length; k++) if (c.b[k] !== prevB[k] && !pops[k]) pops[k] = now(); prevB = c.b; snap = c; } }
    if (V("magic") === 92) {      // 解いた問題へもどって遊んだあとは，いちばん先まで進んだ記録へ もどす
      if (V("all") === 1 && !all) { all = 1; DS.save("gg.all", 1); }
      if (back && s === 5 && V("prev") === 5) back = false, rep && (function () { var p = V("world") * 28 + V("level"), f = rep - 1; rep = 0; DS.save("gg.rep", 0); if (p < f) DS.writes([[0x6000, f / 28 | 0], [0x6001, f % 28], [0x7A, 1]]); seenW = -1; })();
    }
    pump();
  }
  function pos(e) { var c = document.getElementById("c"), r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 320, (e.clientY - r.top) / r.height * 240]; }
  function init() {
    tool = DS.load("gg.tool", 0); if (!window.addEventListener || !window.PointerEvent) return; real = true;
    addEventListener("pointerdown", function (e) { var p = pos(e); down(e.pointerId, p[0], p[1]); e.preventDefault(); }, { passive: false });
    addEventListener("pointermove", function (e) { var p = pos(e); move(e.pointerId, p[0], p[1]); }, { passive: false });
    ["pointerup", "pointercancel"].forEach(function (k) { addEventListener(k, function (e) { up(e.pointerId); }); });
    if (DS.q.get("script") || DS.q.get("mock") || DS.q.get("data")) return; (function loop() { DS.redraw(); setTimeout(loop, 40); })();
  }
  function tap(id, x, y) { if (real && !DS.q.get("script") && !DS.q.get("data")) return; down("t", x, y); up("t"); }
  DS.st = function () { return { B: B, order: order, rep: rep, all: all, hold: !!hold, tool: tool, note: note }; };
  DS.start({ w: 320, h: 240, init: init, update: update, draw: draw, tap: tap });
})();
