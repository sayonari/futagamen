/* ハローキティワールド 2画面目 ―― キティと風船
 *  ふうせん     … キティが つかまっている風船と，ふくらませ中の風船．あつめた風船は 花束になっていく
 *  おさんぽ地図 … 飛んだ所の本物の景色（DS.ext のとき）
 *  おもいで     … 記録
 * 読むだけ（書き込みなし）．番地は games/hellokitty/NOTES.md */
(function () {
  "use strict";
  var K = KIT, INK = "#7a2050", PINK = "#ff5c98", RED = "#e02848", wasB = 0, wasN = 2, stages = [], i; for (i = 1; i <= 8; i++) stages.push("ステージ " + i);
  function dg(v) { return v >= 4 && v <= 13 ? v - 4 : 0; }          // HUD の数字はタイル番号（数字＋4）で入っている
  function num(V, p, n) { var s = 0; for (var i = 0; i < n; i++) s = s * 10 + dg(V[p + i]); return s; }
  function score(V) { return num(V, "s", 6); } function got(V) { return num(V, "b", 3); } function lives(V) { return dg(V.l10) * 10 + dg(V.l1); }
  function playing(V) { return V.scene === 3; } function bal(V) { return Math.min(2, V.bal); }
  function bg() { DK.put("sky", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, 0, h, ["#58a8ff", "#a8dcff", "#ffe8f4"]); g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; [[30, 60], [150, 30], [250, 80], [80, 130], [290, 150]].forEach(function (c) { [[0, 0, 9], [10, -5, 11], [22, 0, 9], [11, 4, 10]].forEach(function (q) { g.beginPath(); g.arc(c[0] + q[0], c[1] + q[1], q[2], 0, 6.3); g.fill(); }); }); }); }
  function ribbon(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = RED; g.strokeStyle = "#8c1030"; g.lineWidth = 0.8; [-1, 1].forEach(function (d) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * 5, -8, d * 13, -8, d * 12, 0); g.bezierCurveTo(d * 13, 8, d * 5, 8, 0, 0); g.fill(); g.stroke(); }); g.beginPath(); g.arc(0, 0, 3.4, 0, 6.3); g.fill(); g.stroke(); g.restore(); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#fffafc", c2: "#ffeaf2", line: PINK, lw: 2, r: 9, key: "c", more: function (g) { g.strokeStyle = "#ffb0cc"; g.lineWidth = 0.8; g.setLineDash([3, 2.5]); DK.rr(g, 3.5, 3.5, w - 7, h - 7, 6); g.stroke(); g.setLineDash([]); } }); ribbon(DS.g, x + 9, y + 3, 0.7); }
  function balloon(x, y, r, pop) { var g = DS.g, z = r / 10; if (DK.artc("one", x, y + 4 * z, z * 1.25)) return; g.fillStyle = RED; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  function head(V) {
    var on = playing(V), s = K.stage(), n = lives(V); card(5, 4, 310, 30); if (!on) { DK.bold("キティと お空へ でかけよう", 160, 12, 14, PINK, "center"); return; } DK.tag(s >= 0 ? "ステージ " + (s + 1) : "おでかけ", 22, 10, { z: 12, w: 78, bg: PINK, r: 9 });
    DS.sys("とくてん", 112, 14, 9, "#c080a0"); DK.num(score(V), 214, 13, 1.33, INK, { al: "right" }); if (!n) DS.sys("さいごの キティ", 306, 14, 10, RED, "right"); for (var i = 0; i < Math.min(n, 4); i++) DK.artc("kt", 234 + i * 19, 18, 0.9); if (n > 4) DS.sys("+", 306, 13, 10, INK, "right");
  }
  function drawBalloon(V) {
    var g = DS.g, n = bal(V), on = playing(V), c = got(V), i, t; bg(); head(V);
    // 左：キティ
    g.save(); DK.rr(g, 5, 39, 146, 171, 9); g.clip(); g.fillStyle = DK.grad(g, 0, 39, 0, 210, ["#64b0ff", "#c0e8ff"]); g.fillRect(5, 39, 146, 171); g.imageSmoothingEnabled = false; DK.art("ground", 5, 182, 1.33); DK.art("house", 100, 148, 0.9); g.restore(); g.strokeStyle = PINK; g.lineWidth = 2; DK.rr(g, 5, 39, 146, 171, 9); g.stroke();
    var fly = n > 0, sway = Math.sin(DS.tick / 14), kx = 58 + sway * (fly ? 6 : 0), ky = fly ? 146 + Math.sin(DS.tick / 10) * 4 + (2 - n) * 14 : 182; 
    if (n) { g.strokeStyle = "#fff"; g.lineWidth = 0.8; for (i = 0; i < n; i++) { g.beginPath(); g.moveTo(kx, ky - 26); g.quadraticCurveTo(kx + (i ? 10 : -8), ky - 40, kx + (n === 1 ? 0 : i ? 16 : -14), ky - 50); g.stroke(); } for (i = 0; i < n; i++) balloon(kx + (n === 1 ? 0 : i ? 16 : -14), ky - 62 - (i ? 4 : 0), 13); }
    DK.artb(fly ? "kt" : DS.tick & 8 ? "kt2" : "kt3", kx, ky, 2);
    var q = DS.ext ? Math.max(0, Math.min(5, V.extPump || 0)) : 0; if (n < 2 && q) { balloon(kx + 36, 170 - q * 2.2, 3 + q * 2); DS.sys("ぷー", kx + 50, 150 - q * 3, 10, "#fff"); }
    var m = !on ? "スタートを おしてね" : n === 2 ? "ふうせん まんたん！" : n === 1 ? "もう 1 こ ふくらまそう" : K.blink() ? "ふうせんが ないよ！" : "下を れんだ！"; g.fillStyle = "rgba(255,255,255,.92)"; DK.rr(g, 13, 45, 130, 18, 9); g.fill(); DK.bold(m, 78, 48, 11, n ? INK : RED, "center");
    if (DS.ext && n < 2 && on) { for (i = 0; i < 5; i++) { g.fillStyle = i < q ? RED : "#ffffff90"; g.beginPath(); g.arc(28 + i * 11, 74, 4, 0, 6.3); g.fill(); } }
    // 右：風船の花束
    card(157, 39, 158, 124); DS.sys("あつめた ふうせん", 172, 46, 10, INK); t = DK.t("got", 16); var tt = t >= 0 ? Math.sin(t * 3.14) * 0.4 : 0; DK.num(c, 306, 44, 1.67 + tt, RED, { al: "right" });
    var k = c % 100, bx = 236, by = 152; g.strokeStyle = "#c0a0b0"; g.lineWidth = 0.5; var P = []; for (i = 0; i < 100; i++) { var ring = Math.sqrt(i / 100), a = i * 2.39996; P.push([bx + Math.cos(a) * ring * 62, 98 + Math.sin(a) * ring * 34, i]); }
    for (i = 0; i < k; i += 3) { g.beginPath(); g.moveTo(P[i][0], P[i][1] + 5); g.quadraticCurveTo(bx, 130, bx, by); g.stroke(); } P.slice(0, 100).filter(function (p) { return p[2] >= k; }).forEach(function (p) { g.fillStyle = "#f4d8e4"; g.beginPath(); g.arc(p[0], p[1], 3, 0, 6.3); g.fill(); }); P.slice(0, k).sort(function (a, b) { return a[1] - b[1]; }).forEach(function (p) { g.fillStyle = ["#f03850", "#ff8ab0", "#ffd040", "#60b8ff", "#80d878"][p[2] / 10 % 5 | 0]; g.beginPath(); g.arc(p[0], p[1], 5.2, 0, 6.3); g.fill(); g.fillStyle = "#ffffffc0"; g.beginPath(); g.arc(p[0] - 1.6, p[1] - 1.8, 1.4, 0, 6.3); g.fill(); }); ribbon(g, bx, by, 0.8);
    card(157, 168, 158, 42); DS.sys("ふやす　おりて 下を れんだ", 172, 175, 9.5, INK); DS.sys("おりる　B で 風船を はなす", 172, 191, 9.5, INK);
  }
  function drawWalk(V) {
    var g = DS.g; bg(); head(V); card(5, 39, 310, 171); var ok = STRIP.draw(12, 46, 296, 157, function (x, y, w, h) { g.strokeStyle = PINK; g.lineWidth = 2.4; g.setLineDash([5, 3]); DK.rr(g, x + 1, y + 1, w - 2, h - 2, 6); g.stroke(); g.setLineDash([]); if (w > 60) { DK.sticker(DS.tick & 8 ? "kt" : "kt2", x + w / 2, y + h * 0.42 + Math.sin(DS.tick / 8) * 4, 0.9, { edge: 1.4 }); } });
    if (!ok) { DK.artb("ktb2", 160, 150, 2); DK.bold("飛んだ けしきが ここに つながるよ", 160, 162, 12, INK, "center"); }
  }
  K.start({
    key: "hellokitty_ds", assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    defaults: { scene: 0, dying: 0, stage: 0, lraw: 5, l10: 4, l1: 8, bal: 2, bcnt: 0, s0: 4, s1: 4, s2: 4, s3: 4, s4: 4, s5: 4, b0: 4, b1: 4, b2: 4 },
    stages: stages, stage: function (V) { return V.stage; }, playing: playing, lives: null, died: function (V, L) { return V.lraw === L.lraw - 1; },      // $A7 はやられた瞬間に 1 減る（表示の残機＋1）
    fresh: function () { return { best: 0, bestB: 0 }; },
    update: function (V, first, K) { if (!playing(V)) return; var sc = score(V), b = got(V), n = bal(V), ch = false; if (!first && b > wasB) DK.kick("got"); if (!first && n > wasN) K.say(n === 2 ? "ふうせん ふたつ！" : "ふくらんだ！", 30); if (!first && n < wasN) DS.buzz(30); wasB = b; wasN = n; if (sc > K.save.best) { K.save.best = sc; ch = true; } if (b > K.save.bestB) { K.save.bestB = b; ch = true; } if (ch) K.persist(); },
    record: function (K) { return [["いちばんの とくてん", K.save.best], ["いちばん あつめた風船", K.save.bestB]]; },
    tabs: [{ name: "ふうせん", draw: drawBalloon }, { name: "おさんぽ地図", ext: true, draw: drawWalk }],
    skin: { indent: 10, bg: bg, card: card, ink: INK, sub: "#c080a0", hot: RED, acc: "#ff9cc0", face: "ktb2", dead: "fire", record: "おもいで", none: "まだ 一度も 落ちていない！", btn: { c: PINK, c2: "#e03878" }, say: PINK, tabs: { bg: "#ffc0d8", on: "#fffafc", on2: "#ffe0ec", off: "#ff8ab4", off2: "#f46098", inkOn: RED, inkOff: "#fff", line: "#e05088", icons: ["one", "house", "kt"] } }
  });
})();
