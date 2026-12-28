/* スカイデストロイヤー 2画面目 ―― 空の一日（読むだけ．書き込みはしない）
 *  出撃 … 敵の波が進むほど太陽が空をわたる．得点，のこり機，次の波
 *  戦績 … 自己ベスト，最近の出撃，どのシーンでやられたか
 * 番地と確かめ方は NOTES.md */
(function () {
  "use strict";
  var tab = +(DS.q.get("tab") || 0), INK = "#f4ecd0", SUB = "#a8b890", HOT = "#ff6038", YEL = "#ffd848", lap = 0, ps = 0, pw = 0;      // lap＝波がひと回りした回数（1 回りで昼→夕方になるのを実測）
  var CFG = {
    key: "skydestroyer_ds", stages: 8, finalDeath: true, word: "SCENE", playing: function (V) { return (V.play & 0x80) !== 0; }, lives: function (V) { return V.lives; }, stage: function (V) { return V.scene + 1; },
    score: function (V) { if (DS.ext) return EXT.score(V); var s = 0; for (var i = 0; i < 6; i++) { var c = V["s" + i]; s = s * 10 + (c >= 0x30 && c <= 0x39 ? c - 0x30 : 0); } return s; },      // 得点は文字（$30〜$39）で入っている
    equip: function (V) { return [["敵の波", (V.wave + 1) + "/5"], [lap === 0 ? "昼の空" : lap === 1 ? "夕やけの空" : "その先の空", true]]; },
    update: function (V, P, play) { if (!play) { lap = 0; return; } if (P && P.wave >= 3 && V.wave === 0) lap++; if (P && V.scene !== P.scene) lap = 0; }
  };
  LOG.init(CFG);
  function update(V, first) { if (first) EXT.reset(); if (DS.ext) EXT.update(V); LOG.update(V, first); var s = CFG.score(V); if (!first && s > ps && s - ps < 5000) DK.kick("hit"); if (!first && V.wave !== pw && LOG.play(V)) { DK.kick("wave"); DS.buzz(25); } ps = s; pw = V.wave; }
  // ---- 絵 ----
  function bg() { DK.put("hull", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#4c6040", "#26342a"]); g.fillRect(0, 0, w, h); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; [[0, 135, 320, 135], [106, 135, 106, 214], [214, 135, 214, 214]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }); for (var i = 0; i < 27; i++) { g.fillStyle = "#8a9c78"; g.beginPath(); g.arc(4 + i * 12, 2.5, 0.9, 0, 6.3); g.arc(4 + i * 12, 211.5, 0.9, 0, 6.3); g.fill(); } }); }
  function pane(x, y, w, h) { DK.card(x, y, w, h, { c: "#1a241c", c2: "#0c1410", line: "#6c7c58", lw: 2, r: 5, key: "p", dull: true }); }
  function dusk(V) { var k = EXT.sky(V); if (k) return (k.raw & 15) > 4 && (k.raw & 15) < 11 ? 1 : (k.raw >> 4) < 1 || (k.raw & 15) > 12 ? 2 : 0; return Math.min(1, lap); }      // 0 昼 1 夕方 2 夜
  function sky(V, p) {
    var g = DS.g, T = DS.tick, k = EXT.sky(V), d = p ? dusk(V) : 0, i, x, y, X = 9, Y = 9, W = 302, H = 120, hz = 96, w = p ? V.wave : 0, t; pane(5, 5, 310, 128); g.save(); DK.rr(g, X, Y, W, H, 3); g.clip(); g.imageSmoothingEnabled = false;
    var S = k && p ? k.sky : d ? "#f8d8a8" : "#48cdde", A = k && p ? k.sea : "#64b0ff", B = k && p ? k.sea2 : "#9290ff"; g.fillStyle = S; g.fillRect(X, Y, W, H); g.fillStyle = "rgba(255,255,255,.55)"; for (i = 0; i < 9; i++) { x = X + (i * 71 + T * 0.4) % W; y = Y + 6 + (i * 29) % 34; g.fillRect(x, y, 9, 1.4); g.fillRect(x + 2, y - 1.4, 5, 1.4); }
    // 太陽の道と 5 つの波
    function at(q) { var a = 3.14159 * (1 - (q + 0.5) / 5); return [160 + Math.cos(a) * 132, 92 - Math.sin(a) * 66]; } g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.4; g.setLineDash([2, 4]); g.beginPath(); for (i = 0; i <= 30; i++) { var q0 = at(-0.5 + i / 6); g[i ? "lineTo" : "moveTo"](q0[0], q0[1]); } g.stroke(); g.setLineDash([]);
    var su = at(p ? w : 0), c = d ? "#ff5020" : "#fff080"; if (d === 2) c = "#fffce0"; g.fillStyle = DK.rad(g, su[0], su[1], 6, 34, [d ? "rgba(255,120,40,.7)" : "rgba(255,255,200,.9)", "rgba(255,255,200,0)"]); g.fillRect(su[0] - 34, su[1] - 34, 68, 68); g.fillStyle = c; g.beginPath(); g.arc(su[0], su[1], 11, 0, 6.3); g.fill(); g.strokeStyle = c; g.lineWidth = 2; if (d < 2) for (i = 0; i < 12; i++) { var a = i * 0.5236 + T / 50; g.beginPath(); g.moveTo(su[0] + Math.cos(a) * 14, su[1] + Math.sin(a) * 14); g.lineTo(su[0] + Math.cos(a) * 18, su[1] + Math.sin(a) * 18); g.stroke(); }
    for (i = 0; i < 5; i++) if (!p || i !== w) { var q = at(i); g.fillStyle = p && i < w ? "#fff" : "rgba(20,50,90,.55)"; g.beginPath(); g.arc(q[0], q[1], 7, 0, 6.3); g.fill(); DS.sys(p && i < w ? "✓" : i + 1, q[0], q[1] - 5, 9, p && i < w ? "#208048" : "#fff", "center"); }
    for (i = -1; i < 3; i++) DK.art("cloud", X + i * 256 - (T * 0.5) % 256, hz - 46, 1); if (d) { g.fillStyle = d === 2 ? "rgba(10,10,60,.35)" : "rgba(255,120,90,.18)"; g.fillRect(X, Y, W, hz - Y); }
    g.fillStyle = A; g.fillRect(X, hz, W, 40); for (i = 0; i < 6; i++) { var z = ((T / 26 + i / 6) % 1); g.fillStyle = B; g.fillRect(X, hz + z * z * 36, W, 1 + z * 5); } if (d < 2) { g.fillStyle = "rgba(255,255,220,.35)"; for (i = 0; i < 5; i++) g.fillRect(su[0] - 12 + i * 2 + Math.sin(T / 6 + i) * 3, hz + 3 + i * 5, 24 - i * 3, 1.6); }
    // 敵とわたし
    if (p) for (i = 0; i < 3; i++) { var u = ((T * 0.9 + i * 47) % 140) / 140, ex = 160 + Math.sin(i * 2.2 + T / 60) * (30 + u * 130); DK.artc(u < 0.4 ? "foe3" : u < 0.7 ? "foe2" : "foe", ex, 34 + u * 34, 0.5 + u * 1.1); }
    var bk = Math.sin(T / 22), n = p && bk > 0.55 ? "left" : p && bk < -0.55 ? "right" : "plane", px = 160 + bk * 46, py = 106 + Math.sin(T / 13) * 3; t = DK.t("hit", 7); if (p && (t >= 0 || T % 34 < 12)) for (i = 1; i < 4; i++) DK.artc("shot", px, py - 8 - ((T * 5) % 14) - i * 14, 1.5 - i * 0.3); DK.artc(n, px, py, 1.33); if (t >= 0) DK.artc("boom", px + 10, 50, 1.4);
    t = DK.t("dead", 26); if (t >= 0) { DK.artb("splash", px, 128, 1.6 * (0.5 + t * 0.6), { a: 1 - t * 0.6 }); g.fillStyle = "rgba(255,255,255," + 0.7 * (1 - t) + ")"; g.fillRect(X, Y, W, H); } t = DK.t("wave", 30); if (t >= 0 && p) DK.txt("第 " + (w + 1) + " 波 来る！", 160, 48, 20, YEL, "center", "#702010"); g.restore();
    DK.tag(p ? "SCENE " + CFG.stage(V) : "発艦 準備よし", 13, 13, { z: 11, bg: "#26342aE0" }); if (p) DK.tag(["昼の空", "夕やけの空", "夜の空"][d], 252, 13, { z: 9, bg: "#26342aB0" });
  }
  function drawFly(V) {
    var g = DS.g, p = LOG.play(V), s = p ? CFG.score(V) : 0, hi = DS.ext ? EXT.high(V) : LOG.save.best, i; bg(); sky(V, p);
    pane(5, 139, 98, 72); DS.sys("得点", 13, 144, 9, SUB); DK.num(s, 95, 156, 1.67, INK, { al: "right" }); DS.rect(12, 175, 84, 0.7, "#4c5c44"); DS.sys("ハイスコア", 13, 179, 9, SUB); DK.num(hi, 95, 192, 1.33, s && s >= hi ? YEL : SUB, { al: "right" });
    pane(109, 139, 102, 72); DS.sys("敵の波", 160, 144, 9, SUB, "center"); for (i = 0; i < 5; i++) { var on = p && i === V.wave, dn = p && i < V.wave; if (!DK.artc("foe2", 124 + i * 18, 168 + (on ? Math.sin(DS.tick / 4) * 2 : 0), on ? 0.8 : 0.6, on ? {} : { sil: dn ? "#48584a" : "#3c78b0" })) DS.sys(i + 1, 124 + i * 18, 162, 10, INK, "center"); if (dn) DS.sys("✕", 124 + i * 18, 162, 12, HOT, "center"); } DK.fitx(!p ? "出撃を 待つ" : V.wave < 4 ? "日ぐれまで あと " + (5 - V.wave) + " 波" : "この波で 空が かわる", 160, 190, 10, YEL, "center", 94, true); if (p && dusk(V)) { DS.rect(112, 188, 96, 14, "#101812"); DK.fitx("つぎの空まで あと " + (5 - V.wave) + " 波", 160, 190, 10, YEL, "center", 94, true); }
    pane(217, 139, 98, 72); DS.sys("控えの機", 266, 144, 9, SUB, "center"); if (p) for (i = 0; i < Math.min(V.lives, 3); i++) DK.artc("plane", 266, 170 + i * 16, 0.8); if (p && !V.lives) { DK.bold("最後の 1 機", 266, 164, 14, HOT, "center"); DS.sys("生きて帰れ！", 266, 186, 10, INK, "center"); } if (p && V.lives > 3) DS.sys("+" + (V.lives - 3), 308, 196, 9, INK, "right"); if (!p) DK.artc("plane", 266, 178, 1.2);
  }
  function drawLog() { bg(); LOG.page({ card: pane, ink: INK, sub: SUB, hot: HOT, acc: YEL, icon: "foe3", gear: "やられたときの 空" }); }
  DS.dbg = function () { return { ext: EXT.debug(), log: LOG.dbg(), lap: lap }; };
  DS.start({
    assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" }, init: function (V) { ["play", "lives", "scene", "wave", "s0", "s1", "s2", "s3", "s4", "s5"].forEach(function (k) { if (!(k in V)) V[k] = 0; }); }, update: update,
    draw: function (g, V) { if (tab === 1) drawLog(); else { tab = 0; drawFly(V); } DK.tabs(["出撃", "戦績"], tab, { bg: "#101812", on: "#d8c878", on2: "#a89040", off: "#44563c", off2: "#2a382a", inkOn: "#2c2008", inkOff: "#c0d0a8", line: "#101812", icons: ["plane", "foe3"], z: 13 }); },
    tap: function (id) { if (!id) return; if (id.indexOf("tab:") === 0) tab = +id.slice(4); else LOG.tap(id); }
  });
})();
