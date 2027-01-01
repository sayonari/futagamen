/* 戦術レーダー … Cosmic Shooter（作：SUZUKI PLAN，GPLv3）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 敵・弾・星の札の場所と動きの種類を読み，この先の道と，いまの高さで安全な所を，原作と同じ動きで先に計算して出す． */
(function () {
  "use strict";
  var g, INK = "#1f2350", BG = "#eceffd", NAVY = "#3d3f9e", GOLD = "#ffb11f", RED = "#e0402f", GRN = "#1f9b55", GREY = "#8287ab", PUR = "#a03cc0";
  var X0 = 6, Y0 = 6, S = 0.86, W = 176 * S, H = 206, acc = { s: 0, h: 0, g: 0, d: 0 }, tops = [], best = 0, res = null, noted = true, live = false, pIdx = 0, pBomb = 0, pMed = 0, pop = null, medMax = 0, safe = [];
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function num(k) { var d = V(k, []); return d.length === 3 ? (d[0] | d[1] << 8 | d[2] << 16) * 10 : 0; }
  function scene() { return V("wnd") === 0x54 ? "play" : "title"; }
  function list(k, n) { var e = V(k, []), o = []; if (e.length !== n) return o; for (var i = 0; i < n; i += 4) if (e[i]) o.push({ i: i, f: e[i], x: e[i + 1], y: e[i + 2], v: e[i + 3] }); return o; }

  function update(v, first) {
    var s = scene(), t = K.now(); if (first) { pIdx = V("si"); pBomb = V("bomb"); pMed = V("med"); noted = V("over") > 0; live = false; pop = null; }
    if (s === "title") { live = false; giveHi(); return; } var sc = num("sc");
    if (V("skip") && !V("over") && sc === 0 && V("lv") === 0 && !live) { live = true; acc = { s: 0, h: 0, g: 0, d: 0 }; noted = false; res = null; medMax = 0; pIdx = V("si"); pBomb = 0; pMed = V("med"); pop = null; }
    var d = (V("si") - pIdx) & 15; pIdx = V("si"); if (d && !V("over")) acc.s += d >> 2; var b = V("bomb"); if (b && (!pBomb || b < pBomb) && !V("over")) acc.h++; pBomb = b;
    var m = V("med"); if (m > pMed && !V("over")) { acc.g += m - pMed; pop = { t: t, s: "札を取った！　+" + (100 + 10 * pMed), c: "#c97a00" }; } else if (m < pMed && !V("over")) { acc.d++; pop = { t: t, s: "札を落とした… 星が1つへる", c: RED }; } pMed = m; medMax = Math.max(medMax, m);
    if (V("over") && !noted) { noted = true; live = false; res = { sc: sc, rec: sc > best, h: Math.min(acc.h, acc.s), s: acc.s, m: medMax, lv: V("lv") }; if (sc) { tops.push([sc, V("lv") + 1]); tops.sort(function (a, b) { return b[0] - a[0]; }); tops = tops.slice(0, 5); DS.save("cs2.tops", tops); } if (sc > best) { best = sc; DS.save("cs2.best", best); } }
    if (!V("over")) { noted = noted && !live; safe = scan(); }
  }
  // 電源を切ると消えるハイスコアを，題名の画面のうちに返す
  function giveHi() { if (best <= num("hi") || best < 10) return; var n = best / 10, w = [], x = n; for (var i = 0; i < 6; i++) { w.push([0x19 + i, x % 10]); x = Math.floor(x / 10); } w.push([0x1F, n & 255], [0x20, n >> 8 & 255], [0x21, n >> 16 & 255]); DS.writes(w); }
  function tap(id) { K.press(id); if (id === "go") DS.press("start", 6); DS.buzz(10); }

  // 物の動きを1コマ進める（原作の決まり）．c＝コマの番号
  function stepShot(o, c) { if (o.v < 7 && !(c & 7)) o.v++; o.y += o.v; }
  function stepFoe(o, c, px, py) {
    if (o.f === 1) { o.y += 2; if (o.y < 0x40 && !o.v) return; if (!o.v) o.v = o.x < px ? 1 : 2; else o.x += o.v & 1 ? 1 : -1; }
    else if (o.v) o.x += o.v & 0x80 ? -2 : 1; else { var a = c & 7, l = V("lv"); if (a) { a = l >= 6 ? a + 1 : a - 3 > 0 ? a - 2 : 0; o.y += a; } if (o.y - 25 < py && o.y + 8 >= py) o.v = o.x < px ? 4 : 0xFA; }
    if (o.x < 0 || o.x >= 0xB0 || o.y > 255) o.f = 0;
  }
  // いまの高さで，横のどこにいると，45 コマのうちに何かが来るか（22 か所．true＝あぶない）
  function scan() { var r = [], px = V("px"), py = V("py"), c0 = V("cnt"), i; for (i = 0; i < 22; i++) r.push(0); var e = list("es", 32), f = list("en", 32).filter(function (o) { return o.f < 0x80; }), mark = function (a, b, t) { for (var k = 0; k < 22; k++) { var x = 6 + k * 7.4; if (x > a && x <= b && !r[k]) r[k] = t; } };
    for (var t = 1; t <= 45; t++) { e.forEach(function (o) { if (o.y > 255) return; stepShot(o, c0 + t); if (o.y - 16 < py && o.y + 8 >= py) mark(o.x - 16, o.x + 8, t); }); f.forEach(function (o) { if (!o.f) return; stepFoe(o, c0 + t, px, py); if (o.f && o.y - 20 < py && o.y + 8 >= py) mark(o.x - 16, o.x + 16, t); }); } return r; }

  // ---------- 描く ----------
  function star(x, y, r, c, e) { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, s = i & 1 ? r * .45 : r; p.push(x + Math.cos(a) * s, y + Math.sin(a) * s); } K.poly(p, c, e, 1); }
  function saucer(x, y, c) { K.circ(x, y - 2, 5, "#e6ffea", INK, 1); var g = DS.g; g.beginPath(); g.ellipse(x, y + 1.5, 8.5, 4, 0, 0, 7); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
  function cutter(x, y) { K.line([x - 7, y - 7, x + 7, y + 6], PUR, 4); K.line([x + 7, y - 7, x - 7, y + 6], PUR, 4); K.circ(x, y, 3.4, "#fff", PUR, 1.6); }
  function ship(x, y, c) { K.poly([x, y - 9, x + 8.5, y + 7, x, y + 3.5, x - 8.5, y + 7], c || "#fff", INK, 1.5); }
  function card(x, y) { K.box(x - 6, y - 8, 12, 15, 2.5, "#2f7fe0", "#fff", 1.2); star(x, y - .5, 4.2, GOLD); }
  var PX = function (x) { return X0 + x * S; }, PY = function (y) { return Y0 + y * H / 240; };
  function radar() {
    var g = DS.g, i, px = V("px"), py = V("py"), over = V("over"); K.box(X0 - 2, Y0 - 2, W + 4, H + 4, 7, "#fff", "#b9bfe8", 1.5); g.save(); K.rr(X0, Y0, W, H, 5); g.clip(); g.fillStyle = "#dfe4ff"; g.fillRect(X0, Y0, W, H); for (i = 1; i < 5; i++) K.line([X0, Y0 + i * H / 5, X0 + W, Y0 + i * H / 5], "rgba(255,255,255,.8)", 1);
    var y = PY(py + 8); if (!over) for (i = 0; i < 22; i++) { g.globalAlpha = .85; g.fillStyle = safe[i] ? (safe[i] < 22 ? "#ff7d6b" : "#ffc36b") : "#8fdfab"; g.fillRect(PX(6 + i * 7.4 + 8) - 3.4, y - 9, 6.6, 19); g.globalAlpha = 1; }
    var c0 = V("cnt"); list("en", 32).forEach(function (o) { var x = o.x, y0 = o.y; if (o.f >= 0x80) { g.globalAlpha = .5; K.line([PX(x + 8), PY(y0 + 4), PX(x + 8), Y0 + H], GOLD, 7); g.globalAlpha = 1; card(PX(x + 8), PY(y0)); return; } var q = { f: o.f, x: o.x, y: o.y, v: o.v }, p = [PX(x + 8), PY(y0)]; for (var t = 1; t <= 48 && q.f; t++) { stepFoe(q, c0 + t, px, py); if (!(t % 8) && q.f) p.push(PX(q.x + 8), PY(q.y)); } if (p.length > 2) { g.setLineDash([2, 4]); K.line(p, o.f & 1 ? "rgba(31,155,85,.9)" : "rgba(160,60,192,.9)", 2); g.setLineDash([]); } if (o.f & 1) saucer(PX(x + 8), PY(y0), Math.abs(x - px) < 16 ? "#ff9d4a" : "#59cf74"); else cutter(PX(x + 8), PY(y0)); });
    list("es", 32).forEach(function (o) { var x = PX(o.x + 4), y1 = PY(o.y + 4); g.globalAlpha = .28; K.line([x, y1, x, Math.min(Y0 + H, y1 + 70)], RED, 8); g.globalAlpha = 1; K.poly([x, y1 - 6, x + 3.2, y1, x, y1 + 6, x - 3.2, y1], RED, "#fff", 1); }); list("ms", 16).forEach(function (o) { K.line([PX(o.x + 4), PY(o.y), PX(o.x + 4), PY(o.y + 7)], NAVY, 2.4); });
    if (!over) ship(PX(px + 8), y); else star(PX(px + 8), y, 12, "#ff9d4a", "#fff"); g.restore();
  }
  function side() {
    var X = 168, w = 146, m = V("med"), i, l = V("lv"), c = V("lc") & 15; K.box(X, 4, w, 32, 7, NAVY); K.txt("スコア", X + 8, 13, 10, "#c9ccff"); K.txt(String(num("sc")), X + w - 8, 21, 21, "#fff", "right", 92);
    K.box(X, 40, w, 74, 7, "#fff", "#b9bfe8", 1); for (i = 0; i < 7; i++) star(X + 15 + i * 19.3, 54, 8, i < m ? GOLD : "#e2e5f7", i < m ? "#a86a00" : "#c3c8e8"); K.txt("敵 1機", X + 8, 78, 12, INK); K.txt("+" + (10 + 10 * m), X + w - 8, 78, 17, "#b46f00", "right"); K.txt("星の札", X + 8, 101, 12, INK); K.txt("+" + (100 + 10 * m), X + w - 8, 101, 17, "#b46f00", "right");
    K.box(X, 118, w, 40, 7, "#fff", "#b9bfe8", 1); K.txt("敵の強さ " + (l + 1), X + 8, 130, 12, l >= 3 ? RED : INK); K.txt(l >= 7 ? "最大" : "つぎまで " + (16 - c) + "機", X + w - 8, 130, 10.5, "#5d628c", "right", 66); for (i = 0; i < 8; i++) { K.box(X + 8 + i * 16.4, 142, 14, 9, 2.5, "#e2e5f7"); var f = i < l ? 1 : i === l ? (l >= 7 ? 1 : c / 16) : 0; if (f) K.box(X + 8 + i * 16.4, 142, Math.max(3, 14 * f), 9, 2.5, i < 3 ? "#5fc97e" : i < 6 ? "#f2a33c" : RED); }
    K.box(X, 162, w, 26, 7, "#fff", "#b9bfe8", 1); K.txt("命中 " + Math.min(acc.h, acc.s) + "/" + acc.s, X + 8, 175.5, 11.5, INK, "left", 66); K.txt("札 " + acc.g + "/" + (acc.g + acc.d), X + w - 8, 175.5, 11.5, INK, "right", 60);
    var hi = Math.max(best, num("hi")); K.txt("ハイスコア " + hi, X + w / 2, 201, 12, num("sc") >= hi && num("sc") ? RED : "#5d628c", "center", w);
  }
  function play() {
    if (V("over")) { over(); return; } radar(); side(); var T, c = GREY, t = K.now(), k = Math.round((V("px") - 6) / 7.4), me = safe[Math.max(0, Math.min(21, k))], med = list("en", 32).filter(function (o) { return o.f >= 0x80 && o.y > 0x50; })[0];
    if (V("skip")) { T = "まもなく 敵が来ます"; c = NAVY; } else if (me && me < 30) { T = "そこは あぶない！ 緑の所へ"; c = RED; } else if (pop && t - pop.t < 1 && t >= pop.t) { T = pop.s; c = pop.c; } else if (med) { T = "札が 落ちてくる！ 黄色い線へ"; c = "#c97a00"; } else { T = "緑＝安全　赤＝弾や敵が来る"; c = GRN; } K.box(4, 215, 312, 22, 7, c); K.txt(T, 160, 226.5, 14, "#fff", "center", 300);
  }
  function over() { K.box(0, 0, 320, 34, 0, "#5d628c"); K.txt("やられた…", 160, 18, 17, "#fff", "center"); K.box(20, 42, 280, 152, 12, "#fff", "#b9bfe8", 1.5); var r = res || { sc: num("sc"), h: 0, s: 0, m: 0, lv: V("lv") }; K.txt(r.rec ? "新記録！" : "こんかいの点", 160, 60, 15, r.rec ? RED : "#5d628c", "center"); K.txt(String(r.sc), 160, 92, 32, "#b46f00", "center"); [["命中", r.h + " / " + r.s + "　" + (r.s ? Math.round(r.h / r.s * 100) : 0) + "%"], ["星の最高", r.m + "こ"], ["敵の強さ", String(r.lv + 1)]].forEach(function (q, i) { K.txt(q[0], 60, 126 + i * 24, 13, "#5d628c"); K.txt(q[1], 260, 126 + i * 24, 15, INK, "right"); }); K.btn("go", 60, 204, 200, 32, "もう一度 出撃", GRN, { z: 16 }); }
  function title() {
    K.box(0, 0, 320, 38, 0, NAVY); K.txt("戦術レーダー", 12, 20, 19, "#fff"); ship(292, 20); K.box(8, 46, 178, 142, 8, "#fff", "#b9bfe8", 1);
    [["敵の前は 撃たれる", 0], ["札を取ると 点が上がる", 1], ["落とすと 星が1つへる", 2], ["強さ4から はさみ出現", 3]].forEach(function (q, i) { var y = 65 + i * 34; if (i === 0) saucer(27, y, "#59cf74"); else if (i === 1) card(27, y); else if (i === 2) star(27, y, 8, "#e2e5f7", "#8287ab"); else cutter(27, y); K.para(q[0], 44, y - (K.width(q[0], 12) > 136 ? 7 : 0), 138, 12, INK, 2, 14.5); });
    K.box(194, 46, 118, 142, 8, "#fff", "#b9bfe8", 1); K.txt("上位の記録", 253, 59, 12, "#5d628c", "center"); if (!tops.length) K.txt("まだありません", 253, 120, 12, GREY, "center", 106); tops.forEach(function (q, i) { var Y = 81 + i * 22; K.txt(i + 1 + "", 202, Y, 12, GREY); K.txt(String(q[0]), 276, Y, 14, i ? INK : "#b46f00", "right"); K.txt("強" + q[1], 307, Y, 10.5, RED, "right"); }); K.btn("go", 8, 197, 304, 36, "出撃する", GRN, { z: 17 });
  }
  function draw(gg) { g = gg; g.fillStyle = BG; g.fillRect(0, 0, 320, 240); if (scene() === "title") title(); else play(); }
  DS.st = function () { return { s: scene(), safe: safe, acc: acc, res: res, best: best, tops: tops, live: live }; };
  DS.start({ init: function () { best = DS.load("cs2.best", 0) || 0; tops = DS.load("cs2.tops", []) || []; }, update: update, draw: draw, tap: tap });
})();
