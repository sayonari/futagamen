/* ピンボール 2画面目 ―― 台の「役」の飾り窓
 *  役     … カード 5 枚・数字の的・卵を本物の絵で．役が入ると札が裏返る．ボーナス面では色そろえの進み
 *  とくてん … 役が読めない環境（DS.ext なし）での1枚め．得点，残りボール，この球でかせいだ点
 *  きろく … 記録帳
 * 読むだけ（書き込みなし）．番地は games/pinball/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), save = REC.init({ key: "pinball_ds", stages: [{ k: 1, name: "ぜんぶ" }], offWait: 50, lastLife: true });
  var ballBase = 0, ballPrev = -1, AMB = "#ffb030", BLUE = "#7a78ff";
  DK.hl = "#30306c"; DK.idle = function (x, y) { DK.artb("lady", x - 26, y, 1.67); DK.artc("ball", x + 4, y - 8, 1); DK.artb("mario", x + 32, y, 1.67); };
  DK.skin({ colors: { g: "#8c8cb8", c: "#64b0ff", y: "#ffd24a" }, frame: function (x, y, w, h) { DK.card(x, y, w, h, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "f" }); } });
  function digits(V, p) { var s = 0; for (var i = 0; i < 6; i++) s = s * 10 + (V[p + i] & 15); return s; }
  function on(V) { return V.play === 3; }
  function pages() { return [DS.ext ? ["役", drawTable] : ["とくてん", drawScore], ["きろく", function () { REC.drawSummary([["1 球の最高", save.x.ball1 || 0, "y"]]); }]]; }
  function update(V, first) {
    if (first) EXT.reset();
    if (DS.ext) EXT.update(V).forEach(function (k) { DK.kick(k); if (on(V)) DS.buzz(12); });
    var o = on(V), sc = digits(V, "d");
    REC.feed({ on: o, score: sc, order: 0, stage: 1, name: "-", lives: V.ball });
    if (o) {
      if (ballPrev < 0 || V.ball > ballPrev || sc < ballBase) ballBase = sc;
      else if (V.ball < ballPrev) { REC.max("ball1", sc - ballBase); ballBase = sc; }
      ballPrev = V.ball;
    } else ballPrev = -1;
  }
  // ---- 絵 ----
  function field(g, w, h) {                    // 台の地：黒いガラスと青い縁，うっすらした軌道の線
    g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0a0a2c", "#04040e"]); g.fillRect(0, 0, w, h);
    [[60, 260, 150, "#3a38d8"], [270, 210, 120, "#b02870"], [160, -60, 140, "#2850c8"]].forEach(function (c) { for (var i = 0; i < 6; i++) { g.globalAlpha = 0.09 + i * 0.03; g.strokeStyle = c[3]; g.lineWidth = 1; g.beginPath(); g.arc(c[0], c[1], c[2] - i * 7, 0, 6.3); g.stroke(); } });
    var R = DK.rnd(5); g.globalAlpha = 0.5; for (var i = 0; i < 60; i++) { g.fillStyle = ["#7a78ff", "#ff8ad0", "#ffd24a"][i % 3]; g.beginPath(); g.arc(R() * w, R() * h, 0.6, 0, 6.3); g.fill(); } g.globalAlpha = 1;
  }
  function lamps(g, x, y, w, h) {              // 看板のふちを走る電球
    var P = [], s = 9, i; for (i = x + 6; i < x + w - 3; i += s) P.push([i, y + 1.5], [i, y + h - 1.5]); for (i = y + 8; i < y + h - 6; i += s) P.push([x + 1.5, i], [x + w - 1.5, i]);
    P.forEach(function (p, k) { var l = (k + (DS.tick >> 2)) % 4 === 0; g.fillStyle = l ? "#fff2b0" : "#7c4c10"; g.beginPath(); g.arc(p[0], p[1], l ? 1.8 : 1.4, 0, 6.3); g.fill(); });
  }
  function ball(g, x, y, r, lit) { g.fillStyle = lit ? DK.rad(g, x - r * 0.35, y - r * 0.4, r * 0.1, r * 1.1, ["#fff", "#c4c8d8", "#5a5e74"]) : "#1c1c38"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.strokeStyle = lit ? "#20223a" : "#3a3a68"; g.lineWidth = 0.8; g.stroke(); }
  function marquee(g, V, y, h) {
    var o = on(V), i; DK.card(5, y, 310, h, { c: "#4a1408", c2: "#200804", line: "#c8781c", lw: 1.5, r: 5, key: "m" }); lamps(g, 5, y, 310, h); DK.well(13, y + 7, 178, h - 14, "#120602");
    DK.num("888888", 186, y + 11, 3, "#2c1206", { al: "right" }); DK.num(DS.pad(digits(V, "d"), 6, "0"), 186, y + 11, 3, o ? AMB : "#8a5a20", { al: "right" });
    DK.num("TOP", 200, y + 9, 1, "#ff9ad8"); DK.num(DS.pad(digits(V, "t"), 6, "0"), 304, y + 8, 1.33, "w", { al: "right" });
    DK.num("BALL", 200, y + 25, 1, "#ff9ad8"); for (i = 0; i < 3; i++) ball(g, 252 + i * 19, y + 28, 7, o && i < V.ball);
  }
  // 札：裏から表へ くるりと返る
  function card(g, i, x, y, done) {
    var t = DK.t("cards" + i, 14), face = done, sx = 1; if (t >= 0) { sx = Math.abs(Math.cos(t * Math.PI)); face = t < 0.5 ? !done : done; }
    var w = 48, h = 72, n = face ? "c" + i : "back"; g.save(); g.translate(x + w / 2, y + h / 2 - (t >= 0 ? Math.sin(t * Math.PI) * 9 : 0)); g.scale(Math.max(0.05, sx), 1);
    if (face) { g.shadowColor = "rgba(255,220,90,.9)"; g.shadowBlur = 14 + 8 * DK.pulse(26); } else { g.shadowColor = "#000"; g.shadowBlur = 8; g.shadowOffsetY = 5; }
    g.fillStyle = "#000"; g.fillRect(-w / 2 + 3, -h / 2 + 2, w - 6, h - 4); g.shadowBlur = 0; g.shadowOffsetY = 0; g.shadowColor = "transparent";
    if (!DK.art(n, -w / 2, -h / 2, 3)) { g.fillStyle = face ? "#fff" : "#2c9c30"; g.fillRect(-20, -34, 40, 68); }
    g.restore(); if (face && (DS.tick + i * 13) % 50 < 7) DK.glint(x + 40, y + 10, 8, "#fff8c0");
  }
  function drawTable(g, V) {
    var S = EXT.debug().state, o = on(V), i; DK.put("field", 0, 0, 320, 240, field); marquee(g, V, 4, 44);
    if (S.board === 2 && o) return drawBonus(g, S);
    // カード
    var n = S.cards ? S.cards.filter(Boolean).length : 0;
    DK.card(5, 52, 310, 92, { c: "#0c5a34", c2: "#063820", line: "#c8a04c", r: 6, key: "felt", more: function (q, w, h) { var R = DK.rnd(2); q.globalAlpha = 0.12; for (var k = 0; k < 900; k++) { q.fillStyle = k & 1 ? "#fff" : "#000"; q.fillRect(R() * w, R() * h, 0.7, 0.7); } q.globalAlpha = 1; } });
    for (i = 0; i < 5; i++) card(g, i, 21 + i * 57, 62, o && S.cards[i]);
    if (n === 4 && o) DK.tag("あと 1 枚！", 250, 56, { bg: "#d8306c" });
    // 数字の的
    DK.card(5, 148, 180, 62, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "t" }); DK.bold("数字の的", 13, 152, 10, "#ffd8a0"); var hit = o ? S.targets.filter(Boolean).length : 0; DS.sys(hit + " / 7", 178, 152, 10, "w", "right");
    for (i = 0; i < 7; i++) {
      var x = 24 + i * 24, y = 186, f = DK.t("targets" + i, 12), d = o && S.targets[i]; g.fillStyle = d ? DK.rad(g, x, y, 1, 14, ["#fff4c0", "#ffb830", "rgba(255,120,0,0)"]) : "#0a0a24"; g.beginPath(); g.arc(x, y, d ? 13 : 10, 0, 6.3); g.fill(); if (!d) { g.strokeStyle = "#4a48b0"; g.lineWidth = 1; g.stroke(); }
      if (f >= 0) { g.strokeStyle = "rgba(255,240,160," + (1 - f) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10 + f * 16, 0, 6.3); g.stroke(); }
      DK.num(i + 1, x + 0.5, y - 5.3, 1.33, d ? "#5a2400" : "#8886d8", { al: "center" });
    }
    // 卵
    DK.card(189, 148, 126, 62, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "e" }); DK.bold("卵", 197, 152, 10, "#ffd8a0"); var ch = o ? S.eggs.filter(function (e) { return e === 6; }).length : 0; if (ch) DS.sys("かえった " + ch, 308, 152, 10, "#ffd24a", "right");
    for (i = 0; i < 3; i++) {
      var ex = 213 + i * 39, e = o ? S.eggs[i] : 0; nest(g, ex, 202); var tt = DK.t("eggs" + i, 20), hop = tt >= 0 ? Math.abs(Math.sin(tt * 9)) * 6 : 0;
      if (e === 6) DK.artb((DS.tick >> 3) & 1 ? "hiyo" : "hiyo2", ex, 201 - hop, 2); else if (e !== 255) { g.save(); g.translate(ex, 200); if (e > 0) g.rotate(Math.sin(DS.tick / 2 + i) * 0.06 * e); DK.artb("egg", 0, 0, 2); g.restore(); }
      nestFront(g, ex, 202);
    }
    if (!o) { DS.rect(5, 88, 310, 24, "rgba(4,4,20,.82)"); DK.bold("コインを入れて はじめよう", 160, 93, 13, "#ffd24a", "center"); }
  }
  function nest(g, x, y) { g.fillStyle = "#3c2410"; g.beginPath(); g.ellipse(x, y, 16, 5, 0, 0, 6.3); g.fill(); }
  function nestFront(g, x, y) { g.strokeStyle = "#b07a34"; g.lineWidth = 1.1; for (var i = 0; i < 9; i++) { g.beginPath(); g.moveTo(x - 16 + i * 3.4, y - 1 + (i % 3)); g.quadraticCurveTo(x - 10 + i * 3, y + 6, x - 4 + i * 2.4, y + 2); g.stroke(); } }
  function drawBonus(g, S) {
    var col = ["#f0a028", "#58a8ff", "#ff70c0"], c, r; DK.card(5, 52, 310, 158, { c: "#8a3040", c2: "#4c1420", line: "#58e058", lw: 1.5, r: 6, key: "b" }); DK.txt("レディを 助けだせ！", 160, 57, 14, "#fff4c0", "center", "#30080c");
    DK.card(14, 78, 74, 124, { c: "#160810", line: "#58e058", r: 3, key: "l" }); DK.artb((DS.tick >> 3) & 1 ? "lady" : "lady2", 40 + Math.sin(DS.tick / 12) * 14, 128, 2); DS.rect(18, 129, 66, 3, "#64b0ff"); DK.artb("mario", 50 - Math.sin(DS.tick / 15) * 12, 200, 2);
    for (c = 0; c < 3; c++) {
      var a = S.bonus.slice(c * 4, c * 4 + 4), same = a.length && a.every(function (v) { return v === a[0]; }), x = 130 + c * 68;
      DK.well(x - 28, 78, 60, 100, same ? "#6a5a10" : "#1c060c", 6);
      for (r = 0; r < 4; r++) { var y = 92 + r * 24, f = DK.t("bonus" + (c * 4 + r), 10), q = 10 + (f >= 0 ? Math.sin(f * 3.14) * 4 : 0); g.fillStyle = DK.rad(g, x - 1, y - 4, 1, 14, ["#fff", col[a[r] % 3], "#0006"]); g.beginPath(); g.arc(x + 2, y, q, 0, 6.3); g.fill(); DK.num(c + 1, x + 2, y - 5, 1.33, "#201008", { al: "center" }); }
      DS.sys("そろえた", x + 2, 181, 8, "#ffd8c0", "center"); DK.bold(S.prog[c] + " 回", x + 2, 190, 12, S.prog[c] ? "#ffe060" : "w", "center");
    }
  }
  function drawScore(g, V) {
    var o = on(V), s = REC.sess, i, gain = digits(V, "d") - ballBase; DK.put("field", 0, 0, 320, 240, field); marquee(g, V, 4, 44);
    DK.card(5, 54, 188, 92, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "g" }); DK.bold("この球で かせいだ点", 14, 60, 11, "#ffd8a0"); DK.num(o ? gain : "-", 184, 84, 3, "#ffd24a", { al: "right" }); DS.sys("1 球の最高", 14, 127, 10, "#ff9ad8"); DK.num(save.x.ball1 || 0, 184, 127, 1.33, "w", { al: "right" });
    var mx = Math.max(save.x.ball1 || 0, 1); DK.well(14, 113, 170, 8, "#000"); g.fillStyle = DK.grad(g, 14, 0, 184, 0, ["#ff5a8c", "#ffd24a"]); g.fillRect(15, 114, 168 * Math.min(1, o ? gain / mx : 0), 6);
    DK.card(197, 54, 118, 92, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "g2" }); DK.artc("bumpp", 228, 88, 1.33); DK.artc("bumpo", 280, 108, 1.33); 
    DK.card(5, 150, 310, 60, { c: "#191a48", c2: "#0c0c28", line: BLUE, r: 6, key: "g3" });
    [["落としたボール", s ? s.deaths : 0], ["時間", s ? REC.secs(Math.round((s.tl - s.t0) / 1000)) : "-"], ["ハイスコア", save.hi], ["プレイ回数", save.games]].forEach(function (r, k) { var x = 14 + (k & 1) * 152, y = 158 + (k >> 1) * 24; DS.sys(r[0], x, y + 1, 10, "g"); DK.num(r[1], x + 138, y + 1, 1.33, "w", { al: "right" }); });
  }
  DS.dbg = function () { return { ext: EXT.debug() }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789", "AB\u0000\u0000E\u0000G\u0000\u0000\u0000\u0000L\u0000NOP", "\u0000RSTU"], daku: "none" },
    init: function (V) { var d = { play: 0, ball: 0 }, i; for (i = 0; i < 6; i++) { d["d" + i] = 0; d["t" + i] = 0; } for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      var p = pages(); if (!p[tab]) tab = 0; if (tab) DK.put("field", 0, 0, 320, 240, field); p[tab][1](g, V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#04040e", on: "#6a68ff", on2: "#4038c8", off: "#1c1c50", off2: "#101030", inkOn: "#fff", inkOff: "#a8a8e8", line: "#08081c", icons: ["c4", "ball"] });
    },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
