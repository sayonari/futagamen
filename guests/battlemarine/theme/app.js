/* 海の見張り … Battle Marine（作：SUZUKI PLAN，GPLv3）の下画面．絵はすべてここで描いている．GPL-3.0-or-later
 * 敵の場所・速さ・星の数を読み，いま撃つと当たる相手を，原作と同じ動き（弾は1コマに 4 ドット）で先に計算して出す． */
(function () {
  "use strict";
  var g, INK = "#12344d", BG = "#e4f5fb", NAVY = "#0f4f7c", GOLD = "#ffb11f", RED = "#dc3f2e", GRN = "#1f9b55", GREY = "#7893a3";
  var X0 = 8, Y0 = 66, W = 304, H = 118, SX = W / 256, TOP = 0x10, SY = H / (0xE4 - TOP), acc = { s: 0, h: 0 }, run = null, tops = [], lastShot = 0, lastKill = 0, lastMed = 0, pop = null, res = null, noted = false, best = 0, lastPX = 0, prevF = 0, medMax = 0, shotAt = 0;
  function V(k, d) { var v = DS.V[k]; return v === undefined ? (d || 0) : v; }
  function score() { var d = V("sc", []); return d.length === 3 ? (d[0] | d[1] << 8 | d[2] << 16) * 10 : 0; }
  function hi() { var d = V("hi", []); return d.length === 3 ? (d[0] | d[1] << 8 | d[2] << 16) * 10 : 0; }
  function scene() { var p = V("sea"); return p === 0x0B ? "play" : "title"; }
  function foes() { var e = V("e", []), a = V("ei", []), o = []; if (e.length !== 32 || a.length !== 32) return o; for (var i = 0; i < 32; i += 4) if (e[i]) o.push({ i: i, f: e[i], x: e[i + 1], y: e[i + 2], v: a[i], d: a[i + 1], n: a[i + 2], j: a[i + 3] }); return o; }

  function update(v, first) {
    var s = scene(), t = K.now(); if (first) { lastShot = V("shot"); lastKill = V("kill"); lastMed = V("medal"); noted = V("over") > 0 || s === "title"; pop = null; if (!run) run = null; }
    if (s === "title") { res = noted ? res : null; giveHi(); if (V("shot") === 0) lastShot = 0; run = null; return; }
    if (V("ready") > 90 && V("over") === 0 && score() === 0) { acc = { s: 0, h: 0 }; noted = false; res = null; run = 1; medMax = 0; lastShot = 0; lastKill = V("kill"); lastMed = 0; pop = null; }
    var sh = V("shot"), k = (V("kill") - lastKill) & 255, m = V("medal"); if (sh && (!lastShot || V("shy") < shotAt)) acc.s++; if (sh) shotAt = V("shy"); lastShot = sh; if (k && k < 9) { acc.h += k; if (!V("over")) pop = { t: t, s: "+" + (10 + 10 * lastMed) * k, c: GOLD }; } lastKill = V("kill");
    if (m < lastMed && !V("over")) pop = { t: t, s: "はずれ… 星が半分", c: RED }; lastMed = m; medMax = Math.max(medMax, m);
    if (V("over") && !noted) { noted = true; var sc = score(), old = best; res = { sc: sc, rec: sc > old, m: medMax, s: acc.s, h: Math.min(acc.h, acc.s) }; if (sc) { tops.push([sc, acc.s ? Math.round(res.h / acc.s * 100) : 0]); tops.sort(function (a, b) { return b[0] - a[0]; }); tops = tops.slice(0, 5); DS.save("bm.tops", tops); } if (sc > best) { best = sc; DS.save("bm.best", best); } }
  }
  // 電源を切ると消えるハイスコアを，題名の画面で返す（$80〜$88．字は 0〜9 の数，後ろの3バイトは 10 点きざみの数）
  function giveHi() { if (best <= hi() || best < 10) return; var n = best / 10, w = [], x = n; for (var i = 0; i < 6; i++) { w.push([0x80 + i, x % 10]); w.push([DS.ppu(0x203B - i), n >= Math.pow(10, i) ? 0x30 + x % 10 : 0]); x = Math.floor(x / 10); } w.push([0x86, n & 255], [0x87, n >> 8 & 255], [0x88, n >> 16 & 255]); DS.writes(w); }
  function tap(id) { K.press(id); if (id === "go") DS.press("start", 6); DS.buzz(10); }

  // 自分の船が px にいるとき，いま撃ったら何に当たるか．魚の跳ねと，カニの動きは途中で変わるので，分かる分だけ
  function shoot(px) {
    var fs = foes().map(function (f) { return { f: f.f, x: f.x, y: f.y, v: f.v, d: f.d, n: f.n, j: f.j, o: f }; }), sx = px + 8, y = V("wave", 0x43) + 15, t, i;
    for (t = 0; t < 36; t++) { y += 4; if (y >= 0xD8) return null; for (i = 0; i < fs.length; i++) { var f = fs[i], w = 0x17; if (f.f === 1 || f.f === 4) f.x += f.v || 2; else if (f.f === 2 || f.f === 5) f.x -= (f.v || 2) + 1; else if (f.f === 3 || f.f === 11) { f.y -= f.d + 1; w = 7; } else if (f.f === 9 || f.f === 10) { if (f.v) return null; w = 16; } else continue; if (f.x < 0 || f.x > 248 || f.y < 0x30) { f.f = 0; continue; }
      if (f.f === 4 || f.f === 5) { w = 16; if (f.j === 0 && --f.n <= 0) f.j = 1; if (f.j === 1) { f.y -= 3; if (f.y < 0x20) f.j = 2; } else if (f.j === 2) f.y += 2; } if (y < f.y && y + 16 >= f.y && sx + 7 >= f.x && f.x + w >= sx) return { o: f.o, x: f.x, y: f.y, t: t }; } }
    return null;
  }
  // 撃ち時の帯：どこにいれば当たるか
  function zones() { var z = [], c = null; for (var x = 8; x <= 224; x += 4) { var h = shoot(x), k = h ? h.o.i : -1; if (c && c.k === k) c.b = x; else { if (c && c.k >= 0) z.push(c); c = { k: k, a: x, b: x, h: h }; } } if (c && c.k >= 0) z.push(c); return z; }

  // ---------- 描く ----------
  function star(x, y, r, c, e) { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, s = i & 1 ? r * .45 : r; p.push(x + Math.cos(a) * s, y + Math.sin(a) * s); } K.poly(p, c, e, 1); }
  function sub(x, y, d, c) { var g = DS.g; K.box(x - 12, y - 5, 24, 11, 5.5, c || "#ffffff", INK, 1.3); K.box(x - 4, y - 9, 8, 5, 2, c || "#fff", INK, 1.2); K.line([x - d * 13, y - 4, x - d * 13, y + 5], INK, 2); [-6, 0, 6].forEach(function (q) { K.circ(x + q, y + .5, 1.7, "#3aa7dd"); }); }
  function fish(x, y, d, c) { K.poly([x - d * 7, y, x - d * 13, y - 5, x - d * 13, y + 5], c || "#ff9d4a", INK, 1); var g = DS.g; g.beginPath(); g.ellipse(x, y, 9, 5.5, 0, 0, 7); g.fillStyle = c || "#ff9d4a"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); K.circ(x + d * 5, y - 1, 1.4, INK); }
  function gull(x, y) { K.line([x - 11, y - 3, x - 5, y - 6, x, y, x + 5, y - 6, x + 11, y - 3], INK, 4.5); K.line([x - 11, y - 3, x - 5, y - 6, x, y, x + 5, y - 6, x + 11, y - 3], "#fff", 2.4); }
  function crab(x, y) { K.line([x - 9, y + 4, x - 5, y, x + 5, y, x + 9, y + 4], RED, 2.5); K.circ(x - 9, y - 4, 3, RED, "#7b1a10", 1); K.circ(x + 9, y - 4, 3, RED, "#7b1a10", 1); K.box(x - 7, y - 4, 14, 9, 4, "#f0634f", "#7b1a10", 1); K.circ(x - 2.5, y - 1, 1.3, "#fff"); K.circ(x + 2.5, y - 1, 1.3, "#fff"); }
  function boat(x, y, c) { K.poly([x - 14, y - 4, x + 14, y - 4, x + 9, y + 4, x - 9, y + 4], c || "#fff", INK, 1.4); K.box(x - 5, y - 10, 10, 6, 1.5, c || "#fff", INK, 1.2); K.line([x, y - 10, x, y - 15], INK, 1.6); }
  function bolt(x, y, c) { K.poly([x, y - 6, x + 3, y, x, y + 6, x - 3, y], c, "#fff", 1); }
  var PX = function (x) { return X0 + x * SX; }, PY = function (y) { return Y0 + (y - TOP) * SY; };

  function chart(hit) {
    var g = DS.g, s = PY(0x52), i; K.box(X0 - 2, Y0 - 2, W + 4, H + 4, 6, "#fff", "#8cc3dd", 1.5); g.save(); K.rr(X0, Y0, W, H, 5); g.clip(); g.fillStyle = "#d8f1ff"; g.fillRect(X0, Y0, W, s - Y0); g.fillStyle = "#8fd3f2"; g.fillRect(X0, s, W, H); g.fillStyle = "#74c3e8"; g.fillRect(X0, PY(0x94), W, H); g.fillStyle = "#e8cf9a"; g.fillRect(X0, PY(0xDE), W, 20);
    zones().forEach(function (z) { K.box(PX(z.a + 8) - 2, s - 1, (z.b - z.a) * SX + 6, 8, 3, "#ffd21f", "#b97f00", 1); });
    var px = V("px"), fs = foes(), sh = V("shot"); if (sh) { var bx = PX(V("shx") + 4), by = PY(V("shy") + 8); g.setLineDash([3, 3]); K.line([bx, by, bx, PY(0xDC)], "rgba(18,52,77,.45)", 1.2); g.setLineDash([]); K.box(bx - 3, by - 6, 6, 12, 2, "#3a4c58", "#fff", 1); } else if (!V("over")) { g.setLineDash([3, 3]); K.line([PX(px + 12), s + 5, PX(px + 12), hit ? PY(hit.y + 8) : PY(0xDC)], hit ? GRN : "rgba(18,52,77,.4)", hit ? 2.2 : 1.2); g.setLineDash([]); if (hit) { K.circ(PX(hit.x + (hit.o.f < 3 ? 12 : 8)), PY(hit.y + 8), 11, "rgba(31,155,85,.15)", GRN, 2); } }
    fs.forEach(function (f) { var y = PY(f.y + 8); if (f.f === 1 || f.f === 2) { sub(PX(f.x + 12), y, f.f === 1 ? 1 : -1, hit && hit.o.i === f.i ? "#b9f0cb" : "#fff"); } else if (f.f === 4 || f.f === 5) fish(PX(f.x + 8), y, f.f === 4 ? 1 : -1); else if (f.f === 6 || f.f === 7) gull(PX(f.x + 8), y); else if (f.f === 9 || f.f === 10) crab(PX(f.x + 8), y); else if (f.f === 3 || f.f === 11 || f.f === 8) { var c = f.f === 8 ? "#8a5a24" : RED, x = PX(f.x + 4), near = f.f === 8 || f.y > 0x4A; if (near) { g.globalAlpha = .3; K.line(f.f === 8 ? [x, y, x, s] : [x, y, x, s], c, 6); g.globalAlpha = 1; } bolt(x, y, c); } else if (f.f === 255) { star(PX(f.x + 8), y, 9, GOLD, "#fff"); } });
    boat(PX(px + 12), s - 2, V("over") ? "#c9b2ad" : "#fff"); g.restore();
  }
  function head() {
    var m = V("medal"), i; K.box(0, 0, 320, 40, 0, NAVY); K.txt("次の1匹", 8, 11, 10.5, "#a9d8f0"); K.txt(10 + 10 * m + "点", 8, 28, 19, "#ffd65c", "left", 74); for (i = 0; i < 15; i++) star(93 + i * 11.2, 14, 5, i < m ? GOLD : "rgba(255,255,255,.18)"); K.txt(m >= 15 ? "星 いっぱい！" : "星 " + m + "こ", 88, 30, 11, "#fff"); K.txt("はずすと " + (m >> 1) + "こに", 252, 30, 10.5, m ? "#ffc0b6" : "#7fb2cc", "right"); K.txt("スコア", 312, 11, 10.5, "#a9d8f0", "right"); K.txt(String(score()), 313, 28, 16, "#fff", "right", 58);
  }
  function next() { var k = V("kill") & 15, a = [[8, "カモメ"], [12, "カモメ"], [15, "カニ"]]; for (var i = 0; i < 3; i++) if (k < a[i][0]) return [a[i][0] - k, a[i][1]]; return [9, "カモメ"]; }
  function play() {
    head(); var hit = V("shot") || V("over") || V("ready") ? null : shoot(V("px")), t = K.now(); K.box(X0, 44, 146, 18, 5, "#fff", "#b8dcec", 1); K.txt("命中 " + Math.min(acc.h, acc.s) + " / " + acc.s, 14, 53.5, 12, INK, "left", 80); K.txt(acc.s ? Math.round(Math.min(1, acc.h / acc.s) * 100) + "%" : "--", 148, 53.5, 13, GRN, "right"); var n = next(); K.box(160, 44, 152, 18, 5, "#fff", "#b8dcec", 1); K.txt("あと " + n[0] + "匹で " + n[1], 236, 53.5, 12, n[0] <= 2 ? RED : INK, "center", 144); chart(hit);
    var T, c = GREY; if (V("over")) { T = "やられた…"; c = RED; } else if (V("ready")) { T = "まもなく 始まります"; c = NAVY; } else if (pop && t - pop.t < .9 && t >= pop.t) { T = pop.s; c = pop.c === GOLD ? "#c97a00" : RED; } else if (V("shot")) T = "弾が しずんでいます"; else if (hit) { T = "いま撃てば 当たる！　+" + (10 + 10 * V("medal")); c = GRN; } else T = "まだ．黄色い所へ 動こう"; K.box(X0 - 2, 191, 308, 32, 9, c); K.txt(T, 160, 207.5, 17, "#fff", "center", 294); K.txt("ハイスコア " + Math.max(best, hi()), 160, 231.5, 10.5, "#4c7185", "center");
  }
  function title() {
    K.box(0, 0, 320, 38, 0, NAVY); K.txt("海の見張り", 12, 20, 19, "#fff"); boat(290, 24); if (res) return result(); K.box(8, 46, 178, 142, 8, "#fff", "#b8dcec", 1); [["はずすと 星が半分に", 0], ["星1こで 1匹 +10点", 1], ["魚雷は 真上に来る．横へ", 2], ["カニは すぐに撃とう", 3]].forEach(function (q, i) { var y = 65 + i * 34; if (i === 0) K.box(23, y - 7, 7, 14, 2, "#3a4c58"); else if (i === 1) star(27, y, 8, GOLD, "#a86a00"); else if (i === 2) bolt(27, y, RED); else crab(27, y); K.para(q[0], 44, y - (K.width(q[0], 12) > 136 ? 7 : 0), 138, 12, INK, 2, 14.5); });
    board(194, 46, 118); K.btn("go", 8, 197, 304, 36, "出航する", GRN, { z: 17 });
  }
  function board(x, y, w) { K.box(x, y, w, 142, 8, "#fff", "#b8dcec", 1); K.txt("上位の記録", x + w / 2, y + 13, 12, "#4c7185", "center"); if (!tops.length) K.txt("まだありません", x + w / 2, y + 74, 12, GREY, "center", w - 12); tops.forEach(function (q, i) { var Y = y + 35 + i * 22; K.txt(i + 1 + "", x + 8, Y, 12, GREY); K.txt(String(q[0]), x + w - 42, Y, 14, i ? INK : "#b46f00", "right"); K.txt(q[1] + "%", x + w - 6, Y, 10.5, GRN, "right"); }); }
  function result() { K.box(8, 46, 178, 142, 8, "#fff", "#b8dcec", 1); K.txt(res.rec ? "新記録！" : "こんかいの点", 97, 62, 14, res.rec ? RED : "#4c7185", "center"); K.txt(String(res.sc), 97, 92, 30, "#b46f00", "center"); K.txt("命中", 20, 126, 12, "#4c7185"); K.txt(res.h + " / " + res.s + "　" + (res.s ? Math.round(res.h / res.s * 100) : 0) + "%", 176, 126, 14, GRN, "right"); K.txt("最高の星", 20, 150, 12, "#4c7185"); K.txt(res.m + "こ", 176, 150, 14, INK, "right"); K.txt("1発の値うち", 20, 173, 12, "#4c7185"); K.txt(res.s ? (res.sc / res.s).toFixed(1) + "点" : "--", 176, 173, 14, INK, "right"); board(194, 46, 118); K.btn("go", 8, 197, 304, 36, "もう一度 出航", GRN, { z: 17 }); }
  function draw(gg) { g = gg; g.fillStyle = BG; g.fillRect(0, 0, 320, 240); if (scene() === "title") title(); else play(); }
  DS.st = function () { var h = scene() === "play" ? shoot(V("px")) : null; return { s: scene(), hit: h && { i: h.o.i, t: h.t, f: h.o.f }, z: scene() === "play" ? zones().map(function (z) { return [z.a, z.b, z.k, z.h.o.f]; }) : [], acc: acc, res: res, best: best, tops: tops }; };
  DS.start({ init: function () { best = DS.load("bm.best", 0) || 0; tops = DS.load("bm.tops", []) || []; }, update: update, draw: draw, tap: tap });
})();
