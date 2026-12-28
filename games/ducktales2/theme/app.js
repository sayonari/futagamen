/* わんぱくダック夢冒険2 2画面目 ―― スクルージの宝の地図
 *  宝の地図 … ゲームの世界地図の上に，5 つの宝と，地図のかけら 7 枚．いまの面と，かせいだお金
 *  冒険の道 … 歩いた所の本物の景色をつなげた絵（DS.ext のとき．無い環境では歩いた画面の升）
 *  こころえ … めくるヒント／ 冒険日記 … やられた数と，かせいだ記録
 * 読むだけ（書き込みなし）．番地は games/ducktales2/NOTES.md */
(function () {
  "use strict";
  var K = KIT, LANDS = ["ナイアガラ", "バミューダ", "エジプト", "なぞの島", "スコットランド"], INK = "#4a2408", RED = "#b8281c", POS = [[196, 20], [204, 88], [40, 94], [122, 88], [40, 24]];
  function num(V, p) { var v = 0; for (var i = 0; i < 5; i++) { var d = V[p + i]; v = v * 10 + (d >= 0 && d <= 9 ? d : 0); } return v * 1000; }      // 1000 ドル単位の 5 桁（1 バイトに 1 桁）
  function yen(n) { return "$" + String(n).replace(/\B(?=(\d{3})+$)/g, ","); }
  function hp(V) { return V.hp >> 4; } function hpMax(V) { return Math.max(1, Math.min(8, V.hpmax >> 4)); }
  function playing(V) { return V.hud === 0x41 && V.stage < 5; }      // HUD の数字（末尾の 0）が出ている間＝面の中
  var walk = K.walk({ key: function (V) { return "s" + V.stage; }, cell: function (V) { return playing(V) && hp(V) > 0 ? [V.cxp + (V.cxl >= 128 ? 1 : 0), V.cyp + (V.cyl >= 128 ? 1 : 0)] : null; } }), was = -1, wasM = -1;
  function paper(g, w, h, s) { DK.paint.paper(g, w, h, { c: "#f2dca4", c2: "#dcb870", stain: "#a86c24", edge: "rgba(110,60,10,.4)", seed: s || 5 }); }
  function bg() { DK.put("bg", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#1c2c94"; g.fillRect(0, 0, w, h); for (var y = -8; y < h; y += 16) for (var x = -8; x < w; x += 16) { g.fillStyle = ((x + y) / 16 | 0) & 1 ? "#2848b8" : "#2440a8"; g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 16, y + 8); g.lineTo(x + 8, y + 16); g.lineTo(x, y + 8); g.fill(); } }); }      // タイトル画面のひし形もよう
  function card(x, y, w, h) { DK.card(x, y, w, h, { kind: "paper", c: "#f8e8bc", c2: "#ecd090", line: "#a0601c", lw: 1.5, r: 5, key: "c", seed: 3 }); }
  function balls(x, y, n, mx) { var g = DS.g; for (var i = 0; i < mx; i++) { var l = i < n, b = n === 1 && l && DS.tick & 4; g.fillStyle = "#3c1408"; g.beginPath(); g.arc(x + i * 13, y, 5.6, 0, 6.3); g.fill(); g.fillStyle = l ? DK.rad(g, x + i * 13 - 1.5, y - 2, 0.5, 6, ["#fff", b ? "#ffb030" : "#f04030", "#901008"]) : "#8a6a4c"; g.beginPath(); g.arc(x + i * 13, y, 4.4, 0, 6.3); g.fill(); } }
  function coin(x, y, r) { var g = DS.g; g.fillStyle = "#8a5000"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, x - r * 0.3, y - r * 0.3, 0.5, r, ["#fff6b0", "#ffc830"]); g.beginPath(); g.arc(x, y, r - 1, 0, 6.3); g.fill(); DK.bold("$", x, y - r * 0.72, r * 1.35, "#8a5000", "center"); }
  function head(V) {
    var on = playing(V), i, m = num(V, on ? "m" : "t"); card(5, 4, 310, 27); DK.fitx(on ? LANDS[V.stage] : "つぎは どこへ 行く？", 14, 11, 13, RED, "left", on ? 86 : 120, true);
    if (on) balls(110, 17.5, hp(V), hpMax(V)); coin(on ? 214 : 176, 17.5, 8); DK.bold(yen(m), on ? 225 : 188, 11, 12, INK); if (!on) DS.sys("いままでに", 308, 12, 9, "#8a6438", "right"); else { DK.artb("hop", 279, 29, 0.67); DK.bold("× " + V.lives, 310, 11, 12, INK, "right"); }
  }
  function drawWorld(V) {
    var g = DS.g, on = playing(V), i, S = 4 / 3, X = 11, Y = 37, t; bg(); head(V);
    DS.rect(X - 4, Y - 4, 224 * S + 8, 172, "#8a4a10"); DS.rect(X - 2.5, Y - 2.5, 224 * S + 5, 169, "#f0c860"); g.save(); g.beginPath(); g.rect(X, Y, 224 * S, 164); g.clip(); DK.art("world", X, Y, S); g.fillStyle = "rgba(255,226,160,.16)"; g.fillRect(X, Y, 299, 170);
    for (i = 0; i < 5; i++) {
      var x = X + POS[i][0] * S, y = Y + POS[i][1] * S, got = V.tre >> i & 1, cur = V.stage === i; x = Math.min(x, X + 270); y = Math.max(y, Y + 20);
      if (cur) { g.strokeStyle = RED; g.lineWidth = 2.5; g.setLineDash([5, 3]); g.lineDashOffset = -DS.tick / 2; g.beginPath(); g.arc(x, y, 21, 0, 6.3); g.stroke(); g.setLineDash([]); }
      g.fillStyle = "#0004"; g.beginPath(); g.arc(x + 1, y + 2.5, 15.5, 0, 6.3); g.fill(); g.fillStyle = got ? "#fff4b0" : "#e8d4a0"; g.beginPath(); g.arc(x, y, 15, 0, 6.3); g.fill(); g.strokeStyle = got ? "#e0a010" : "#a08050"; g.lineWidth = 2; g.stroke();
      if (got) { DK.artc("t" + i, x, y, 1.33); if ((DS.tick + i * 9) % 40 < 8) DK.glint(x + 8, y - 8, 9, "#fff"); } else { DK.artc("t" + i, x, y, 1.33, { sil: "#a89068" }); DK.txt("？", x, y - 9, 15, "#fff", "center", "#8a6438", 2.5); }
      DK.tag(LANDS[i], x - 27, y + 12, { w: 54, z: 8, bg: cur ? RED : "#7a4a1c", r: 2 });
      if (cur && on) DK.sticker(DS.tick & 4 ? "hop" : "hop2", x + (x > 200 ? -30 : 30), y - 4 - Math.abs(Math.sin(DS.tick / 4)) * 7, 0.9, { edge: 1.4 });
    }
    t = DK.t("tre", 36); if (t >= 0) for (i = 0; i < 12; i++) DK.glint(160 + Math.cos(i * 0.52) * t * 150, Y + 82 + Math.sin(i * 0.52) * t * 90, 12 * (1 - t), "#ffe860"); g.restore();
    // 地図のかけら：7 枚で 1 枚の地図に
    var n = 0; for (i = 0; i < 7; i++) if (V.mapp >> i & 1) n++; g.save(); g.translate(92, 184); g.fillStyle = "#0005"; DK.rr(g, -1, -2, 214, 27, 5); g.fill();
    for (i = 0; i < 7; i++) { var h = V.mapp >> i & 1, px = 60 + i * 21; g.save(); g.translate(px, 2 + (i & 1)); g.rotate(((i * 37) % 7 - 3) * 0.03); piece(g, i, h); g.restore(); } g.restore(); DK.txt(n >= 7 ? "地図 かんせい！" : "地図 あと " + (7 - n), 96, 189, n >= 7 ? 8 : 10, "#fff4c0", "left", "#2c1404");
  }
  function piece(g, i, on) { g.beginPath(); g.moveTo(0, 1); for (var k = 1; k <= 4; k++) g.lineTo(k * 4.6, (k * 7 + i * 3) % 3); g.lineTo(19, 10); g.lineTo(18, 19); for (k = 3; k >= 0; k--) g.lineTo(k * 4.6, 19 + (k * 5 + i) % 3); g.lineTo(1, 10); g.closePath(); g.fillStyle = on ? "#f4dca0" : "rgba(60,30,6,.55)"; g.fill(); g.strokeStyle = on ? "#8a5418" : "#c89c5c80"; g.lineWidth = 1; g.stroke(); if (on) { g.strokeStyle = "#b04018"; g.lineWidth = 1.2; g.setLineDash([2, 2]); g.beginPath(); g.moveTo(1, 6 + i % 4 * 2); g.quadraticCurveTo(9, 2 + i % 3 * 6, 18, 8 + i % 5 * 2); g.stroke(); g.setLineDash([]); if (i === 3) { g.strokeStyle = "#c02010"; g.lineWidth = 2; g.beginPath(); g.moveTo(6, 7); g.lineTo(12, 13); g.moveTo(12, 7); g.lineTo(6, 13); g.stroke(); } } }
  function drawRoad(V) {
    var g = DS.g, ok; bg(); head(V); DS.rect(5, 36, 310, 174, "#8a4a10"); DK.put("rp", 8, 39, 304, 168, function (q, w, h) { paper(q, w, h, 9); });
    if (DS.ext) ok = STRIP.draw(10, 41, 300, 164, function (x, y, w, h) { g.strokeStyle = "#ffe040"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2); });
    else ok = walk.draw(V, 16, 46, 288, 150, function (x, y, w, h, me, p) { g.fillStyle = me ? "#ffcc40" : "#c89048"; DK.rr(g, x + 1.5, y + 1.5, w - 3, h - 3, 4); g.fill(); g.strokeStyle = "#7a4410"; g.lineWidth = 1; g.stroke(); if (me) DK.artb(DS.tick & 4 ? "hop" : "hop2", x + w / 2, y + h - 2, Math.min(0.9, h / 36)); else { g.strokeStyle = "#7a441080"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x + 5, y + h / 2); g.lineTo(x + w - 5, y + h / 2); g.stroke(); g.setLineDash([]); } });
    if (!ok) { DK.artb("stand", 160, 142, 2.33); DK.bold("歩いた所が ここに つながっていく", 160, 154, 13, INK, "center"); DS.sys("かくし部屋の 見落としを さがそう", 160, 174, 10, "#8a6438", "center"); }
  }
  K.start({
    key: "ducktales2_ds", assets: { font: "assets/font.png", art: "assets/art.png" }, font: { rows: ["0123456789"], daku: "none" },
    defaults: { stage: 0, tre: 0, mapp: 0x40, lives: 2, hp: 0x30, hpmax: 0x30, hud: 0, cxl: 0, cxp: 0, cyl: 0, cyp: 0, m0: 0, m1: 0, m2: 0, m3: 0, m4: 0, t0: 0, t1: 0, t2: 0, t3: 0, t4: 0 },
    stages: LANDS, stage: function (V) { return V.stage < 5 ? V.stage : -1; }, playing: playing, lives: function (V) { return V.lives; }, fresh: function () { return { best: [0, 0, 0, 0, 0] }; },
    update: function (V, first) { if (first) was = -1; var t = V.tre & 31; if (was >= 0 && t !== was && (t | was) === t) { DK.kick("tre"); DS.buzz(60); K.say("お宝を 手に入れた！", 50); } was = t; var p = V.mapp & 127; if (wasM >= 0 && !first && (p | wasM) === p && p !== wasM) K.say("地図の かけらを 見つけた！", 50); wasM = p; if (playing(V)) { var m = num(V, "m"), s = V.stage; if (m > (K.save.best[s] || 0)) { K.save.best[s] = m; K.persist(); } } },
    record: function () { return [["いちばん かせいだ冒険", yen(Math.max.apply(null, K.save.best))]]; },
    tabs: [{ name: "宝の地図", draw: drawWorld }, { name: "冒険の道", update: walk.update, draw: drawRoad },
      K.hintTab("こころえ", [{ name: "冒険の こころえ", stage: -1, hints: [{ t: "ステッキで はねる", h: "ジャンプ中に B を おしたまま．敵も ふめるし，トゲの上も わたれる．" }, { t: "ステッキの 改造", h: "面の どこかにいる 発明家ジャイロに 会うと，ステッキが パワーアップ．" }, { t: "お店", h: "面を クリアすると 買い物ができる．かせいだ お金の 使いどころ．" }, { t: "宝の地図", h: "かけらは ぜんぶで 7 枚．面の中のほか，お店で 手に入るものも．" }] }])],
    skin: { bg: bg, card: card, ink: INK, sub: "#8a6438", hot: RED, acc: "#f0b030", face: "big", dead: "frog", record: "冒険日記", none: "まだ 一度も やられていない！", btn: { c: "#8a4a18", c2: "#64320c" }, hint: { c: "#a86428", c2: "#80481a", on: "#fff2c4", on2: "#f6dc98" },
      tabs: { bg: "#101c60", on: "#f8e4b0", on2: "#ecca80", off: "#3858c8", off2: "#2840a0", inkOn: RED, inkOff: "#f0e8d0", line: "#101848", icons: ["chest", "walk", "t3", "big"] } }
  });
})();
