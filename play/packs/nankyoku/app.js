/* けっきょく南極大冒険 2画面目 ―― ペンギンの旅の地図
 *  旅の地図 … ゲームに出てくる南極の地図の上を，ペンギンが本当に進んでいく．つぎの基地，のこり距離と時間，まにあうか，取った魚と旗
 *  きろく   … 記録帳／ 基地 … 10 の基地ごとの記録
 * 読むだけ（書き込みなし）．番地は games/nankyoku/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), NB = 10, INK = "#14386c", RED = "#d8402c";
  var save = REC.init({ key: "nankyoku_ds", stages: null, offWait: 40 });
  var prevScore = -1, hist = [], lenNow = 0, lenStage = -1;
  // 基地の名前（着いたときにゲームに出る国の名）と，地図の上の道すじ（地図の点の位置．0＝日本の基地から出発）
  var BASE = ["オーストラリア", "フランス", "オーストラリア", "ニュージーランド", "南極点", "アメリカ", "アルゼンチン", "アメリカ", "イギリス", "日本"];
  var ROUTE = [[[126, 25], [129, 25], [129, 49], [137, 49], [137, 54]], [[137, 54], [137, 78]], [[137, 78], [129, 79], [129, 94]], [[129, 94], [105, 95], [105, 86]], [[105, 86], [105, 65], [97, 65], [97, 57]], [[97, 57], [79, 57], [78, 73]], [[78, 73], [65, 73], [65, 57]], [[65, 57], [65, 41], [81, 41], [81, 33]], [[81, 33], [81, 25]], [[81, 25], [81, 17], [113, 17], [113, 25], [126, 25]]];
  DK.hl = "#c8e4ff"; DK.idle = function (x, y) { penguin(DS.g, x - 34, y, 1.33); DK.artb("seal", x + 30, y, 1.33); };
  DK.skin({ colors: { w: INK, y: "#1c60c8", g: "#7088a8", c: "#1c60c8", r: RED, n: "#1c8c58" }, frame: function (x, y, w, h) { DK.card(x, y, w, h, { c: "#ffffff", c2: "#e4f0fa", line: "#8cb8e0", r: 6, key: "f" }); } });

  function bcd(b) { return (b >> 4) * 10 + (b & 15); }
  function score(V) { return DS.ext ? EXT.score(V) : bcd(V.s2) * 10000 + bcd(V.s1) * 100 + bcd(V.s0); }
  function time(V) { return (V.t2 & 15) * 100 + (V.t1 & 15) * 10 + (V.t0 & 15); }
  function rest(V) { return (V.r3 & 15) * 1000 + (V.r2 & 15) * 100 + (V.r1 & 15) * 10 + (V.r0 & 15); }
  function on(V) { return V.mode === 5 || V.mode === 8 || V.mode === 7 || (V.mode === 4 && !!REC.sess && prevScore > 0); }   // 5＝走っている，8・4＝基地に着いたあと，7＝時間切れ（デモは 4→2）
  function leg(V) { return ((DS.ext && V.xBase !== undefined ? V.xBase : bcd(V.stage) - 1) % NB + NB) % NB; }
  function pages() { return [["旅の地図", drawMap], ["きろく", function () { REC.drawSummary([]); }], ["基地", function (g, V) { REC.drawStages("基地までの記録", on(V) ? V.stage : undefined); }]]; }
  function update(V, first) {
    if (first) EXT.reset();
    if (DS.ext) { var e = EXT.update(V); if (e && on(V)) { DK.kick(e); DS.buzz(20); if (e === "fish") REC.add("fish"); else REC.add("flag"); } }
    var o = on(V), sc = score(V), s, st = bcd(V.stage);
    REC.feed({ on: o, score: sc, order: V.stage, stage: V.stage, name: "STAGE " + st, dead: o && V.mode === 7 });
    s = REC.sess;
    if (o && s && V.mode === 5) {
      var d = sc - prevScore, r = rest(V), t = time(V);
      if (prevScore >= 0 && d > 0) { s.x.last = d; s.x.lastT = 20; DK.kick("gain"); }
      if (lenStage !== V.stage) { lenStage = V.stage; lenNow = r; hist = []; }
      if (r > lenNow) lenNow = r;
      if (lenNow > (save.x["len" + V.stage] || 0)) REC.max("len" + V.stage, lenNow);
      hist.push([t, r]); if (hist.length > 60) hist.shift();
    }
    prevScore = o ? sc : -1;
  }
  function pace() {                               // 直近の「時間 1 あたりに進んだ km」
    if (hist.length < 20) return 0;
    var a = hist[0], b = hist[hist.length - 1], dt = a[0] - b[0], dr = a[1] - b[1];
    return dt > 0 && dr >= 0 ? dr / dt : 0;
  }
  // ---- 絵 ----
  function snow(g, w, h) {
    g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#2c9cc8", "#7cd4e8", "#d8f4fa", "#ffffff"]); g.fillRect(0, 0, w, h);
    var R = DK.rnd(8), i; g.fillStyle = "#ffffff"; g.globalAlpha = 0.8; for (i = 0; i < 26; i++) { var x = i * 14 - 10, y = 178 + R() * 8, q = 8 + R() * 16; g.beginPath(); g.moveTo(x, 214); g.lineTo(x + q * 0.6, y); g.lineTo(x + q, y + 5); g.lineTo(x + q * 1.7, 214); g.fill(); }
    g.fillStyle = "#b8dcf0"; for (i = 0; i < 40; i++) g.fillRect(R() * w, 196 + R() * 18, 8 + R() * 20, 0.6); g.fillStyle = "#fff"; for (i = 0; i < 80; i++) { g.beginPath(); g.arc(R() * w, R() * 190, 0.5 + R() * 1.1, 0, 6.3); g.fill(); } g.globalAlpha = 1;
  }
  function penguin(g, x, by, s, n) { var z = DK.size(n || "front"); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(x, by - z[1] * s * 0.4, 8 * s, 9 * s, 0, 0, 6.3); g.fill(); g.beginPath(); g.ellipse(x, by - z[1] * s * 0.82, 5 * s, 4 * s, 0, 0, 6.3); g.fill(); DK.artb(n || "front", x, by, s); }
  function along(p, f) { var L = 0, i, a, b, d; for (i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); L *= f; for (i = 1; i < p.length; i++) { a = p[i - 1]; b = p[i]; d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L <= d) return [a[0] + (b[0] - a[0]) * L / d, a[1] + (b[1] - a[1]) * L / d, i]; L -= d; } return [p[p.length - 1][0], p[p.length - 1][1], p.length - 1]; }

  function drawMap(g, V) {
    var o = on(V), s = REC.sess, run = o && V.mode === 5, r = rest(V), t = time(V), i, j, k = leg(V), len = Math.max(save.x["len" + V.stage] || 0, lenNow, 1);
    var arrived = o && (V.mode === 8 || V.mode === 4), f = !o ? 0 : arrived ? 1 : Math.max(0, Math.min(1, (len - r) / len)), X = 11, Y = 14, S = 5 / 3, ox = 27, oy = 7;
    DK.put("snow", 0, 0, 320, 240, snow);
    // 壁の地図（ゲームに出てくる掛け軸ふうの地図）
    g.fillStyle = "#0b2c50"; g.globalAlpha = 0.25; g.fillRect(9, 12, 218, 170); g.globalAlpha = 1;
    DS.rect(6, 5, 222, 6, "#e06a58"); DS.rect(6, 5, 222, 1.5, "#ffb0a0"); DS.rect(6, 171, 222, 6, "#e06a58"); DS.rect(6, 171, 222, 1.5, "#ffb0a0"); DS.rect(9, 11, 216, 160, "#e4e594");
    g.save(); g.beginPath(); g.rect(X + 1, Y, 210, 154); g.clip(); DS.rect(X, Y, 212, 154, "#4240ff"); DK.art("map", X + 1 - ox * S, Y - oy * S, S);
    var px = function (p) { return [X + 1 + (p[0] + 0.5 - ox) * S, Y + (p[1] + 0.5 - oy) * S]; };
    if (o) {
      g.lineJoin = "round"; g.lineCap = "round";
      for (i = 0; i <= k; i++) { var P = ROUTE[i], e = i < k ? null : along(P, f), pts = P.slice(0, e ? e[2] : P.length); if (e) pts.push(e); g.beginPath(); pts.forEach(function (q, n) { var a = px(q); if (n) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.strokeStyle = "#fff"; g.lineWidth = 5; g.stroke(); g.strokeStyle = RED; g.lineWidth = 2.6; g.stroke(); }
    }
    for (i = 0; i < NB; i++) {        // 基地：着いた所に小旗が立つ
      var b = px(ROUTE[i][ROUTE[i].length - 1]), done = o && (i < k || (i === k && arrived)), goal = o && i === k && !arrived;
      if (goal) { g.strokeStyle = "#ffb020"; g.lineWidth = 2; g.beginPath(); g.arc(b[0], b[1], 7 + 4 * DK.pulse(18), 0, 6.3); g.stroke(); }
      g.fillStyle = "#fff"; g.beginPath(); g.arc(b[0], b[1], 4.6, 0, 6.3); g.fill(); g.fillStyle = done ? RED : goal ? "#ffb020" : "#14386c"; g.beginPath(); g.arc(b[0], b[1], 3.2, 0, 6.3); g.fill();
      if (done) { g.strokeStyle = "#14386c"; g.lineWidth = 1; g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0], b[1] - 13); g.stroke(); g.fillStyle = RED; var wv = Math.sin(DS.tick / 5 + i); g.beginPath(); g.moveTo(b[0], b[1] - 13); g.quadraticCurveTo(b[0] + 5, b[1] - 13 + wv * 1.5, b[0] + 9, b[1] - 10); g.lineTo(b[0], b[1] - 7); g.fill(); }
    }
    if (o) { var me = along(ROUTE[k], f), m = px(me), hop = run ? Math.abs(Math.sin(DS.tick / 3)) * 3 : 0; g.fillStyle = "#14386c50"; g.beginPath(); g.ellipse(m[0], m[1] + 1, 8, 3, 0, 0, 6.3); g.fill(); DK.sticker(arrived ? "front2" : run && (DS.tick >> 2) & 1 ? "pen1" : "pen2", m[0], m[1] - 10 - hop, 0.8, { edge: 1.6, color: "#fff" }); if (arrived) penguin(g, m[0], m[1], 0.8, "front2"); }
    else { DS.rect(X, Y + 58, 212, 34, "rgba(10,30,90,.8)"); DK.bold("南極 ひとまわりの旅へ", X + 106, Y + 63, 13, "#fff", "center"); DS.sys("スタートを おしてね", X + 106, Y + 79, 9, "#bfe4ff", "center"); }
    g.restore();
    // 右：つぎの基地
    DK.card(233, 5, 82, 172, { c: "#ffffff", c2: "#e4f0fa", line: "#8cb8e0", r: 6, key: "r" }); var RX = 308;
    DS.sys(arrived ? "とうちゃく！" : "つぎの基地", 240, 9, 9, arrived ? RED : "#7088a8"); DK.fitx(o ? BASE[k] : "-", 274, 21, 13, INK, "center", 70, true);
    DS.rect(240, 38, 68, 0.7, "#8cb8e0"); DS.sys("のこり", 240, 41, 9, "#7088a8"); DK.num(!o ? "----" : arrived ? 0 : r, 294, 52, 2, o ? INK : "g", { al: "right" }); DS.sys("km", 307, 59, 8, INK, "right");
    DS.sys("時間", 240, 73, 9, "#7088a8"); var tl = o && t <= 10; DK.num(o ? t : "---", 294, 84, 2, tl ? (DS.tick & 4 ? RED : "#ff9020") : INK, { al: "right" });
    var pc = pace(), need = o && t > 0 ? r / t : 0, late = run && pc > 0 && pc < need; DS.rect(240, 104, 68, 0.7, "#8cb8e0");
    if (V.mode === 7 && o) { DK.artb("sad", 274, 150, 1); DK.bold("時間ぎれ…", 274, 108, 11, RED, "center"); }
    else if (late) { DK.artb("jump", 274, 150 + (DS.tick & 2), 0.8); DK.bold("いそげ！", 274, 109, 12, RED, "center"); }
    else if (arrived) { penguin(g, 274, 151 - Math.abs(Math.sin(DS.tick / 4)) * 5, 1, "front2"); DK.bold("やったね！", 274, 108, 11, "#1c60c8", "center"); }
    else { penguin(g, 274, 151, 1); DK.bold(run && pc > 0 ? "まにあいそう" : "よーい…", 274, 108, 10, "#1c60c8", "center"); }
    DS.sys("速さ", 240, 153, 8, "#7088a8"); for (i = 0; i < 9; i++) { var l = o && V.speed >= 4 + i * 4; g.fillStyle = l ? ["#58c8f0", "#38a0e8", "#2070d8"][i / 3 | 0] : "#d0dfee"; g.fillRect(240 + i * 7.6, 172 - 3 - i, 6, 3 + i); }
    // 下：魚と旗
    DK.card(5, 181, 222, 30, { c: "#ffffff", c2: "#e4f0fa", line: "#8cb8e0", r: 6, key: "b" }); DK.card(233, 181, 82, 30, { c: "#ffffff", c2: "#e4f0fa", line: "#8cb8e0", r: 6, key: "b2" });
    if (DS.ext) {
      var S2 = EXT.debug().state; bag("fish", 12, S2.fish || 0, "ひき"); bag("flag", 120, S2.flags || 0, "本");
    } else { DS.sys("この区間", 13, 186, 9, "#7088a8"); DK.well(60, 189, 158, 12, "#c4d8ec", 6); g.fillStyle = RED; DK.rr(g, 61, 190, Math.max(8, 156 * f), 10, 5); g.fill(); DK.artc("pen", 64 + 150 * f, 192, 0.67); }
    DS.sys("得点", 240, 184, 8, "#7088a8"); DK.num(score(V), 308, 196, 1.33, INK, { al: "right" });
    var gt = DK.t("gain", 22); if (gt >= 0 && s) DK.txt("+" + s.x.last, 308, 176 - gt * 12, 13, "#ff7a18", "right", "#fff");
    function bag(n, x, c, u) { var tt = DK.t(n, 20), y = 196 - (tt >= 0 ? Math.abs(Math.sin(tt * 9.4)) * 9 : 0), q = Math.min(c, 5); if (!c) DK.artc(n, x + 14, 196, n === "flag" ? 0.8 : 1, { sil: "#c4d8ec" }); for (j = 0; j < q; j++) DK.artc(n, x + 14 + j * 8, y, n === "flag" ? 0.67 : 1); DK.num(c, x + 88 - DS.sysW(u, 9), 191, 1.33, INK, { al: "right" }); DS.sys(u, x + 90, 193, 9, "#7088a8", "right"); if (tt >= 0) DK.glint(x + 30, y - 6, 9 * (1 - tt), "#ffb020"); }
  }
  DS.dbg = function () { return { ext: EXT.debug() }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" },
    font: { rows: ["0123456789", "\u0000ABCDEFGHIJKLMNO", "P\u0000RSTUVW\u0000YZ"], daku: "none" },
    init: function (V) { var d = { mode: 0, stage: 1, s0: 0, s1: 0, s2: 0, t0: 0, t1: 0, t2: 0, r0: 0, r1: 0, r2: 0, r3: 0, speed: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; },
    update: update,
    draw: function (g, V) {
      var p = pages(); if (!p[tab]) tab = 0; if (tab) DK.put("snow", 0, 0, 320, 240, snow); p[tab][1](g, V);
      DK.tabs(p.map(function (q) { return q[0]; }), tab, { bg: "#dff0fa", on: "#2c70d8", on2: "#1c50b0", off: "#ffffff", off2: "#d4e8f6", inkOn: "#fff", inkOff: INK, line: "#8cb8e0", icons: ["front2", "fish", "flag"] });
    },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else REC.tap(id); }
  });
})();
