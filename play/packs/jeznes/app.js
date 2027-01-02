/* 陣取り作戦盤 … JezNES（作：Taylor Woll，MIT License）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 球は決まりどおりに跳ね返るので，盤（$0300〜）と球（$0049〜）から，この先の通り道と「いま線を引いたらどうなるか」を1コマずつ計算する（計算は sim.js）．
 * 盤をさわると，十字ボタンを代わりに押して，そこまで動く． */
(function () {
  "use strict";
  var K = KT, V = K.V, INK = "#22304e", BLUE = "#2f6fd0", GREEN = "#1f9a55", RED = "#db3b2e", GOLD = "#ffb52e", X0 = 4, Y0 = 27, C = 8;
  var PAINT = [["#ffc46b", "#ffb347"], ["#8fd9a8", "#74cb91"], ["#9cc9f7", "#7fb7ef"], ["#f7a8c4", "#f191b3"], ["#cdb5f2", "#bb9deb"], ["#f3dc72", "#e9cc4f"]];
  var s = null, res = null, base = null, plan = [], pk = "", roll = null, go = null, tick = 0, abs = 0, lastT = -1, path = [];
  var best = DS.load("jz.best", { lv: 0, score: 0 }), clear = null, over = null, pst = -1, seen = 0;
  function pct(n) { return Math.floor(n * 100 / 560); }
  function word(a, i) { return a[i] | a[i + 1] << 8; }
  function read() {
    var f = V("field", 0), b = V("ball", 0), l = V("line", 0), i, q = { f: null, b: [], l: [], t: V("t") }; if (!f || !b || !l || f.length !== 704) return null; q.f = new Uint8Array(704); for (i = 0; i < 704; i++) q.f[i] = f[i] & ~16;
    for (i = 0; i < V("balls") && i < 20; i++) q.b.push([b[2 + i * 5], b[3 + i * 5], b[4 + i * 5]]);
    for (i = 0; i < 2; i++) { var o = i * 8, k = l[o + 7]; q.l.push({ o: word(l, o), n: JZ.at(l[o + 2], l[o + 3]), p: JZ.at(l[o + 4], l[o + 5]), c: l[o + 6], v: k & 1, on: !!(k & 2), pd: !!(k & 4), nd: !!(k & 8), first: !!(k & 16) }); }
    return q;
  }
  function ship(n) { var v = V("f" + n) & 1, x = V("x" + n), y = V("y" + n); return { x: x, y: y, v: v, o: v ? JZ.at(x + 4, y) : JZ.at(x, y + 4) }; }

  // ---- 値が届くたび ----
  function update(_, first) {
    var st = V("st"), q, a, i, k; if (first) { pst = -1; go = null; plan = []; roll = null; lastT = -1; }
    if (lastT >= 0) abs += V("t") - lastT & 255; lastT = V("t");
    if (st === 1) { over = clear = null; }
    if (st === 2 && pst !== 2) { clear = { lv: V("lv"), pct: V("pct"), lives: V("lives"), score: V("score") }; keep(); }
    if (st === 4 && pst !== 4) { over = { lv: V("lv"), score: V("score") }; keep(); }
    pst = st; if (st !== 1 && st !== 5 && st !== 6 && st !== 7) { s = null; go = null; res = null; return; }
    if (V("lv") > best.lv) { best.lv = V("lv"); DS.save("jz.best", best); }
    q = read(); if (!q) return; s = q; if (st === 7) return; a = ship(1);
    if (st === 1) {
      if (s.l[0].on) { var c = JZ.copy(s), r = { n: s.l[0].nd ? 2 : -1, p: s.l[0].pd ? 2 : -1, add: 0, live: 1 }; for (i = 0; i < 620 && c.l[0].on; i++) JZ.step(c); c.seg.forEach(function (e) { r[e[0]] = e[1]; }); r.add = c.add; r.t = i; res = r; plan = []; roll = null; pk = ""; }
      else { res = JZ.test(s, a.o, a.v); soon(a); }
      drive(a);
    }
    var z = JZ.copy(s), n = s.b.length > 9 ? 40 : s.b.length > 5 ? 60 : 84; path = s.b.map(function () { return []; }); for (i = 1; i <= n; i++) { JZ.step(z); if (i % 6 === 0) for (k = 0; k < z.b.length; k++) path[k].push([z.b[k][0] + 4, z.b[k][1] + 4]); }
  }
  function keep() { if (V("score") > best.score) best.score = V("score"); if (V("lv") > best.lv) best.lv = V("lv"); DS.save("jz.best", best); }
  // この先 2 秒の「押しどき」：6 コマおきに，そのとき引いたらどうなるかを計算しておく．動かずにいる間は，前の答えを使い回す
  function soon(a) {
    var k = a.o + "," + a.v + "," + s.f.join("") + s.b.length, p; if (k !== pk) { pk = k; plan = []; roll = null; }
    if (roll && (p = roll.chk.filter(function (c) { return c[0] === abs; })[0]) && p[1] !== s.b.join()) { plan = []; roll = null; }
    if (!roll) roll = { s: JZ.copy(s), at: abs, chk: [] }; plan = plan.filter(function (e) { return e.at >= abs - 5; }); roll.chk = roll.chk.filter(function (c) { return c[0] > abs; });
    for (var n = 0; n < 3 && roll.at < abs + 120; n++) { var r = JZ.test(roll.s, a.o, a.v); plan.push({ at: roll.at, ok: !r ? -1 : (r.n !== 0 ? 1 : 0) + (r.p !== 0 ? 1 : 0), add: r ? r.add : 0 }); for (var i = 0; i < 6; i++) { JZ.step(roll.s); roll.at++; roll.chk.push([roll.at, roll.s.b.join()]); } }
  }

  // ---- さわった所へ動く ----
  function drive(a) {
    if (!go) return; if (K.now() < go.wait) return; if (K.now() - go.t0 > 6) { go = null; return; } var dx = go.x - a.x, dy = go.y - a.y; if (Math.abs(dx) < 2) dx = 0; if (Math.abs(dy) < 2) dy = 0; if (!dx && !dy) { go = null; return; }
    var nx = Math.abs(dx) >> 1, ny = Math.abs(dy) >> 1, n = nx && ny ? Math.min(nx, ny) : nx || ny, b = []; n = Math.min(n, 60); if (dx) b.push(dx < 0 ? "left" : "right"); if (dy) b.push(dy < 0 ? "up" : "down"); DS.press(b.join(" "), n); go.wait = K.now() + (n + 5) / 60;
  }

  // ---- 描く ----
  function back() { K.put(K.spr("bg", 320, 240, function (g) { var i, q = g.createLinearGradient(0, 0, 0, 240); q.addColorStop(0, "#d9ebfb"); q.addColorStop(1, "#f4f9ff"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); g.fillStyle = "rgba(47,111,208,.06)"; for (i = 0; i < 30; i++) { K.circ(i * 73 % 320, i * 47 % 240, 6 + i % 5 * 5); g.fill(); } K.rect(0, 0, 320, 22, BLUE); K.rect(0, 22, 320, 1.5, "#1d4c98"); }), 0, 0); }
  function orb(x, y, r, i) { var g = K.g(); K.circ(x + .6, y + 1.4, r); K.fill("rgba(20,30,60,.28)"); K.circ(x, y, r); K.fill(i % 2 ? "#e8442f" : "#f0592b"); K.line("#8a1d12", 1); K.circ(x - r * .3, y - r * .35, r * .34); g.fillStyle = "rgba(255,255,255,.9)"; g.fill(); }
  function board() {
    var g = K.g(), i, f = s.f, p = PAINT[(V("lv") + 5) % PAINT.length], a = ship(1), n, m; K.card(X0 - 2, Y0 - 2, 228, 164, 5, "#fff", INK);
    var bx = X0 - 16, by = Y0 - 8;      // 盤の (2,1) が左上
    for (i = 0; i < 704; i++) { var x = i & 31, y = i >> 5; if (x < 2 || x > 29 || y < 1 || y > 20) continue; var c = f[i] & 3, px = bx + x * C, py = by + y * C; if (c === 1) { g.fillStyle = (x + y) & 1 ? p[0] : p[1]; g.fillRect(px, py, C, C); } else { g.fillStyle = (x + y) & 1 ? "#f3f7fc" : "#fbfdff"; g.fillRect(px, py, C, C); if (c === 2) { g.fillStyle = f[i] & 64 ? "#8a4fd0" : BLUE; if (f[i] & 128) g.fillRect(px + 1.5, py, 5, C); else g.fillRect(px, py + 1.5, C, 5); } } }
    // 引いたらどうなるか：できる側は緑，当たる側は赤
    if (res && !res.live && V("st") === 1) { var d = a.v ? 32 : 1; [[a.o, -d, res.n], [a.o + d, d, res.p]].forEach(function (e) { if (e[2] < 0) return; g.globalAlpha = .75; g.fillStyle = e[2] ? "#35c274" : "#f2705f"; for (i = e[0]; (f[i] & 3) !== 1; i += e[1]) { n = bx + (i & 31) * C; m = by + (i >> 5) * C; if (a.v) g.fillRect(n + 2.5, m + .8, 3, C - 1.6); else g.fillRect(n + .8, m + 2.5, C - 1.6, 3); } g.globalAlpha = 1; }); }
    s.l.forEach(function (l, k) { if (!l.on) return; [[l.n, l.nd, -1], [l.p, l.pd, 1]].forEach(function (e) { if (e[1]) return; n = bx + (e[0] & 31) * C; m = by + (e[0] >> 5) * C; g.fillStyle = k ? "#b58be8" : "#7fb0f2"; var w = l.c; if (l.v) g.fillRect(n + 1.5, e[2] > 0 ? m : m + 8 - w, 5, w); else g.fillRect(e[2] > 0 ? n : n + 8 - w, m + 1.5, w, 5); }); });
    // 球の通り道と球
    path.forEach(function (q, k) { q.forEach(function (o, j) { g.globalAlpha = .8 - j / q.length * .62; K.circ(bx + o[0], by + o[1] - 8, 1.7 - j / q.length * .6); K.fill("#e8442f"); }); g.globalAlpha = 1; });
    s.b.forEach(function (b, k) { orb(bx + b[0] + 4, by + b[1] - 4, 4.4, k); });
    for (i = V("pl") > 1 ? 2 : 1; i; i--) { a = ship(i); n = bx + a.x + (a.v ? 4 : 0); m = by + a.y - 8 + (a.v ? 0 : 4); g.save(); g.translate(n, m); if (a.v) g.rotate(Math.PI / 2); K.poly([-11, 0, -5, -5.5, -5, -2.2, 5, -2.2, 5, -5.5, 11, 0, 5, 5.5, 5, 2.2, -5, 2.2, -5, 5.5]); K.fill(i > 1 ? "#a56be0" : GOLD); K.line(INK, 1.5); g.restore(); }
    if (go) { n = bx + go.x + (a.v ? 4 : 0); m = by + go.y - 8 + (a.v ? 0 : 4); K.circ(n, m, 7 + Math.sin(tick / 2)); K.line(BLUE, 1.6); }
    DS.hit("board", X0, Y0, 224, 160);
  }
  function mark(x, y, v) { if (v < 0) return K.txt("―", x, y, 13, "#8a97ad", "center"); K.circ(x, y, 7.5); K.fill(v ? GREEN : RED); if (v) { K.poly([x - 3.6, y + .2, x - 1, y + 2.9, x + 3.7, y - 2.8], 1); K.line("#fff", 2.2); } else { K.poly([x - 2.8, y - 2.8, x + 2.8, y + 2.8], 1); K.line("#fff", 2.2); K.poly([x + 2.8, y - 2.8, x - 2.8, y + 2.8], 1); K.line("#fff", 2.2); } }
  function heart(x, y, r) { var g = K.g(); g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 1.9, y - r * .3, x - r * .9, y - r * 1.4, x, y - r * .4); g.bezierCurveTo(x + r * .9, y - r * 1.4, x + r * 1.9, y - r * .3, x, y + r); K.fill("#ff7a7a"); }
  function play() {
    var lv = V("lv"), st = V("st"), now = pct(V("cnt")), g = K.g(), a = ship(1), on = st === 1;
    K.txt("レベル " + lv, 7, 11.5, 14, "#fff", "left", 74); heart(91, 11, 5); K.txt("" + V("lives"), 99, 11.5, 13.5, "#fff", "left", 24); K.txt("球 " + s.b.length, 126, 11.5, 12, "#cfe2ff", "left", 40);
    // 目標までの帯
    K.rr(172, 5, 142, 13, 6); K.fill("#17386f"); var w = function (p) { return 138 * Math.min(1, p / 76); }; var up = res && on && res.add ? pct(V("cnt") + res.add) : now; if (up > now) { K.rr(174, 7, Math.max(6, w(up)), 9, 4); K.fill("#ffe39a"); } if (now) { K.rr(174, 7, Math.max(6, w(now)), 9, 4); K.fill(GOLD); } K.txt(now + "% / 76%", 243, 11.8, 10.5, "#fff", "center", 90, "#17386f");
    board();
    // いま引いた結果
    K.card(234, 26, 82, 88, 7, "#fff", BLUE); K.txt(res && res.live ? "この線は" : "いま引くと", 275, 36, 11.5, INK, "center", 74); var both = res && res.n !== 0 && res.p !== 0;
    if (st === 7) K.para("ひと休み中", 245, 66, 66, 12, "#6a7890", 15, 2); else if (!res) K.para("もう ぬった所．白い所へ", 241, 58, 70, 11.5, "#6a7890", 15, 3);
    else { var v = res.live ? s.l[0].v : a.v; K.txt(v ? "↑" : "←", 249, 55, 13, INK, "center"); mark(263, 55, res.n === 2 ? 1 : res.n); K.txt(v ? "↓" : "→", 303, 55, 13, INK, "center"); mark(289, 55, res.p === 2 ? 1 : res.p); K.txt("+" + Math.max(0, up - now) + "%", 275, 78, 21, both ? GREEN : res.add ? "#c07a00" : RED, "center", 76); K.txt(up >= 76 ? "クリアできる！" : both ? "ミスなし" : res.hit ? "ミス " + res.hit : "ミスする", 275, 101, 12, up >= 76 ? RED : both ? GREEN : RED, "center", 76); }
    K.card(234, 119, 82, 28, 7, "#fff", "#9db4d6"); K.txt("得点", 240, 128, 10.5, "#6a7890", "left", 28); K.txt("" + V("score"), 311, 128, 12, INK, "right", 46); K.txt("最高", 240, 140, 10.5, "#6a7890", "left", 28); K.txt("" + Math.max(best.score, V("score")), 311, 140, 12, BLUE, "right", 46);
    K.btn("b", 234, 152, 82, 24, "向きを変える", { z: 11.5, off: !on }); K.btn("a", 234, 183, 82, 52, "線を引く", { z: 15, off: !on || !res || res.live, c: both ? "#bff0cf" : "#ffd3cb", e: both ? GREEN : RED, d: both ? "#177a42" : "#a82a1e" });
    // 押しどき
    K.txt("押しどき", 6, 200, 11, INK, "left", 50); K.rr(56, 194, 172, 12, 4); K.fill("#dfe6f0"); var ok2 = -1; plan.forEach(function (e) { var t = e.at - abs; if (t < -5 || t > 119) return; g.fillStyle = e.ok === 2 ? "#35c274" : e.ok === 1 ? "#ffd25a" : e.ok === 0 ? "#f08a7c" : "#dfe6f0"; g.fillRect(56 + Math.max(0, t) / 120 * 172, 194, 8.8, 12); if (e.ok === 2 && ok2 < 0) ok2 = Math.max(0, t); });
    K.rr(56, 194, 172, 12, 4); K.line("#7d8fac", 1); K.poly([53, 191, 59, 191, 56, 196]); K.fill(INK); K.txt("いま", 56, 213, 9.5, "#5a6880", "left"); K.txt("1秒後", 142, 213, 9.5, "#5a6880", "center"); K.txt("2秒後", 228, 213, 9.5, "#5a6880", "right");
    var m = st === 7 ? ["ひと休み中．START で もどる", INK] : !on ? ["ぬっている…", BLUE] : res && res.live ? both ? ["のびている… うまくいく！", GREEN] : ["のびている… 球が当たりそう", RED] : !res ? ["ここは もう ぬった所", INK] : ok2 === 0 && both ? ["いま！ Aボタンで 線を引こう", GREEN] : ok2 > 0 ? ["あと " + (ok2 / 60).toFixed(1) + "秒 まつと 引ける", "#b06a00"] : both ? ["いま！ Aボタンで 線を引こう", GREEN] : ["ここは あぶない．場所か 向きを 変えよう", RED];
    K.txt(m[0], 6, 228, 12.5, m[1], "left", 222);
  }
  function demo(y) {      // 遊び方の絵
    var g = K.g(); [[10, "線を引く"], [115, "球のいない側を ぬる"], [220, "球が線に 当たるとミス"]].forEach(function (e, i) {
      var x = e[0]; K.card(x, y, 90, 74, 6, "#fff", "#9db4d6"); K.rect(x + 8, y + 7, 74, 44, "#f3f7fc"); if (i === 1) K.rect(x + 45, y + 7, 37, 44, "#ffc46b"); g.strokeStyle = INK; g.lineWidth = 1.4; g.strokeRect(x + 8, y + 7, 74, 44); K.rect(x + 43, i === 2 ? y + 24 : y + 7, 5, i === 2 ? 27 : 44, i === 2 ? "#f2705f" : BLUE); orb(x + (i === 2 ? 45 : 24), y + (i === 2 ? 22 : 30), 5, 0); if (i === 0) { K.poly([x + 45, y + 18, x + 41, y + 25, x + 49, y + 25]); K.fill(GOLD); K.line(INK, 1); K.poly([x + 45, y + 42, x + 41, y + 35, x + 49, y + 35]); K.fill(GOLD); K.line(INK, 1); } K.txt(e[1], x + 45, y + 62, 11, INK, "center", 84);
    });
  }
  function title() { K.txt("陣取り作戦盤", 8, 11.5, 14, "#fff"); K.txt("最高 レベル " + best.lv + "　" + best.score + "点", 312, 11.5, 12, "#dbe9ff", "right", 170); demo(32); K.card(10, 114, 300, 78, 8, "#fff", BLUE); K.para("白い所の 76% を ぬれば つぎのレベルへ．レベルが上がるたびに 球が1つ ふえる．下の画面には 球の通り道と「いま線を引いたら どうなるか」が出る．", 20, 128, 280, 12.5, INK, 17, 4); K.txt("START で はじめる", 160, 215, 17, BLUE, "center", 300); }
  function done() {
    var c = clear, n = c.lv + 1; K.txt("レベル " + c.lv + " クリア！", 8, 11.5, 14, "#fff", "left", 180); K.txt("最高 " + best.score + "点", 312, 11.5, 12, "#dbe9ff", "right", 120); K.card(14, 34, 292, 108, 9, "#fff", GOLD); K.txt("ぬった広さ", 28, 54, 13, INK, "left", 100); K.txt(c.pct + "%", 150, 54, 20, GREEN, "right", 60); K.txt("×10＝" + c.pct * 10 + "点", 166, 54, 13, INK, "left", 130); K.txt("のこり", 28, 84, 13, INK, "left", 100); K.txt("" + c.lives, 150, 84, 20, "#e2574f", "right", 60); K.txt("×20＝" + c.lives * 20 + "点", 166, 84, 13, INK, "left", 130); K.rect(26, 101, 268, 1.2, "#c8d4e6"); K.txt("合計", 28, 121, 13, INK, "left", 80); K.txt(c.score + "点", 292, 121, 21, BLUE, "right", 180);
    K.card(14, 152, 292, 40, 9, "#fff6dc", "#e0b04a"); K.txt("つぎは レベル " + n + "：球 " + (n + 1) + "つ．のこりが 1つ ふえる", 160, 172.5, 13, INK, "center", 276); K.txt("START で すすむ", 160, 224, 15, BLUE, "center", 300); for (var i = 0; i < Math.min(12, n + 1); i++) orb(160 + (i - (Math.min(12, n + 1) - 1) / 2) * 13, 204, 4, i);
  }
  function gone() {
    var c = over; K.txt("ゲームオーバー", 8, 11.5, 14, "#fff", "left", 180); K.card(14, 36, 292, 84, 9, "#fff", RED); K.txt("レベル " + c.lv, 30, 60, 17, INK, "left", 110); K.txt(c.score + "点", 292, 60, 22, BLUE, "right", 160); K.rect(26, 80, 268, 1.2, "#c8d4e6"); K.txt("最高", 30, 101, 13, "#6a7890", "left", 60); K.txt("レベル " + best.lv + "　" + best.score + "点", 292, 101, 14, INK, "right", 200);
    K.card(14, 132, 292, 58, 9, "#fff6dc", "#e0b04a"); K.para("START で 同じレベルから もう一度（得点は 0 から）．やめるときは SELECT で 選んでから START．", 26, 147, 270, 12, INK, 15.5, 3); K.txt("ヒント：球が 遠ざかる時に 引こう", 160, 214, 13.5, GREEN, "center", 300);
  }
  function draw() { tick++; back(); var st = V("st"); if (s) return play(); if (st === 2 && clear) return done(); if (st === 4 && over) return gone(); title(); }
  function tap(id, x, y) {
    if (!id || V("st") !== 1 || !s) return; K.pressed(id); if (id === "a" || id === "b") { DS.press(id, 3); DS.buzz(12); if (id === "b") go = null; return; }
    var a = ship(1), tx = Math.max(2, Math.min(29, Math.floor((x - X0) / C) + 2)), ty = Math.max(1, Math.min(20, Math.floor((y - Y0) / C) + 1)); go = a.v ? { x: tx * 8, y: Math.max(21, ty * 8 + 12) } : { x: Math.max(22, tx * 8 + 4), y: ty * 8 + 8 }; go.x = Math.min(234, go.x); go.y = Math.min(169, go.y); go.wait = 0; go.t0 = K.now(); DS.buzz(8);
  }
  DS.st = function () { return { res: res && { n: res.n, p: res.p, add: res.add, hit: res.hit, t: res.t, live: !!res.live }, plan: plan.map(function (e) { return [e.at - abs, e.ok]; }), go: !!go, best: best, over: over, clear: clear }; };
  DS.start({ update: update, draw: draw, tap: tap });
})();
