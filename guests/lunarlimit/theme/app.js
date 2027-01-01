/* 月の見張りレーダー … Lunar Limit（作：Pubby，曲と効果音：MovieMovies1）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 上の画面の4倍の広さ（たて・よこ2倍ずつ）を見張り，画面の外から来る敵を先に見せる．弾は1コマに約 1.5 ドットまっすぐ，敵は1コマに 1 ドット進むので，
 * 八つの向きへ動いた場合を 0.8 秒先まで計算して，「よける向き」を出す． */
(function () {
  "use strict";
  var K = KT, V = K.V, INK = "#252a55", BLUE = "#3f62d8", RED = "#e0392f", GREEN = "#1fa35c", GOLD = "#ffb52e", TAU = 6.28319, RX = 4, RY = 27, RW = 208, RH = 193, Z = RW / 512, HOR = 48;
  var ITEM = { 12: ["1UP", "のこりが ふえる"], 13: ["シールド", "体当たりで たおせる"], 14: ["ボム", "敵も弾も 全部けす"], 15: ["連射", "弾が 2倍の速さで 出る"] };
  var DIR = [[0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]], s = null, way = null, tick = 0, pm = -1, res = null, hits = [], best = DS.load("ll.best", []), wv = 0, pw = 0, base = 0, last = 0;
  function menu() { return Math.min(2, V("menu")); }      // 0 遊び，1 題名，2〜 ゲームオーバー（終わると，数がふえていく）
  function score() { var a = V("score", 0) || [0, 0, 0, 0]; return (a[0] + a[1] * 10 + a[2] * 100 + a[3] * 1000) * 10; }
  function read() {
    var i, b = [], e = [], x = V("bx", 0), y = V("by", 0), d = V("bd", 0), ex = V("ex", 0), ey = V("ey", 0), ed = V("ed", 0), ea = V("ea", 0); if (!x || !ex) return null;
    for (i = 0; i < V("bn") && i < 48; i++) { var a = d[i] / 256 * TAU; b.push({ x: x[i], y: y[i], vx: Math.round(Math.cos(a) * 3) / 2, vy: Math.round(Math.sin(a) * 3) / 2 }); }
    for (i = 0; i < V("en") && i < 24; i++) { a = ed[i] / 256 * TAU; e.push({ x: ex[i] + (ex[i + 24] - 128) * 256 + 4, y: ey[i] + (ey[i + 24] - 128) * 256 + 4, vx: Math.cos(a), vy: Math.sin(a), a: a, back: ea[i] > 127 }); }
    return { x: V("px") + 4, y: V("py") + 4, a: V("pd") / 256 * TAU, b: b, e: e };
  }
  // 八つの向き＋止まる．それぞれ，何コマめに当たるか（HOR＝当たらない）
  function think() {
    return DIR.map(function (d) {
      var x = s.x, y = s.y, t, i, o; for (t = 2; t <= HOR; t += 2) {
        if (t <= 24) { x = Math.max(12, Math.min(244, x + d[0] * 4)); y = Math.max(36, Math.min(220, y + d[1] * 4)); }
        for (i = 0; i < s.b.length; i++) { o = s.b[i]; if (Math.abs(o.x + o.vx * t - x) < 7.5 && Math.abs(o.y + o.vy * t - y) < 7.5) return t; }
        for (i = 0; i < s.e.length; i++) { o = s.e[i]; if (Math.abs(o.x + o.vx * t - x) < 9 && Math.abs(o.y + o.vy * t - y) < 9) return t; }
      } return HOR;
    });
  }
  function update(_, first) {
    var m = menu(), n = V("wave"); if (first) { pm = -1; res = null; }
    s = read(); if (!s) return; if (m === 0 && pm > 0) { res = null; base = 0; pw = 0; } if (m === 0) { if (pw > 40 && n <= 34 && n < pw) base += 32; pw = n; wv = n + base; }
    if (m === 2 && pm === 0) { res = { score: score(), wave: wv, rank: -1 }; if (res.score) { var l = best.concat([[res.score, wv]]).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 5); for (var i = 0; i < l.length; i++) if (l[i][0] === res.score && l[i][1] === wv && res.rank < 0) res.rank = i; best = l; DS.save("ll.best", best); } }
    pm = m; way = m === 0 && !V("inv") && !V("shield") && !V("bomb") ? think() : null;
  }

  // ---- 絵 ----
  function back() { K.put(K.spr("bg", 320, 240, function (g) { var i, q = g.createLinearGradient(0, 0, 320, 240); q.addColorStop(0, "#dfe8ff"); q.addColorStop(1, "#f7ecff"); g.fillStyle = q; g.fillRect(0, 0, 320, 240); var r = K.rng(9); for (i = 0; i < 40; i++) { star(r() * 320, 26 + r() * 210, 1.5 + r() * 2.5, "rgba(120,130,220,.25)"); } K.rect(0, 0, 320, 23, "#3a3f8f"); K.rect(0, 23, 320, 1.5, "#23275f"); }), 0, 0); }
  function star(x, y, r, c) { K.poly([x, y - r, x + r * .28, y - r * .28, x + r, y, x + r * .28, y + r * .28, x, y + r, x - r * .28, y + r * .28, x - r, y, x - r * .28, y - r * .28]); K.fill(c); }
  function moon(x, y, r, a) { var g = K.g(); K.circ(x, y, r); K.fill("#ffe58a"); K.line("#b07a12", Math.max(1, r * .16)); g.fillStyle = "rgba(200,140,30,.45)"; K.circ(x - r * .3, y - r * .25, r * .22); g.fill(); K.circ(x + r * .28, y + r * .3, r * .28); g.fill(); if (a !== undefined) { K.circ(x + Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55, r * .42); K.fill("#fff"); K.line("#b07a12", 1); } }
  function ship(x, y, r, a, c) { var g = K.g(); g.save(); g.translate(x, y); g.rotate(a); K.poly([r * 1.15, 0, -r * .8, -r * .85, -r * .35, 0, -r * .8, r * .85]); K.fill(c); K.line("#fff", 1); g.restore(); }
  function icon(k, x, y, r) {
    if (k === 12) return moon(x, y, r * .85); K.circ(x, y, r); K.fill({ 13: "#35b6e8", 14: "#e8553f", 15: "#f2a11c" }[k] || "#c9cfe6"); K.line("#fff", 1.6);
    if (k === 13) { K.poly([x - r * .5, y - r * .5, x, y - r * .68, x + r * .5, y - r * .5, x + r * .4, y + r * .25, x, y + r * .65, x - r * .4, y + r * .25]); K.fill("#fff"); } else if (k === 14) star(x, y, r * .85, "#fff"); else if (k === 15) { for (var i = -1; i < 2; i++) { K.poly([x - r * .55, y + i * r * .42 - r * .1, x + r * .55, y + i * r * .42 - r * .1, x + r * .55, y + i * r * .42 + r * .1, x - r * .55, y + i * r * .42 + r * .1]); K.fill("#fff"); } }
  }
  function X(x) { return RX + RW / 2 + (x - 128) * Z; } function Y(y) { return RY + RH / 2 + (y - 126) * Z; }
  function radar() {
    var g = K.g(), i, o, x, y, out = 0; K.card(RX - 2, RY - 2, RW + 4, RH + 4, 9, "#cfd8f5", "#3a3f8f"); g.save(); K.rr(RX, RY, RW, RH, 8); g.clip();
    K.rect(RX, RY, RW, RH, "#d5defa"); K.rect(X(0), Y(8), 256 * Z, 232 * Z, "#f7f9ff"); g.strokeStyle = "rgba(63,98,216,.2)"; g.lineWidth = 1; for (i = 1; i < 6; i++) { K.circ(X(s.x), Y(s.y), i * 26); g.stroke(); }
    g.strokeStyle = "#6f7fc8"; g.lineWidth = 1.6; g.strokeRect(X(0), Y(8), 256 * Z, 232 * Z);
    s.e.forEach(function (e) { if (e.back) return; g.beginPath(); g.moveTo(X(e.x), Y(e.y)); g.lineTo(X(e.x + e.vx * 60), Y(e.y + e.vy * 60)); K.line("rgba(224,57,47,.35)", 1.4); });
    if (menu() === 0) { g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.lineTo(X(s.x + Math.cos(s.a) * 240), Y(s.y + Math.sin(s.a) * 240)); K.line("rgba(63,98,216,.5)", 1.6); }
    if (V("it")) { x = X(V("ix") + 4); y = Y(V("iy") + 4); K.circ(x, y, 10 + Math.sin(tick / 3) * 1.6); K.line(GOLD, 2); icon(V("it"), x, y, 6.5); }
    s.b.forEach(function (b) { var bad = way && near(b); K.circ(X(b.x), Y(b.y), bad ? 3 : 2.2); K.fill(bad ? "#ff2f7a" : "#b04fd0"); });
    s.e.forEach(function (e) { var x = X(e.x), y = Y(e.y), q = e.x < 0 || e.y < 8 || e.x > 256 || e.y > 240; if (q && !e.back) out++; x = Math.max(RX + 6, Math.min(RX + RW - 6, x)); y = Math.max(RY + 6, Math.min(RY + RH - 6, y)); ship(x, y, 5.4, e.a, e.back ? "#8f97b8" : q ? "#f28a1c" : RED); });
    if (menu() === 0) { if (V("shield")) { K.circ(X(s.x), Y(s.y), 10 + Math.sin(tick) * .8); K.line("#35b6e8", 2.4); } moon(X(s.x), Y(s.y), 5.2, s.a); }
    g.restore(); return out;
  }
  function near(b) { for (var t = 2; t <= HOR; t += 2) if (Math.abs(b.x + b.vx * t - s.x) < 7.5 && Math.abs(b.y + b.vy * t - s.y) < 7.5) return true; return false; }
  function compass(x, y) {
    var g = K.g(), i, m = way ? Math.max.apply(0, way) : 0; for (i = 1; i < 9; i++) { var a = Math.atan2(DIR[i][1], DIR[i][0]), v = way ? way[i] : HOR, c = !way ? "#c9d3ee" : v >= HOR ? GREEN : v === m || v > 28 ? GOLD : "#f3a097"; g.save(); g.translate(x + Math.cos(a) * 26, y + Math.sin(a) * 26); g.rotate(a); K.poly([10, 0, -4, -8.5, -1.5, 0, -4, 8.5]); K.fill(c); if (way && v >= HOR) K.line("#0e6b39", 1.2); g.restore(); }
    v = way ? way[0] : HOR; K.circ(x, y, 13); K.fill(!way ? "#c9d3ee" : v >= HOR ? "#d6f5e2" : "#ffd4ce"); K.line(!way ? "#9aa8d0" : v >= HOR ? GREEN : RED, 2); K.txt(!way ? "―" : v >= HOR ? "○" : "×", x, y + .8, 14, !way ? "#7a86b0" : v >= HOR ? GREEN : RED, "center");
  }
  function lives(x) { for (var i = 0; i < Math.min(3, V("life")); i++) moon(x + i * 15, 12, 5.4); if (V("life") > 3) { K.rect(x - 8, 2, 46, 19, "#3a3f8f"); moon(x, 12, 5.4); K.txt("×" + V("life"), x + 9, 12, 13, "#fff"); } }
  function play() {
    lives(12); K.txt("" + score(), 118, 12, 16, "#fff", "center", 74); K.txt("最高 " + Math.max(score(), best[0] ? best[0][0] : 0), 313, 12, 12, "#ffe08a", "right", 78); K.txt("第" + Math.max(1, wv) + "波", 196, 12, 12.5, "#cfd8ff", "center", 58);
    var out = radar(), h = V("have"), it = ITEM[h];
    K.card(218, 27, 98, 90, 8, "#fff", "#aeb9e6"); K.txt("よける向き", 267, 36, 11, INK, "center", 90); compass(267, 81);
    K.btn("use", 218, 122, 98, 44, "", { off: !it, c: "#fff1cc", d: "#b07a12", e: "#b07a12" }); if (it) { icon(h, 236, 140, 11); K.txt(it[0], 251, 136, 13, INK, "left", 62); K.txt("さわって使う", 251, 152, 10.5, "#8a5a00", "left", 58); } else K.txt("道具なし", 267, 144.5, 12.5, "#8c867a", "center", 90);
    [["シールド", V("shield"), 255, "#35b6e8"], ["連射", V("rapid"), 255, "#f2a11c"], ["復活中", V("inv"), 120, GREEN]].forEach(function (e, i) { var y = 174 + i * 17; K.txt(e[0], 219, y + 6, 11, e[1] ? INK : "#9aa3c4", "left", 44); K.rr(267, y, 49, 12, 5); K.fill("#c8d2ef"); if (e[1]) { K.rr(267, y, Math.max(8, 49 * Math.min(1, e[1] / e[2])), 12, 5); K.fill(e[3]); } });
    var stay = way ? way[0] : HOR, m, c = INK; if (V("bomb")) m = "ドカーン！"; else if (V("shield")) { m = "シールド中．体当たりで たおせる"; c = "#0f7fae"; } else if (V("inv")) { m = "復活中は 当たらない．場所を 選ぼう"; c = GREEN; } else if (stay < HOR) { var ok = Math.max.apply(0, way); m = ok >= HOR ? "あぶない！ 緑の向きへ" : h === 14 ? "かこまれた！ ボムを 使おう" : "かこまれた！ 黄色の向きへ"; c = RED; } else if (V("it")) { m = "道具が 出ている：" + ITEM[V("it")][0] + "＝" + ITEM[V("it")][1]; c = "#8a5a00"; } else if (out) { m = "画面の外から " + out + "機 近づいている"; c = "#c25a00"; } else m = "Bは左まわり，Aは右まわりに ねらう";
    K.txt(m, 6, 231.5, 12, c, "left", 208); K.txt("敵 " + s.e.length, 316, 231, 12.5, INK, "right", 90);
  }
  function table(y, hi) { best.forEach(function (b, i) { var on = i === hi; if (on) { K.rr(20, y + i * 18 - 9, 280, 18, 6); K.fill("#ffe9a8"); } K.txt((i + 1) + "位", 34, y + i * 18, 12.5, on ? RED : INK, "left", 40); K.txt("" + b[0], 180, y + i * 18, 14, on ? RED : BLUE, "right", 90); K.txt("第" + b[1] + "波", 286, y + i * 18, 12.5, INK, "right", 80); }); }
  function title() {
    K.txt("月の見張りレーダー", 8, 12, 14, "#fff"); K.txt("最高 " + (best[0] ? best[0][0] : 0), 312, 12, 12.5, "#ffe08a", "right", 110); K.card(12, 32, 296, 74, 9, "#fff", "#aeb9e6"); moon(44, 69, 17, tick / 14); K.txt("十字ボタンで 月を動かす", 80, 49, 13, INK, "left", 220); K.txt("Bで左まわり，Aで右まわりに ねらう", 80, 69, 13, INK, "left", 220); K.txt("弾は かってに 出る", 80, 89, 13, INK, "left", 220);
    [13, 14, 15, 12].forEach(function (k, i) { var x = 12 + i * 75; K.card(x, 114, 71, 48, 8, "#fff", "#aeb9e6"); icon(k, x + 35.5, 129, 10); K.txt(ITEM[k][0], x + 35.5, 151, 12, INK, "center", 64); }); K.txt("SELECT か 下のボタンで 道具を使う", 160, 180, 13, "#8a5a00", "center", 300); K.txt("START で はじめる", 160, 212, 17, BLUE, "center", 300);
  }
  function over() { K.txt("ゲームオーバー", 8, 12, 14, "#fff"); K.card(12, 32, 296, 58, 9, "#fff", res.rank === 0 ? GOLD : "#aeb9e6"); K.txt("" + res.score, 28, 62, 28, BLUE, "left", 150); K.txt("第" + res.wave + "波まで", 294, 50, 13.5, INK, "right", 120); if (res.rank === 0) K.txt("新記録！", 294, 73, 15, RED, "right", 120); else if (res.rank > 0) K.txt("いままでの " + (res.rank + 1) + "位", 294, 73, 13, GREEN, "right", 130); K.card(12, 98, 296, 98, 9, "#f7f9ff", "#aeb9e6"); table(111, res.rank); K.txt("START で もう一度", 160, 218, 16, BLUE, "center", 300); }
  function draw() { tick++; back(); if (!s) return title(); var m = menu(); if (m === 0) return play(); if (m === 2 && res) return over(); title(); }
  function tap(id) { if (id === "use" && menu() === 0 && V("have")) { K.pressed(id); DS.press("select", 4); DS.buzz(20); } }
  DS.st = function () { return { way: way, best: best, res: res, wv: wv, e: s && s.e.map(function (e) { return [e.x, e.y]; }) }; };
  DS.start({ update: update, draw: draw, tap: tap });
})();
