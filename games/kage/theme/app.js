/* 闇の仕事人 KAGE 2画面目 ―― 影の巻物
 *  仕事   … 体力 16 の刃，忍術（B 長押しの雷．体力を 8 使う）の印，飛び道具，無傷の時間で上がる忍びの位
 *  巻物   … やられた・傷を負った・忍術の数，面ごとのやられた数（DS.ext のとき）
 * メモリへの書き込みはしない（読むだけ）．番地は games/kage/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), KEY = "kage_ds", MAXHP = 16, NIN = 8, INK = "#ece0f4", SUB = "#9080b0", RED = "#ff4050", PUR = "#c080ff", GOLD = "#ffd060";
  var save = DS.load(KEY, { deaths: 0, hits: 0, nin: 0, best: 0, heal: 0 }), prev = null, streak0 = Date.now(), resetArm = 0, msg = "", msgT = 0, fake = DS.q.get("streak"), lastRank = 0; if (!save.st) save.st = {};
  var RANK = [[0, "下忍"], [30, "中忍"], [90, "上忍"], [180, "影"], [420, "伝説の影"]];
  function persist() { DS.save(KEY, save); } function streak() { return fake !== null ? +fake : (Date.now() - streak0) / 1000; } function closeStreak() { var s = streak(); if (s > save.best) save.best = Math.floor(s); streak0 = Date.now(); lastRank = 0; } function mmss(s) { s = Math.floor(s); return ((s / 60) | 0) + ":" + ("0" + (s % 60)).slice(-2); }
  function rank(s) { var r = 0; RANK.forEach(function (q, i) { if (s >= q[0]) r = i; }); return r; }
  function update(V, first) {
    if (first) prev = null; EXT.update(V, first);
    if (prev !== null && V.hp <= MAXHP && prev <= MAXHP) {
      var d = prev - V.hp;
      if (d === NIN && V.hp > 0) { save.nin++; msg = "忍術・雷！"; msgT = 40; DK.kick("nin"); DS.buzz(60); persist(); }       // 一度に 8 減って生きている＝忍術
      else if (d > 0) { save.hits++; DK.kick("hit"); DS.buzz(20); closeStreak(); if (V.hp === 0) { save.deaths++; var st = EXT.data.stage; if (st) save.st[st] = (save.st[st] || 0) + 1; msg = "無念…"; msgT = 40; } persist(); }
      else if (d < 0 && prev > 0) { save.heal++; persist(); } else if (d < 0 && prev === 0) streak0 = Date.now();          // 復活
    }
    prev = V.hp; var k = rank(streak()); if (k > lastRank && V.hp > 0) { msg = "位が 上がった！ " + DS.tr(RANK[k][1]); msgT = 40; } lastRank = k;
  }
  // ---- 絵 ----
  function night() {
    DK.put("night", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#0c0818", "#1c1038", "#0a0614"]); g.fillRect(0, 0, w, h); var R = DK.rnd(6), x = 0; while (x < w) { var b = 16 + R() * 28, t = 40 + R() * 110; g.fillStyle = "#130b26"; g.fillRect(x, h - 26 - t, b, t + 26); for (var i = 0; i < 9; i++) if (R() < 0.35) { g.fillStyle = "#6a4a20"; g.fillRect(x + 3 + R() * (b - 8), h - 22 - R() * t, 2, 2.6); } x += b + R() * 6; } });
    var g = DS.g; g.strokeStyle = "rgba(150,130,220,.28)"; g.lineWidth = 0.7; for (var i = 0; i < 46; i++) { var x = (i * 71 + DS.tick * 3) % 340, y = (i * 47 + DS.tick * 11) % 230; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y + 11); g.stroke(); }      // 雨
  }
  function panel(x, y, w, h, hot) { DK.card(x, y, w, h, { c: "#1c1030e8", c2: "#0c0618f0", line: hot ? RED : "#7850b8", lw: 1.3, r: 2, key: "p" + !!hot, flat: true, dull: true }); }
  function star(g, x, y, r, a, on) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = on ? "#c8d0e0" : "#2c2440"; for (var i = 0; i < 4; i++) { g.rotate(1.5708); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.32, -r * 0.3); g.lineTo(-r * 0.32, -r * 0.3); g.fill(); } g.fillRect(-r * 0.33, -r * 0.33, r * 0.66, r * 0.66); g.fillStyle = "#0c0618"; g.beginPath(); g.arc(0, 0, r * 0.17, 0, 6.3); g.fill(); g.restore(); }
  function bolt(g, x, y, s, c) { g.strokeStyle = c; g.lineWidth = 2 * s; g.lineJoin = "miter"; g.beginPath(); g.moveTo(x + 5 * s, y - 16 * s); g.lineTo(x - 5 * s, y); g.lineTo(x + 3 * s, y - 1 * s); g.lineTo(x - 5 * s, y + 16 * s); g.stroke(); }
  function drawMain(V) {
    var g = DS.g, hp = Math.min(V.hp, MAXHP), low = hp <= 4, can = hp > NIN, i, t; night();
    // 左：仕事人
    panel(5, 5, 98, 206, low); g.imageSmoothingEnabled = false; DK.art("hayate", 14, 14, 1.25); g.strokeStyle = "#c080ff"; g.lineWidth = 1; g.strokeRect(14, 14, 80, 80); DK.txt(EXT.data.stage ? "STAGE " + EXT.data.stage : "闇の仕事人", 54, 99, 12, GOLD, "center", "#0c0618"); DK.artb(msgT > 0 && msg.indexOf("雷") >= 0 ? "jump" : ["run", "run2", "run3", "run2"][(DS.tick >> 2) % 4], 54, 190, 2); DS.rect(14, 191, 80, 1.2, "#7850b8"); DS.sys(hp === 0 ? "しずかに 眠れ" : low ? "傷が 深い…" : "音もなく 駆ける", 54, 196, 9, low ? RED : SUB, "center");
    // 体力：16 本の刃
    panel(107, 5, 208, 66, low); DS.sys("体力", 116, 11, 10, SUB); DK.bold(hp, 306, 9, 16, low ? RED : INK, "right"); for (i = 0; i < MAXHP; i++) { var x = 117 + i * 11.6 + (i >= NIN ? 4 : 0), on = i < hp; g.fillStyle = on ? (low ? (DS.tick & 4 ? "#ffb0b0" : RED) : i < NIN ? "#a060f0" : "#e8d8ff") : "#2a2040"; g.beginPath(); g.moveTo(x + 4.5, 28); g.lineTo(x + 9, 38); g.lineTo(x + 7.4, 54); g.lineTo(x + 1.6, 54); g.lineTo(x, 38); g.fill(); g.fillStyle = on ? "#5c3c18" : "#1c1430"; g.fillRect(x + 2.6, 54, 3.8, 9); } g.strokeStyle = GOLD; g.lineWidth = 1; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(211, 24); g.lineTo(211, 66); g.stroke(); g.setLineDash([]);
    // 忍術の印
    panel(107, 75, 128, 74); t = DK.t("nin", 26); g.fillStyle = can ? DK.rad(g, 141, 112, 3, 32, ["rgba(255,220,90,.55)", "rgba(255,180,40,0)"]) : "rgba(0,0,0,0)"; g.fillRect(108, 78, 68, 68); g.strokeStyle = can ? GOLD : "#3c3054"; g.lineWidth = 1.6; g.beginPath(); g.arc(141, 112, 25, 0, 6.3); g.stroke(); g.lineWidth = 0.7; for (i = 0; i < 8; i++) { var a = i * 0.785 + DS.tick / 60; g.beginPath(); g.moveTo(141 + Math.cos(a) * 25, 112 + Math.sin(a) * 25); g.lineTo(141 + Math.cos(a + 2.356) * 25, 112 + Math.sin(a + 2.356) * 25); g.stroke(); } bolt(g, 141, 112, 1.1, can ? (DS.tick % 30 < 3 ? "#fff" : GOLD) : "#4a3c68");
    DK.bold("忍術", 201, 82, 13, can ? GOLD : SUB, "center"); DS.sys(can ? "いつでも" : "気が 足りぬ", 201, 101, 11, can ? INK : SUB, "center"); DK.fitx(can ? "B を ためて放つ" : "刃 9 本から", 200, 119, 8.5, SUB, "center", 60); DK.fitx(can ? "刃を 8 本 つかう" : "", 200, 131, 8.5, SUB, "center", 60);
    // 飛び道具
    panel(239, 75, 76, 74); star(g, 277, 104, 17, V.sub ? DS.tick / 6 : 0, V.sub); DK.bold(V.sub ? "× " + V.sub : "なし", 277, 127, 13, V.sub ? "#c8d0e0" : SUB, "center");
    // 無傷
    var s = streak(), k = rank(s), nx = RANK[k + 1]; panel(107, 153, 208, 58); if (msgT > 0) DK.bold(msg, 211, 172, 18, GOLD, "center"); else { DS.sys("無傷", 116, 159, 10, SUB); DK.bold(mmss(s), 200, 158, 20, "#a0f0c0", "right"); DS.sys("これまで " + mmss(Math.max(save.best, s)), 116, 181, 9, SUB); g.fillStyle = "#2a2040"; g.fillRect(116, 197, 128, 5); g.fillStyle = "#a0f0c0"; g.fillRect(116, 197, 128 * (nx ? (s - RANK[k][0]) / (nx[0] - RANK[k][0]) : 1), 5); DK.stamp(RANK[k][1], 281, 182, 23, k > 2 ? GOLD : RED, -0.12, 14); }
    if (t >= 0) { g.fillStyle = "rgba(255,250,210," + 0.75 * (1 - t) + ")"; g.fillRect(0, 0, 320, 214); if (t < 0.6) for (i = 0; i < 5; i++) bolt(g, 40 + i * 62 + (DS.tick * 13) % 20, 80 + (i & 1) * 50, 4, "#fff8c0"); } t = DK.t("hit", 12); if (t >= 0) { g.fillStyle = "rgba(200,0,20," + 0.4 * (1 - t) + ")"; g.fillRect(0, 0, 320, 214); }
  }
  function drawRecord(V) {
    var g = DS.g, ks = Object.keys(save.st).sort(); night(); DK.card(8, 6, 304, 204, { kind: "paper", c: "#e8d8b0", c2: "#ccb480", line: "#6a4420", r: 1, key: "mk", seed: 14 }); DS.rect(4, 4, 312, 6, "#5c2c14"); DS.rect(4, 206, 312, 6, "#5c2c14"); var I = "#382010"; g.imageSmoothingEnabled = false; DK.art("kaede", 20, 18, 1); DK.bold("影の巻物", 94, 18, 16, "#982018");
    [["たおれた", save.deaths], ["傷を 負った", save.hits], ["傷を いやした", save.heal], ["忍術を 放った", save.nin]].forEach(function (r, i) { var x = 94 + (i & 1) * 108, y = 44 + (i >> 1) * 20; DS.sys(r[0], x, y, 11, I); DK.bold(r[1], x + 98, y - 1, 13, "#982018", "right"); }); DS.sys("いちばん長い 無傷　" + mmss(Math.max(save.best, streak())), 20, 92, 11, I);
    DS.rect(18, 110, 284, 0.8, "#8a6438"); if (DS.ext) { DK.bold("手ごわい面", 20, 116, 11, "#982018"); if (!ks.length) DS.sys("まだ どの面でも たおれていない", 160, 142, 12, I, "center"); ks.slice(0, 8).forEach(function (k, i) { var x = 24 + (i & 3) * 70, y = 134 + (i >> 2) * 24; DK.bold(k, x, y, 14, I); star(g, x + 36, y + 8, 6, 0.4, false); DK.bold(save.st[k], x + 46, y, 13, "#982018"); }); } else { DK.artb("foe", 100, 176, 1.5); DK.artb("slash", 60, 176, 1.5); }
    DK.btn("reset", 206, 182, 96, 21, resetArm > 0 ? "本当に 燃やす？" : "巻物を 燃やす", resetArm > 0, { c: "#7c2418", c2: "#4c1008", z: 10, on: "#ff8a70", on2: "#e05040" }); if (resetArm > 0) resetArm--;
  }
  DS.dbg = function () { return { ext: EXT.debug(), save: save }; };
  DS.start({
    assets: { art: "assets/art.png" }, init: function (V) { var d = { hp: 16, sub: 0 }; for (var k in d) if (!(k in V)) V[k] = d[k]; }, update: update,
    draw: function (g, V) { if (msgT > 0) msgT--; if (tab === 1) drawRecord(V); else { tab = 0; drawMain(V); } DK.tabs(["仕事", "巻物"], tab, { bg: "#06030c", on: "#9048e0", on2: "#5820a0", off: "#2c1c4c", off2: "#1a1030", inkOn: "#fff", inkOff: "#b8a0e0", line: "#0c0618", icons: ["stand", "foe2"] }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "reset") { if (resetArm > 0) { save = { deaths: 0, hits: 0, nin: 0, best: 0, heal: 0, st: {} }; streak0 = Date.now(); persist(); resetArm = 0; } else resetArm = 45; } }
  });
})();
