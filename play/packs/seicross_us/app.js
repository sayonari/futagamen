/* セクロス 2画面目 ―― エアバイクの計器盤（読むだけ．書き込みはしない）
 *  走行 … エネルギーと「あと何秒 走れるか」，1 周 108 目盛りの道のどこにいるか，どこでやられたか
 *  戦績 … 自己ベスト，最近の走り
 * 番地と確かめ方は NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), INK = "#e8ecf4", SUB = "#98a4b8", HOT = "#ff5030", GRN = "#60d838", YEL = "#f8d838", FULL = 192, LAP = 108, eh = [], rate = 0, pe = 0;
  function dg(V, p) { var s = 0; for (var i = 6; i >= 0; i--) s = s * 10 + (V[p + i] < 10 ? V[p + i] : 0); return s; }     // 数字 7 けた，下位から
  var CFG = {
    key: "seicross_ds", stages: 14, word: "区間", finalDeath: true, grace: 20, playing: function (V) { return V.play === 1; }, lives: function (V) { return V.lives; },
    stage: function (V) { return Math.min(14, (V.sect >> 3) + 1); }, score: function (V) { return dg(V, "d"); },      // 距離 8 目盛り（約 17 秒）を 1 区間とする（下画面の決め）
    equip: function (V) { return [["エネルギー", Math.round(V.energy / 1.92) + "%"], ["距離", String(V.sect)]]; },
    update: function (V, P, play) { if (!play) { eh = []; rate = 0; return; } eh.push(V.energy); if (eh.length > 30) eh.shift(); if (eh.length >= 10) rate = eh[0] > eh[eh.length - 1] ? (eh[0] - eh[eh.length - 1]) / ((eh.length - 1) * 0.1) : 0; }      // エネルギーの減り方（直近 3 秒）
  };
  LOG.init(CFG);
  function update(V, first) { if (first) EXT.reset(); if (DS.ext) EXT.update(V); LOG.update(V, first); if (!first && V.play === 1 && V.energy > pe + 6 && pe > 0 && DK.t("dead", 20) < 0) { DK.kick("fill"); DS.buzz(20); } pe = V.energy; }
  // ---- 絵 ----
  function bg() { DK.put("dash", 0, 0, 320, 240, function (g, w, h) { DK.paint.steel(g, w, h, { c: "#8890a0", c2: "#40485a" }); }); }
  function pane(x, y, w, h, k) { DK.card(x, y, w, h, { c: "#0c1420", c2: "#04080e", line: "#20242c", lw: 2, r: 5, key: "p" + (k || ""), dull: true }); var g = DS.g; [[x + 5, y + 5], [x + w - 5, y + 5], [x + 5, y + h - 5], [x + w - 5, y + h - 5]].forEach(function (q) { g.fillStyle = "#59647a"; g.beginPath(); g.arc(q[0], q[1], 1.5, 0, 6.3); g.fill(); }); }
  function gauge(V, p) {      // 半円のエネルギー計
    var g = DS.g, e = p ? V.energy : 0, f = Math.min(1, e / FULL), low = p && e < 48, cx = 82, cy = 178, R = 56, i, sec = rate > 0 ? e / rate : 0, t = DK.t("fill", 16); pane(5, 100, 154, 111, "g"); DS.sys("エネルギー", 14, 104, 9, SUB);
    for (i = 0; i < 24; i++) { var a = 3.14159 * (1 + i / 23), on = i / 23 <= f && p, c = i < 6 ? HOT : i < 12 ? YEL : GRN; g.strokeStyle = on ? (low && DS.tick & 4 ? "#fff" : t >= 0 ? "#fff" : c) : "#223044"; g.lineWidth = 5.4; g.beginPath(); g.arc(cx, cy, R, a - 0.052, a + 0.052); g.lineWidth = 13; g.stroke(); }
    var b = 3.14159 * (1 + f) + (p ? Math.sin(DS.tick * 1.7) * 0.012 : 0); g.save(); g.translate(cx, cy); g.rotate(b); g.fillStyle = "#ff6040"; g.beginPath(); g.moveTo(0, -3.4); g.lineTo(48, 0); g.lineTo(0, 3.4); g.fill(); g.restore(); g.fillStyle = DK.rad(g, cx - 2, cy - 2, 1, 9, ["#e0e6f0", "#505a6c"]); g.beginPath(); g.arc(cx, cy, 8, 0, 6.3); g.fill(); DS.sys("E", 24, 180, 10, HOT, "center"); DS.sys("F", 140, 180, 10, GRN, "center");
    if (!p) DS.sys("エンジン 停止中", cx, 190, 11, SUB, "center"); else if (rate > 0) { DS.sys("あと", 48, 193, 10, SUB, "right"); DK.num(sec.toFixed(0), cx, 188, 2, low ? HOT : INK, { al: "center" }); DS.sys("秒 走れる", 104, 193, 10, SUB); } else DS.sys("満タン 快調！", cx, 191, 12, GRN, "center"); if (low) DK.tag("燃料切れ 注意！", 40, 118, { z: 10, bg: "#c02010" });
  }
  function course(V, p) {      // 道：1 周 108 目盛りを 3 列で走る
    var g = DS.g, ext = DS.ext, cyc = ext ? EXT.stage(V) : 0, d = p ? (ext && EXT.debug().state.distance ? EXT.debug().state.distance / 256 : V.sect) : 0, i, k; pane(163, 100, 152, 111, "c"); DS.sys(ext ? (cyc > 2 ? "3 周目から先" : cyc + " 周目") : "1 周の道のり", 172, 104, 10, SUB); DK.bold("のこり " + Math.max(0, LAP - Math.floor(d)), 306, 103, 11, YEL, "right");
    function at(m) { var r = Math.min(2, Math.floor(m / 36)), q = (m - r * 36) / 36; return [r & 1 ? 288 - q * 98 : 190 + q * 98, 130 + r * 30]; }
    function path() { g.beginPath(); g.moveTo(190, 130); g.lineTo(288, 130); g.arc(288, 145, 15, -1.57, 1.57); g.lineTo(190, 160); g.arc(190, 175, 15, -1.57, 1.57, true); g.lineTo(288, 190); }
    g.save(); g.beginPath(); g.rect(165, 116, 148, 92); g.clip(); g.lineCap = "round"; g.strokeStyle = "#a86018"; g.lineWidth = 15; path(); g.stroke(); g.strokeStyle = "#0c2c10"; g.lineWidth = 11; path(); g.stroke(); g.strokeStyle = "#2c6830"; g.lineWidth = 0.8; g.setLineDash([3, 4]); path(); g.stroke(); g.setLineDash([]); g.lineCap = "butt"; g.restore();
    [[200, 145], [262, 175], [244, 145]].forEach(function (q, j) { DK.artb("tree", q[0], q[1] + 8, 0.55); }); for (i = 0; i < 4; i++) for (k = 0; k < 2; k++) DS.rect(286 + k * 4, 184 + i * 3, 4, 3, i + k & 1 ? "#fff" : "#111");
    for (i = 1; i <= 14; i++) { var n = LOG.save.sdeaths[i]; if (n) { var q = at(Math.min(107, i * 8 - 4)); DK.artc("boom2", q[0], q[1], 0.9); if (n > 1) DS.sys(n, q[0] + 6, q[1] - 9, 8, "#fff"); } } var P = at(Math.min(107.9, d)), back = d >= 36 && d < 72; if (p || !LOG.save.total) DK.sticker("bike", P[0], P[1] - 4 + (DS.tick & 2 ? 0.6 : 0), 0.85, { edge: 1.2, flip: back });
  }
  function road(V, p) {      // 上の窓：走っている景色
    var g = DS.g, T = DS.tick, sp = p ? 7 : 1.2, i, x, by = 58 + Math.sin(T / 11) * 6; pane(5, 5, 310, 91, "r"); g.save(); g.beginPath(); g.rect(8, 8, 304, 85); g.clip(); g.fillStyle = "#000"; g.fillRect(8, 8, 304, 85); g.strokeStyle = "#0c5010"; g.lineWidth = 0.8; for (i = 0; i < 8; i++) { g.beginPath(); g.moveTo(8, 22 + i * 9); g.lineTo(312, 22 + i * 9); g.stroke(); } for (i = -1; i < 10; i++) { x = 340 - (T * sp + i * 40) % 400 + 20; g.beginPath(); g.moveTo(x + 14, 22); g.lineTo(x - 14, 82); g.stroke(); }
    for (i = -1; i < 4; i++) { x = 8 + i * 128 - (T * sp) % 128; DK.art("wall", x, 6, 1); DK.art("wall", x, 80, 1); } x = 360 - (T * sp + 90) % 460; DK.art("leaf", x, 24, 1); x = 360 - (T * sp + 320) % 460; DK.artb("tree", x, 74, 1.1);
    if (p) { x = 330 - (T * 3) % 420; DK.artc(T & 4 ? "man" : "man2", x + 40, 74, 1); DK.artb((T / 140 | 0) & 1 ? "foe" : "foe2", 236 + Math.sin(T / 17) * 40, 70 + Math.sin(T / 9) * 8, 1.33); }
    if (p) { g.fillStyle = DK.grad(g, 60, 0, 88, 0, ["rgba(80,120,255,0)", "#80c8ff"]); g.beginPath(); g.moveTo(88, by - 2); g.lineTo(64 - (T & 3) * 5, by + 3); g.lineTo(88, by + 7); g.fill(); } DK.artc("bike", 106, by, 2); if (p) for (i = 0; i < 3; i++) DS.rect(136 + (T * 16 + i * 60) % 180, by - 3, 8, 1.6, "#fff"); var t = DK.t("dead", 22); if (t >= 0) DK.artc("boom", 106, by, 1.6 + t * 1.6, { a: 1 - t * 0.7 }); t = DK.t("fill", 20); if (t >= 0) DK.txt("エネルギー 回復！", 160, 40, 18, "#fff", "center", "#187018"); if (!p) DK.txt("発進 準備よし", 214, 44, 17, YEL, "center", "#000"); g.restore();
    DS.rect(10, 10, 112, 15, "#000c"); DK.num(p ? CFG.score(V) : 0, 118, 13, 1.33, INK, { al: "right" }); var hi = dg(V, "t"); DS.sys("得点", 14, 12, 10, SUB); DS.rect(188, 10, 122, 15, "#000c"); DS.sys("TOP", 192, 12, 10, SUB); DK.num(hi, 306, 13, 1.33, p && CFG.score(V) >= hi && hi ? YEL : INK, { al: "right" });
    DS.rect(10, 78, 74, 13, "#000c"); if (p) { for (i = 0; i < Math.min(V.lives, 3); i++) DK.artc("bike", 24 + i * 22, 84, 0.75); if (!V.lives) DS.sys("最後の 1 台！", 47, 79, 10, HOT, "center"); }
  }
  function drawRide(V) { var p = LOG.play(V); bg(); road(V, p); gauge(V, p); course(V, p); }
  function drawLog() { bg(); LOG.page({ card: pane, ink: INK, sub: SUB, hot: HOT, acc: YEL, icon: "boom2", runs: "最近の 走り", gear: "やられる直前", clean: "まだ 一度も やられていない" }); }
  DS.dbg = function () { return { ext: EXT.debug(), log: LOG.dbg(), rate: rate }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" }, init: function (V) { ["play", "lives", "energy", "sect", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "t0", "t1", "t2", "t3", "t4", "t5", "t6"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { if (tab === 1) drawLog(); else { tab = 0; drawRide(V); } DK.tabs(["走行", "戦績"], tab, { bg: "#181c24", on: "#d08020", on2: "#8c4c0c", off: "#46506a", off2: "#282e40", inkOn: "#fff", inkOff: "#b0bcd4", line: "#10131a", icons: ["bike", "boom2"], z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else LOG.tap(id); }
  });
})();
