/* マッピーランド 2画面目 ―― 遊園地の地図
 *  ランド地図 … 歩いた所の本物の景色をつなげた横長の地図．見かけたチーズには目印（DS.ext のとき）
 *  旅すごろく … 4 つの旅 × 8 つのエリア．いまの升にマッピー，やられた升にはニャームコ
 *  おもいで   … 記録
 * 読むだけ（書き込みなし）．番地は games/mappyland/NOTES.md */
(function () {
  "use strict";
  var K = KIT, NEED = 6, AREAS = [], INK = "#28206c", RED = "#e03028", i, TRIP = ["チーズを さがす旅", "指輪を さがす旅", "ツリーを さがす旅", "ボールを さがす旅"], wasGot = 0;
  for (i = 1; i <= 8; i++) AREAS.push("エリア " + i);
  function playing(V) { return V.mode === 6 && V.lives <= 9 && V.area < 8 && V.story < 4; }
  function score(V) { return (V.s2 * 65536 + V.s1 * 256 + V.s0) * 10; }
  function rname(V) { return DS.ext && EXT.data.round || "R-" + (V.story + 1) + "." + (V.area + 1); }
  function cloud(g, x, y, s) { g.fillStyle = "#fff"; [[0, 0, 9], [10, -4, 11], [22, 0, 9], [11, 4, 10]].forEach(function (c) { g.beginPath(); g.arc(x + c[0] * s, y + c[1] * s, c[2] * s, 0, 6.3); g.fill(); }); }
  function bg() { DK.put("sky", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#4a58ff", "#7890ff", "#a8c4ff"]); g.fillRect(0, 0, w, h); cloud(g, 20, 40, 1.1); cloud(g, 240, 60, 0.9); cloud(g, 120, 20, 0.7); cloud(g, 150, 110, 1); cloud(g, 30, 150, 0.8); cloud(g, 270, 160, 1); g.fillStyle = "#18a018"; g.beginPath(); g.arc(70, 300, 120, 0, 6.3); g.arc(250, 310, 130, 0, 6.3); g.fill(); }); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#fffdf0", c2: "#fff0c8", line: RED, lw: 2, r: 8, key: "c", in: 0 }); }
  function rail(x, y, w) { DK.put("rail" + w, x, y, w, 8, function (g) { g.fillStyle = "#c83828"; g.fillRect(0, 0, w, 8); g.fillStyle = "#ffb0a0"; g.fillRect(0, 1, w, 1); g.fillRect(0, 6, w, 1); for (var k = 0; k < w; k += 8) { g.fillStyle = "#7c1408"; g.fillRect(k + 3, 3, 3, 2); } }); }
  function goal(s, x, y, got, z) {               // 集める物：チーズは本物の絵，ほかは旅の品
    var g = DS.g; if (s === 0) { DK.artc("cheese", x, y, z * 1.2, got ? {} : { sil: "#d8c8a0" }); return; } g.fillStyle = got ? ["", "#ffd030", "#28a030", "#f05868"][s] : "#d8c8a0"; g.strokeStyle = g.fillStyle; g.lineWidth = 2.4 * z;
    if (s === 1) { g.beginPath(); g.arc(x, y + 2 * z, 5 * z, 0, 6.3); g.stroke(); if (got) g.fillStyle = "#80e8ff"; g.beginPath(); g.moveTo(x - 4 * z, y - 6 * z); g.lineTo(x + 4 * z, y - 6 * z); g.lineTo(x, y - 1 * z); g.fill(); } else if (s === 2) { [0, 1, 2].forEach(function (k) { g.beginPath(); g.moveTo(x, y - (9 - k * 4) * z); g.lineTo(x + (4 + k * 1.6) * z, y - (3 - k * 4) * z); g.lineTo(x - (4 + k * 1.6) * z, y - (3 - k * 4) * z); g.fill(); }); g.fillStyle = got ? "#7c4818" : "#d8c8a0"; g.fillRect(x - 1.5 * z, y + 5 * z, 3 * z, 4 * z); } else { g.beginPath(); g.arc(x, y, 7 * z, 0, 6.3); g.fill(); if (got) { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 7 * z, -0.6, 0.6); g.lineTo(x, y); g.fill(); } }
  }
  function head(V) {
    var on = playing(V), g = DS.g, got = on ? Math.min(V.got, NEED) : 0, s = on ? V.story : 0, t = DK.t("got", 18); card(5, 4, 310, 34); if (!on) { DK.artb("mp", 26, 36, 1.2); DK.bold("マッピーランドへ ようこそ！", 160, 13, 14, RED, "center"); DK.artb("mew", 294, 35, 1.5); return; }
    DK.tag(rname(V), 12, 9, { z: 13, w: 58, bg: RED, r: 9 }); for (var k = 0; k < NEED; k++) goal(s, 86 + k * 17, 20.5 - (t >= 0 && k === got - 1 ? Math.sin(t * 3.14) * 9 : 0), k < got, 1); DS.sys(got < NEED ? "あと " + (NEED - got) : "出口へ！", 194, 14, 11, got < NEED ? INK : RED);
    for (k = 0; k < Math.min(V.lives, 3); k++) DK.artb("mp", 250 + k * 20, 34, 0.9); if (V.lives > 3) DK.bold("+" + (V.lives - 3), 312, 8, 9, INK, "right"); if (!V.lives) DK.fitx("ラスト！", 308, 15, 10, RED, "right", 44, true);
  }
  function toys(V, x, y) {                       // 持っているおもちゃ：$5A4＝数，そのあとに種類が並ぶ
    var a = V.xToys || [V.t0, V.t1, V.t2, V.t3], n = playing(V) ? Math.min(a[0], 7) : 0, g = DS.g; DS.sys("おもちゃ", x, y + 3, 10, INK); for (var k = 0; k < Math.max(n, 3); k++) { DK.well(x + 46 + k * 21, y - 1, 18, 18, k < n ? "#4240ff" : "#d8d0c0", 4); if (k < n && !DK.artc("toy" + (a[k + 1] || 0), x + 55 + k * 21, y + 8, 1.67)) DS.rect(x + 51 + k * 21, y + 4, 8, 8, "#fff"); }
  }
  function drawLand(V) {
    var g = DS.g, on = playing(V); bg(); head(V); g.fillStyle = "#0004"; g.fillRect(8, 48, 308, 134); rail(5, 42, 310); rail(5, 176, 310); DS.rect(7, 50, 306, 126, "#4240ff");
    var ok = STRIP.draw(7, 50, 306, 126, function (x, y, w, h) { var c = STRIP.cur(), m = STRIP.map(), z = w / 256, ox = x - (c.x - m.x0) * z; g.strokeStyle = "#ffe040"; g.lineWidth = 2; DK.rr(g, x + 1, y + 1, w - 2, h - 2, 4); g.stroke();
      EXT.data.cheese.forEach(function (p, j) { var px = ox + (p[0] + 4 - m.x0) * z, py = y + (p[1] - 48 + 9) * z; g.fillStyle = "rgba(255,240,120," + (0.35 + 0.35 * DK.pulse(20)) + ")"; g.beginPath(); g.arc(px, py, 10, 0, 6.3); g.fill(); DK.artc("cheese", px, py, 1); if ((DS.tick + j * 11) % 44 < 8) DK.glint(px + 4, py - 5, 6, "#fff"); }); }, 126 / 176);
    if (!ok) { cloud(g, 60, 90, 1.4); cloud(g, 220, 80, 1.2); DK.artb("mp", 130, 160, 2); DK.artb("mew", 190, 160, 2); DK.txt("歩いた所が 1 枚の地図に なっていくよ", 160, 98, 12, "#fff", "center", INK); }
    card(5, 186, 196, 25); toys(V, 13, 190); card(205, 186, 110, 25); DS.sys(on && V.story === 0 ? "のこってるチーズ" : "見かけた物", 212, 193, 9, "#7868b0"); DK.bold(EXT.data.cheese.length, 306, 190, 14, RED, "right");
  }
  function pos(s, a) { return [46 + (s & 1 ? 7 - a : a) * 34, (DS.ext ? 66 : 64) + s * (DS.ext ? 33 : 28)]; }
  function drawTrip(V) {
    var g = DS.g, on = playing(V), s, a; bg(); head(V); card(5, 42, 310, DS.ext ? 168 : 142); 
    g.lineCap = "round"; g.strokeStyle = "#f0b888"; g.lineWidth = 9; g.beginPath(); for (s = 0; s < 4; s++) for (a = 0; a < 8; a++) { var p = pos(s, a); if (s || a) { if (!a) { var q = pos(s - 1, 7); g.quadraticCurveTo(q[0] + (s & 1 ? 26 : -26), (q[1] + p[1]) / 2, p[0], p[1]); } else g.lineTo(p[0], p[1]); } else g.moveTo(p[0], p[1]); } g.stroke(); g.strokeStyle = "#fff8e0"; g.lineWidth = 1.4; g.setLineDash([4, 5]); g.stroke(); g.setLineDash([]);
    for (s = 0; s < 4; s++) for (a = 0; a < 8; a++) {
      var r = K.save.grid[s + "," + a], here = on && V.story === s && V.area === a, P = pos(s, a), x = P[0], y = P[1]; g.fillStyle = "#0003"; g.beginPath(); g.ellipse(x, y + 4, 13, 9, 0, 0, 6.3); g.fill(); g.fillStyle = r ? ["#ffd848", "#ff9ac0", "#78d070", "#78b8ff"][s] : "#d8d0c0"; g.beginPath(); g.ellipse(x, y, 13, 9, 0, 0, 6.3); g.fill(); g.strokeStyle = here ? RED : "#fff"; g.lineWidth = here ? 2.4 : 1.4; g.stroke();
      if (a === 7) goal(s, x + 1, y - 6, !!r, 0.9); else DK.bold(a + 1, x, y - 6, 11, r ? INK : "#a89c88", "center"); if (r && r.d && !here) { DK.artb("goro", x + 9, y + 5, 0.5); DK.txt(r.d, x + 16, y - 2, 8, "#fff", "left", "#401008", 2); }
      if (here) DK.artb(DS.tick & 4 ? "mp2" : "mp3", x, y + 3 - Math.abs(Math.sin(DS.tick / 4)) * 6, 1.1);
    }
    s = on ? V.story : 0; DS.sys(on ? (s + 1) + "つめの旅　" + DS.tr(TRIP[s]) : "4 つの旅を ぜんぶ 終えよう", 16, DS.ext ? 194 : 170, 9.5, RED); DS.sys("得点 " + (on ? score(V) : 0), 304, DS.ext ? 194 : 170, 9.5, INK, "right"); if (!DS.ext) { card(5, 186, 310, 25); toys(V, 13, 190); DS.sys("いちばんの得点 " + K.save.hi, 306, 193, 10, INK, "right"); }
  }
  K.start({
    key: "mappyland_ds", assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    defaults: { mode: 0, lives: 0, area: 0, story: 0, got: 0, t0: 0, t1: 0, t2: 0, t3: 0, s0: 0, s1: 0, s2: 0 },
    stages: AREAS, stage: function (V) { return V.area < 8 ? V.area : -1; }, playing: playing, lives: function (V) { return V.lives; }, fresh: function () { return { hi: 0, far: 0, grid: {} }; },
    onDeath: function (l, K) { var k = l.story + "," + l.area, g = K.save.grid[k] || (K.save.grid[k] = { d: 0 }); g.d++; K.persist(); },
    update: function (V, first, K) {
      if (!playing(V)) return; if (V.got > wasGot && !first) { DK.kick("got"); DS.buzz(20); } wasGot = V.got;
      var k = V.story + "," + V.area, d = false, p = V.story * 8 + V.area + 1; if (!K.save.grid[k]) { K.save.grid[k] = { d: 0 }; d = true; } if (p > K.save.far) { K.save.far = p; d = true; } if (score(V) > K.save.hi) { K.save.hi = score(V); d = true; } if (d) K.persist();
    },
    record: function (K) { var f = K.save.far; return [["いちばんの得点", K.save.hi], ["いちばん先", f ? "R-" + (((f - 1) >> 3) + 1) + "." + (((f - 1) & 7) + 1) : "-"]]; },
    tabs: [{ name: "ランド地図", ext: true, draw: drawLand }, { name: "旅すごろく", draw: drawTrip }],
    skin: { bg: bg, card: card, ink: INK, sub: "#8478b0", hot: RED, acc: "#ffd848", face: "mp", dead: "goro", record: "おもいで", none: "ニャームコに つかまってない！", btn: { c: "#5058e8", c2: "#3038b8" }, say: RED,
      tabs: { bg: "#18a018", on: "#fffdf0", on2: "#ffe8a8", off: "#f06858", off2: "#c83828", inkOn: RED, inkOff: "#fff", line: "#8c1c10", icons: ["mew", "goro2", "mp"], z: 13 } }
  });
})();
