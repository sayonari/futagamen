/* イメージファイト 2画面目 ―― 訓練機の操縦盤（書き込み：スピードの切り替えだけ．番地 $0400）
 *  編隊 … 自機に付いているポッド（青＝まっすぐ撃つ，赤＝動いた向きで撃つ向きが変わる）を本物の絵で．スピードのレバー（さわると切り替わる）
 *  戦績 … 自己ベスト，最近の出撃，どの面でやられたか
 * 番地と確かめ方は NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), msg = "", msgT = -99, HOLO = "#70f0ff", INK = "#d8f4ff", SUB = "#7098b0", HOT = "#ff5848";
  var CFG = {
    key: "imagefight_ds", stages: 8, word: "STAGE", finalDeath: true,
    // プレイ中の印になる番地は見つけられなかった．デモでなく，残機が 1 以上か，$1F が 1 面のプレイ中の値（89）のときをプレイ中とみなす（NOTES.md）
    playing: function (V) { return V.demo === 0 && (V.lives > 0 || V.m1f === 89) && V.lives < 10; },
    lives: function (V) { return V.lives; }, stage: function (V) { return DS.ext ? (V.xStage || 0) + 1 : 1; }, score: function (V) { return DS.ext ? EXT.score(V) : 0; },
    equip: function (V) { var p = DS.ext ? EXT.debug().state.pods || [] : []; return [["スピード", String((V.speed & 3) + 1)], ["青ポッド", p.filter(function (q) { return q.color === "青"; }).length], ["赤ポッド", p.filter(function (q) { return q.color === "赤"; }).length]]; }
  };
  LOG.init(CFG);
  function say(s) { msg = s; msgT = DS.tick; }
  function update(V, first) { if (first) EXT.reset(); if (DS.ext && EXT.update(V) && !first) { DK.kick("dock"); DS.buzz(25); } LOG.update(V, first); }
  // ---- 盤面 ----
  function panel(g, w, h) {
    DK.paint.steel(g, w, h, { c: "#5c6a80", c2: "#262e3c" }); g.strokeStyle = "#141a24"; g.lineWidth = 1.2; [[0, 34, 320, 34], [212, 34, 212, 214]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
    var s; for (s = 0; s < 9; s++) { g.fillStyle = s & 1 ? "#e8b020" : "#181c24"; g.save(); g.beginPath(); g.rect(4, 206, 204, 5); g.clip(); g.beginPath(); g.moveTo(s * 24, 211); g.lineTo(s * 24 + 6, 206); g.lineTo(s * 24 + 30, 206); g.lineTo(s * 24 + 24, 211); g.fill(); g.restore(); }
    [[5, 5], [315, 5], [5, 30], [315, 30], [216, 39], [315, 39], [216, 209], [315, 209]].forEach(function (p) { g.fillStyle = "#10141c"; g.beginPath(); g.arc(p[0], p[1], 2.4, 0, 6.3); g.fill(); g.fillStyle = "#a8b4c4"; g.beginPath(); g.arc(p[0] - 0.3, p[1] - 0.4, 1.7, 0, 6.3); g.fill(); g.strokeStyle = "#404a58"; g.lineWidth = 0.7; g.beginPath(); g.moveTo(p[0] - 1.4, p[1] - 0.4); g.lineTo(p[0] + 1, p[1] - 0.4); g.stroke(); });
  }
  function scr(x, y, w, h, k) { DK.card(x, y, w, h, { c: "#061820", c2: "#020a10", line: "#0c1016", lw: 2, r: 5, key: "scr" + k, more: function (g) { g.fillStyle = "#70f0ff"; for (var i = 2; i < h; i += 2) { g.globalAlpha = 0.05; g.fillRect(0, i, w, 0.7); } g.globalAlpha = 0.12; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(4, 3); g.lineTo(w * 0.45, 3); g.lineTo(w * 0.25, h - 3); g.lineTo(4, h - 3); g.fill(); g.globalAlpha = 1; } }); }
  function lamp(x, y, on, c) { var g = DS.g; g.fillStyle = "#0a0e14"; g.beginPath(); g.arc(x, y, 5, 0, 6.3); g.fill(); g.fillStyle = on ? DK.rad(g, x - 1, y - 1.5, 0.4, 5, ["#fff", c]) : "#28303c"; g.beginPath(); g.arc(x, y, 3.8, 0, 6.3); g.fill(); if (on) { g.globalAlpha = 0.35; g.fillStyle = c; g.beginPath(); g.arc(x, y, 8, 0, 6.3); g.fill(); g.globalAlpha = 1; } }
  function drawBay(g, V) {
    var o = LOG.play(V), S = EXT.debug().state, pods = DS.ext && o ? S.pods || [] : [], i, n = V.speed & 3, t; DK.put("panel", 0, 0, 320, 240, panel);
    // 上：面・得点・残機
    scr(12, 7, 92, 21, "a"); DK.bold(!o ? "待機中" : DS.ext && S.stage === "補習" ? "補習！" : DS.ext ? "STAGE " + S.stage : "訓練中", 58, 11, 12, o ? "#ffe070" : SUB, "center");
    scr(108, 7, 104, 21, "b"); if (DS.ext) DK.num(o ? S.score : 0, 206, 12, 1.33, HOLO, { al: "right" }); else DS.sys("OF-1 発進よし", 160, 12, 10, o ? HOLO : SUB, "center");
    scr(216, 7, 92, 21, "c"); DS.sys("控え", 222, 12, 9, SUB); for (i = 0; i < Math.min(o ? V.lives : 0, 3); i++) DK.artc("ship", 258 + i * 18, 17, 1); if (o && !V.lives) DK.bold("ラスト", 300, 11, 11, HOT, "right"); if (o && V.lives > 3) DS.sys("+", 306, 12, 9, INK, "right");
    // 左：立体映像の自機
    scr(6, 40, 200, 162, "h"); g.save(); g.beginPath(); g.rect(8, 42, 196, 158); g.clip(); var cx = 106, cy = 118;
    g.strokeStyle = HOLO; for (i = 0; i < 9; i++) { var yy = ((i * 22 + DS.tick * (1 + n * 1.6)) % 198) + 24; g.globalAlpha = 0.16; g.lineWidth = 0.8; g.beginPath(); g.moveTo(8, yy); g.lineTo(204, yy); g.stroke(); } for (i = -4; i <= 4; i++) { g.globalAlpha = 0.12; g.beginPath(); g.moveTo(cx + i * 10, 42); g.lineTo(cx + i * 38, 202); g.stroke(); } g.globalAlpha = 1;
    for (i = 0; i < 16; i++) { var sp = (i * 53 % 190), sy = 42 + (i * 37 + DS.tick * (2 + n * 3) * (1 + i % 3 * 0.5)) % 160; g.fillStyle = "#b8f4ff"; g.globalAlpha = 0.6; g.fillRect(10 + sp, sy, 0.8, 2 + n * 3); } g.globalAlpha = 1;
    // 噴射：段が上がるほど長い
    var fl = (o ? 14 + n * 12 : 5) * (0.8 + 0.2 * DK.pulse(5)); g.fillStyle = DK.grad(g, 0, cy + 28, 0, cy + 28 + fl, ["#fff", "#60d8ff", "rgba(40,100,255,0)"]); g.beginPath(); g.moveTo(cx - 8, cy + 28); g.lineTo(cx + 8, cy + 28); g.lineTo(cx, cy + 30 + fl); g.fill();
    if (!DK.artc("ship", cx, cy, 4, o ? {} : { a: 0.5 })) { g.fillStyle = "#c9e0f4"; g.beginPath(); g.moveTo(cx, cy - 30); g.lineTo(cx + 24, cy + 28); g.lineTo(cx - 24, cy + 28); g.fill(); }
    var pos = [[cx - 56, cy + 6], [cx + 56, cy + 6], [cx, cy + 62]]; t = DK.t("dock", 18);
    for (i = 0; i < 3; i++) {
      var p = pods.filter(function (q) { return q.slot === i; })[0], x = pos[i][0], y = pos[i][1], c = p && p.color === "赤" ? "#ff6050" : "#58b8ff";
      if (!p && !DS.ext) continue;
      if (!p) { g.strokeStyle = HOLO; g.globalAlpha = 0.35; g.setLineDash([3, 3]); g.lineWidth = 1; g.strokeRect(x - 13, y - 13, 26, 26); g.setLineDash([]); g.globalAlpha = 1; continue; }
      g.strokeStyle = c; g.lineWidth = 1.5; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(cx, cy + (i === 2 ? 26 : 6)); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1;
      if (p.color === "赤") { var a = DS.tick / 7; g.strokeStyle = "#ff9080"; g.lineWidth = 1; g.beginPath(); g.arc(x, y, 18, a, a + 1.6); g.stroke(); g.beginPath(); g.arc(x, y, 18, a + 3.14, a + 4.7); g.stroke(); } else { var by = y - 20 - (DS.tick * 5) % 60; DS.rect(x - 1, by, 2, 8, "#b8e4ff"); }
      DK.artc(p.color === "赤" ? "podr" : "podb", x, y, 2.67); if (t >= 0) { g.strokeStyle = "rgba(255,255,255," + (1 - t) + ")"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10 + t * 30, 0, 6.3); g.stroke(); }
    }
    g.restore();
    var r = pods.filter(function (q) { return q.color === "赤"; }).length, b = pods.length - r, tx = !o ? "発進を 待っている" : !DS.ext ? "スピードは 右のレバーで" : t >= 0 ? "ポッド 合体！" : !pods.length ? "ポッドを 拾って 合体せよ" : pods.length === 3 ? "フル装備！" : "あと " + (3 - pods.length) + " つ 付けられる"; DK.bold(tx, 106, 46, 11, HOLO, "center");
    if (b) { DS.sys("青 " + b + "　まっすぐ撃つ", 14, 186, 9, "#80ccff"); } if (r) DS.sys("赤 " + r + "　向きが変わる", 198, 186, 9, "#ff9088", "right");
    // 右：スピードのレバー
    DK.bold("スピード", 266, 40, 11, "#fff", "center"); DK.well(232, 56, 14, 144, "#0a0e14", 6);
    for (i = 0; i < 4; i++) { var ly = 182 - i * 38, on = o && n === i; DK.btn("sp:" + i, 254, ly - 15, 54, 31, "", on, { c: "#3c485c", c2: "#222a38", on: "#ffb030", on2: "#d06010", line: "#0c1016" }); lamp(264, ly, on, "#ff7030"); DK.num(i + 1, 292, ly - 8, 2, on ? "#3a1000" : INK, { al: "center" }); g.fillStyle = "#a8b4c4"; g.fillRect(247, ly - 0.5, 5, 1); }
    var kn = LOG.kn === undefined ? n : LOG.kn; LOG.kn = kn + (n - kn) * 0.4; var ky = 182 - LOG.kn * 38; g.fillStyle = "#0008"; g.fillRect(226, ky - 5, 28, 15); g.fillStyle = DK.grad(g, 0, ky - 9, 0, ky + 9, ["#ff8060", "#c02010", "#700c04"]); DK.rr(g, 224, ky - 9, 29, 17, 5); g.fill(); g.fillStyle = "#ffffff60"; g.fillRect(227, ky - 7, 23, 2);
    if (DS.tick - msgT < 34) DK.tag(msg, 50, 60, { z: 11, w: 112, bg: "#c03018" });
    t = DK.t("dead", 30); if (t >= 0) { g.save(); DK.artc("boom", 106, 118, 3 + t * 5, { a: 1 - t }); g.restore(); }
  }
  DS.dbg = function () { var d = LOG.dbg(); d.msg = msg; d.ext = EXT.debug(); return d; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    init: function (V) { var d = { lives: 0, speed: 0, demo: 0, m1f: 180 }; for (var k in d) if (!(k in V)) V[k] = d[k]; }, update: update,
    draw: function (g, V) {
      if (tab === 1) { DK.put("panel2", 0, 0, 320, 240, function (q, w, h) { DK.paint.steel(q, w, h, { c: "#5c6a80", c2: "#262e3c" }); }); LOG.page({ card: function (x, y, w, h) { scr(x, y, w, h, "r"); }, ink: INK, sub: SUB, hot: HOT, acc: "#ffe070", icon: "boom" }); } else { tab = 0; drawBay(g, V); }
      DK.tabs(["編隊", "戦績"], tab, { bg: "#141a24", on: "#ffb030", on2: "#d87010", off: "#46546a", off2: "#2c3648", inkOn: "#2c1000", inkOff: "#d0e0f0", line: "#0c1016", icons: ["ship", "boom"] });
    },
    tap: function (id) {
      if (!id) return; var V = DS.V;
      if (id.indexOf("tab:") === 0) tab = +id.slice(4);
      else if (id.indexOf("sp:") === 0) { if (!LOG.play(V)) return say("発進してから"); var n = +id.slice(3); if ((V.speed & 3) === n) return say("いまが " + (n + 1) + " だ"); DS.writes([[0x400, n]]); DS.buzz(20); say("スピード " + (n + 1) + "！"); }
      else LOG.tap(id);
    }
  });
})();
