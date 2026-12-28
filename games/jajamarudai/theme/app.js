/* じゃじゃ丸の大冒険 2画面目 ―― 妖怪退治の夜
 *  退治   … 歩いた所の本物の景色（DS.ext のとき）と，たおすたびに火がともる 7 つの提灯．タイムのろうそく，たましい，つづらの中身
 *  退治帳 … これまでの合計
 * メモリへの書き込みはしない（読むだけ）．番地は games/jajamarudai/NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), KEY = "jajamarudai_ds", QUOTA = 7, EMPTY = 0x33, INK = "#fff0d0", SUB = "#a090c0", RED = "#ff5038", GOLD = "#ffd050", save = DS.load(KEY, { deaths: 0, kills: 0, souls: 0, items: 0, timeup: 0 }), prev = null, resetArm = 0;
  function persist() { DS.save(KEY, save); } function slots(V) { return [V.i0, V.i1, V.i2]; } function full(t) { return t !== EMPTY && t !== 0; } function held(V) { return slots(V).filter(full).length; }
  function update(V, first) {
    if (first) prev = null; if (prev) {
      if (V.lives === prev.lives - 1) { save.deaths++; DK.kick("dead"); DS.buzz(50); persist(); }
      if (V.kills > prev.kills && V.kills - prev.kills <= 3) { save.kills += V.kills - prev.kills; DK.kick("kill"); DS.buzz(20); persist(); }
      if (V.souls > prev.souls && V.souls - prev.souls <= 3) { save.souls += V.souls - prev.souls; DK.kick("soul"); persist(); } if (held(V) > prev.held) { save.items += held(V) - prev.held; DK.kick("item"); persist(); }
    } prev = { lives: V.lives, kills: V.kills, souls: V.souls, held: held(V) }; EXT.update(V, first);
  }
  // ---- 絵 ----
  function willow(g, x, y, s) { g.strokeStyle = "#5a3018"; g.lineWidth = 7 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8 * s, y - 50 * s, x - 2 * s, y - 100 * s); g.stroke(); var R = DK.rnd(x + 3); for (var i = 0; i < 60; i++) { var a = x + (R() - 0.5) * 96 * s, b = y - 100 * s - Math.sqrt(Math.max(0, 1 - Math.pow((a - x) / (50 * s), 2))) * 26 * s; g.strokeStyle = ["#3a7a28", "#58a030", "#88b838"][i % 3]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + 3, b + 30 * s, a + (R() - 0.5) * 6, b + (40 + R() * 44) * s); g.stroke(); } }
  function night() { DK.put("yoru", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#081048", "#1c2878", "#301840"]); g.fillRect(0, 0, w, h); g.fillStyle = "#fff4c8"; g.beginPath(); g.arc(262, 40, 22, 0, 6.3); g.fill(); g.fillStyle = "#e8d8a0"; g.beginPath(); g.arc(255, 35, 4, 0, 6.3); g.arc(268, 47, 5, 0, 6.3); g.fill(); willow(g, 26, 214, 1.1); willow(g, 300, 220, 0.9); g.fillStyle = "#401408"; g.fillRect(0, 206, w, 34); }); }
  function panel(x, y, w, h, k) { DK.card(x, y, w, h, { c: "#1a1438f0", c2: "#0c0820f0", line: "#c84030", lw: 1.5, r: 3, key: "p" + (k || ""), dull: true, flat: true }); }
  function lantern(g, x, y, s, on, tick) { g.save(); g.translate(x, y); g.rotate(Math.sin(DS.tick / 14 + tick) * 0.05); g.scale(s, s); if (on) { g.fillStyle = DK.rad(g, 0, 14, 2, 26, ["rgba(255,170,60,.75)", "rgba(255,110,20,0)"]); g.fillRect(-26, -12, 52, 52); } g.fillStyle = "#201008"; g.fillRect(-5, 0, 10, 3); g.fillRect(-5, 25, 10, 3); g.fillStyle = on ? DK.rad(g, 0, 14, 1, 14, ["#fffbd0", "#ffb040", "#e04018"]) : "#4a4058"; g.beginPath(); g.moveTo(-6, 3); g.quadraticCurveTo(-13, 14, -6, 25); g.lineTo(6, 25); g.quadraticCurveTo(13, 14, 6, 3); g.fill(); g.strokeStyle = on ? "#a83010" : "#302840"; g.lineWidth = 0.7; for (var i = 1; i < 5; i++) { g.beginPath(); g.moveTo(-10, 2 + i * 4.8); g.lineTo(10, 2 + i * 4.8); g.stroke(); } g.restore(); }
  function drawMain(V) {
    var g = DS.g, k = Math.min(QUOTA, V.kills), left = DS.ext && EXT.data.left !== null ? EXT.data.left : Math.max(0, QUOTA - V.kills), lit = Math.max(0, QUOTA - left), i, ok, low = V.time < 20, t = DK.t("kill", 18); night();
    // 上：景色
    panel(5, 5, 310, 102); if (DS.ext) ok = STRIP.draw(8, 8, 304, 96, function (x, y, w, h) { g.strokeStyle = GOLD; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); }, 96 / 168); if (!ok) { DK.put("vil", 8, 8, 304, 96, function (q, w, h) { q.fillStyle = "#002a88"; q.fillRect(0, 0, w, h); willow(q, 60, h - 8, 0.7); willow(q, 236, h - 8, 0.7); q.fillStyle = "#5a1808"; q.fillRect(0, h - 9, w, 9); q.fillStyle = "#a02c10"; q.fillRect(0, h - 10, w, 2); }); DK.artb(["run", "run2", "run3", "run2"][(DS.tick >> 2) % 4], 120 + Math.sin(DS.tick / 20) * 40, 95, 1.8); DK.artb("foe", 200 + Math.sin(DS.tick / 25) * 20, 95, 1.8); } if (EXT.data.scene) DK.tag("SCENE " + EXT.data.scene, 12, 11, { z: 9, bg: "#a02818d0" });
    // 中：提灯
    panel(5, 111, 310, 48, "m"); for (i = 0; i < QUOTA; i++) lantern(g, 28 + i * 32, 118 - (t >= 0 && i === lit - 1 ? Math.sin(t * 3.14) * 6 : 0), 1.15, i < lit, i); if (left) { DS.sys("のこり", 281, 115, 10, INK, "center"); DK.num(left, 281, 130, 3, GOLD, { al: "center", edge: "#401008" }); } else DK.stamp("成敗", 285, 135, 20, RED, -0.2);
    // 下
    panel(5, 163, 92, 48, "a"); var f = Math.min(1, V.time / 99), h = 4 + 28 * f; g.fillStyle = "#fff4d8"; g.fillRect(17, 205 - h, 11, h); g.fillStyle = low && DS.tick & 4 ? "#fff" : "#ff9030"; g.beginPath(); g.moveTo(18, 205 - h); g.quadraticCurveTo(18, 197 - h, 22.5 + Math.sin(DS.tick / 3), 192 - h); g.quadraticCurveTo(27, 197 - h, 27, 205 - h); g.fill(); DS.sys("タイム", 90, 168, 9, SUB, "right"); DK.num(V.time, 90, 181, 2.33, low ? RED : INK, { al: "right" });
    panel(101, 163, 76, 48, "b"); t = DK.t("soul", 20); g.globalAlpha = 0.85; DK.artc("soul", 118, 188 + Math.sin(DS.tick / 8) * 2 - (t >= 0 ? Math.sin(t * 3.14) * 12 : 0), 1.67); g.globalAlpha = 1; DS.sys("たましい", 170, 168, 9, SUB, "right"); DK.num(V.souls, 170, 183, 2, "#a0e8ff", { al: "right" });
    panel(181, 163, 72, 48, "c"); DS.sys("つづら", 217, 167, 9, SUB, "center"); slots(V).forEach(function (s, j) { var x = 188 + j * 21, on = full(s); g.fillStyle = on ? "#c87828" : "#2c2444"; g.fillRect(x, 185, 17, 14); g.fillStyle = on ? "#f0b050" : "#3c3458"; g.fillRect(x - 1, 182, 19, 5); if (on) { g.fillStyle = RED; g.fillRect(x + 7, 182, 3, 17); if ((DS.tick + j * 9) % 40 < 7) DK.glint(x + 13, 184, 6, "#fff"); } });
    panel(257, 163, 58, 48, "d"); var rest = Math.max(0, V.lives - 1); /* $1F は 今の 1 人を含む．画面の顔の数＝値−1 */ for (i = 0; i < Math.min(rest, 4); i++) DK.artb("jaja", 272 + (i & 1) * 26, 185 + (i >> 1) * 22, 1); if (!rest) DS.sys("さいご！", 286, 182, 10, RED, "center"); if (rest > 4) DS.sys("+" + (rest - 4), 312, 166, 8, INK, "right");
    t = DK.t("dead", 22); if (t >= 0) { g.fillStyle = "rgba(200,10,10," + 0.45 * (1 - t) + ")"; g.fillRect(0, 0, 320, 214); }
  }
  function drawRecord() {
    var g = DS.g; night(); DK.card(24, 6, 272, 204, { kind: "paper", c: "#f0e0b8", c2: "#d8bc80", line: "#7c2c14", r: 2, key: "r", seed: 6 }); var I = "#402010", R = "#a82818"; DK.bold("妖怪 退治帳", 160, 14, 16, R, "center"); [["退治した 妖怪", save.kills + " ひき", "foe"], ["集めた たましい", save.souls + " こ", "soul"], ["ひろった 宝", save.items + " こ", null], ["やられた数", save.deaths + " 回", "jaja"]].forEach(function (r, i) { var y = 42 + i * 35; DS.rect(36, y + 31, 248, 0.7, "#a88448"); if (r[2]) DK.artc(r[2], 54, y + 15, 1.33); else { g.fillStyle = "#c87828"; g.fillRect(45, y + 10, 18, 14); g.fillStyle = "#f0b050"; g.fillRect(44, y + 6, 20, 5); g.fillStyle = R; g.fillRect(52, y + 6, 3, 18); } DS.sys(r[0], 78, y + 9, 12, I); DK.bold(r[1], 282, y + 6, 16, R, "right"); });
    DK.btn("reset", 176, 184, 108, 21, resetArm > 0 ? "本当に 消す？" : "帳面を 白紙に", resetArm > 0, { c: "#8c2c18", c2: "#5c180a", z: 10.5, on: "#ff8a70", on2: "#e05040" }); if (resetArm > 0) resetArm--;
  }
  DS.dbg = function () { return { ext: EXT.debug(), save: save }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" }, init: function (V) { var d = { lives: 3, time: 90, souls: 0, kills: 0, i0: EMPTY, i1: EMPTY, i2: EMPTY }; for (var k in d) if (!(k in V)) V[k] = d[k]; }, update: update,
    draw: function (g, V) { if (tab === 1) drawRecord(V); else { tab = 0; drawMain(V); } DK.tabs(["妖怪退治", "退治帳"], tab, { bg: "#0c0418", on: "#e04028", on2: "#a01c0c", off: "#2c2458", off2: "#1a143c", inkOn: "#fff4d8", inkOff: "#b0a0e0", line: "#100820", icons: ["jaja", "foe"] }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else if (id === "reset") { if (resetArm > 0) { save = { deaths: 0, kills: 0, souls: 0, items: 0, timeup: 0 }; persist(); resetArm = 0; } else resetArm = 45; } }
  });
})();
