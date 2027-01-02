/* まじかる☆タルるートくん FANTASTIC WORLD!! 2画面目 ―― まほうの冒険ノート
 *  冒険マップ … 最後に見たマップの写し．面の中でも道順を見返せる．のこり時間・たこやき・タル
 *  もちもの   … 8 つの道具とバッグ（本物の絵．持っている物に色が付く）
 *  ミモラの店 … たこやきで買える物と，あと何こか
 *  きろく     … 話ごとの記録
 * 第何話かは RAM から読めていないので，CLEAR の表示から合わせるか，◀ ▶ で合わせる（保存される）．読むだけ（書き込みなし）．番地は NOTES.md */
(function () {
  "use strict";
  var K = KIT, NCH = 8, NST = 7, STAGES = [], t0 = -1, wasAct = false, wasT = 0, INK = "#1c2470", RED = "#d82848", BLUE = "#2868e0";
  for (var c = 1; c <= NCH; c++) for (var s = 1; s <= NST; s++) STAGES.push(c + "-" + s);
  function act(V) { return V.mode === 0x0B; } function stageNo(V) { return V.stage >= 1 && V.stage <= NST ? V.stage : 0; } function sidx(V) { var s = stageNo(V); return s ? K.save.chap * NST + s - 1 : -1; }
  function score(V) { return (V.sc0 + V.sc1 * 256) * 10; } function pad2(n) { return (n < 10 ? "0" : "") + n; } function on(V) { return V.mode === 0x06 || V.mode === 0x0B || V.mode === 0x0C; }
  function bg() { DK.put("mg", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = DK.grad(g, 0, 0, w * 0.4, h, ["#3848d8", "#6a5cf0", "#ff8ac0"]); g.fillRect(0, 0, w, h); var R = DK.rnd(8); for (var i = 0; i < 46; i++) { g.globalAlpha = 0.25 + R() * 0.5; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6); var r = 2 + R() * 6; g.fillStyle = ["#ffe860", "#fff", "#8ce8ff"][i % 3]; g.beginPath(); for (var k = 0; k < 10; k++) { var a = k * 0.6283, q = k & 1 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); } g.globalAlpha = 1; }); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#ffe4de", c2: "#ffccc4", line: "#101010", lw: 1, r: 5, key: "c", more: function (g) { g.strokeStyle = "#64b0ff"; g.lineWidth = 2; DK.rr(g, 2, 2, w - 4, h - 4, 4); g.stroke(); g.strokeStyle = "#101010"; g.lineWidth = 0.7; DK.rr(g, 3.6, 3.6, w - 7.2, h - 7.2, 3); g.stroke(); } }); }      // ゲームの枠と同じ，黒・青・黒のふち
  function clock(g, x, y, r, V) { var a = act(V), f = a ? (V.min * 60 + V.sec) / 180 : 0, low = a && V.min === 0 && V.sec <= 30; g.fillStyle = "#101010"; g.beginPath(); g.arc(x, y, r + 1.5, 0, 6.3); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); g.fillStyle = low ? "#ff5050" : "#80c8ff"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 2, -1.571, -1.571 + 6.283 * Math.min(1, f)); g.fill(); g.strokeStyle = "#101010"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); var h = -1.571 + 6.283 * Math.min(1, f); g.lineTo(x + Math.cos(h) * (r - 4), y + Math.sin(h) * (r - 4)); g.stroke(); DK.txt(a ? V.min + ":" + pad2(V.sec) : "-:--", x, y + 1, 13, low && K.blink() ? "#fff" : INK, "center", low ? RED : "#fff", 3); }
  function drawMap(V) {
    var g = DS.g, a = act(V), im = DS.ext ? EXT.map() : null, sn = stageNo(V), t = DK.t("tako", 16), i; bg(); card(5, 5, 234, 186);
    if (im && im.width) { g.imageSmoothingEnabled = false; g.drawImage(im, 10, 10, 224, 176); var p = EXT.pos(); if (p) DK.artb("taru", 10 + p[0], 22 + p[1] - Math.abs(Math.sin(DS.tick / 5)) * 4, 1); }
    else { DK.put("nomap", 10, 10, 224, 176, function (q, w, h) { q.fillStyle = "#88d800"; q.fillRect(0, 0, w, h); q.fillStyle = "#6cb800"; var R = DK.rnd(3); for (var k = 0; k < 160; k++) q.fillRect(R() * w, R() * h, 1, 3); q.strokeStyle = "#ea9e22"; q.lineWidth = 16; q.lineJoin = "round"; q.beginPath(); q.moveTo(0, 148); q.lineTo(56, 148); q.lineTo(56, 104); q.lineTo(190, 104); q.lineTo(190, 40); q.stroke(); }); DK.artb("taru", 60 + (DS.tick * 0.7) % 120, 120, 1.67); DK.artb("fu", 190, 48, 1.33); DK.txt(DS.ext ? "マップに 出ると ここに 写るよ" : on(V) ? "冒険の まっさいちゅう！" : "まほうの国へ 出発だ！", 122, 18, 12, "#fff", "center", INK); }
    if (DS.ext && im && a) DK.tag("さっきの マップ", 14, 14, { z: 9, bg: "#2868e0c0" });
    // 右の柱
    card(243, 5, 72, 116); DK.bold(sn ? (K.save.chap + 1) + "-" + sn : "第" + (K.save.chap + 1) + "話", 279, 12, 16, RED, "center"); clock(g, 279, 60, 25, V); DS.sys(a && V.min === 0 && V.sec <= 30 ? "いそげ！" : V.mode === 0x0C ? "お買い物中" : a ? "のこり時間" : "ひとやすみ", 279, 91, 9, a && V.min === 0 && V.sec <= 30 ? RED : INK, "center"); DS.sys(score(V) + " 点", 279, 105, 9, INK, "center");
    card(243, 125, 72, 66); DK.artc("tako", 258, 142 - (t >= 0 ? Math.sin(t * 3.14) * 8 : 0), 1); DK.bold("× " + V.tako, 309, 135, 13, INK, "right"); DS.sys(a ? "この面で +" + K.save.got : "", 309, 152, 8, "#a05028", "right"); DK.art("fTaru", 248, 164, 0.67); DK.bold("× " + V.lives, 309, 168, 13, V.lives <= 1 && on(V) ? RED : INK, "right");
    // 話数を合わせる
    card(5, 193, 310, 20); DK.btn("ch:-", 10, 195, 40, 16, "◀", false, { c: BLUE, c2: "#1848a8", z: 9 }); DK.btn("ch:+", 270, 195, 40, 16, "▶", false, { c: BLUE, c2: "#1848a8", z: 9 }); for (i = 0; i < NCH; i++) { var cx = 104 + i * 22, me = i === K.save.chap; DK.star(cx, 203, me ? 8 : 5.5, me ? "#ff5090" : "#f0b8b0", me ? Math.sin(DS.tick / 10) * 0.2 : 0); DS.sys(i + 1, cx, me ? 198 : 199, me ? 10 : 8, me ? "#fff" : "#a07068", "center"); } DS.sys("第" + (K.save.chap + 1) + "話", 58, 198, 10, INK);
  }
  function drawBag(V) {
    var g = DS.g, i, sum = 0; bg(); card(5, 5, 310, 156); for (i = 0; i < 8; i++) { var n = on(V) ? V["i" + i] : 0, x = 17 + (i & 3) * 75, y = 14 + (i >> 2) * 73; sum += n; g.fillStyle = "#0003"; g.fillRect(x + 2, y + 3, 53, 53); if (n) DK.art("it" + i, x, y, 1.67); else { DK.art("it" + i, x, y, 1.67, { sil: "#e8a8a0" }); g.fillStyle = "#ffe4de90"; g.fillRect(x, y, 53, 53); } DK.txt("× " + n, x + 53, y + 48, 14, n ? "#fff" : "#fff0ec", "right", n ? RED : "#c08880", 3); if (n && (DS.tick + i * 9) % 50 < 7) DK.glint(x + 44, y + 8, 7, "#fff"); }
    card(5, 165, 152, 46); DK.art("s1", 12, 172, 1); DK.bold("バッグ", 52, 173, 11, INK); DK.bold("× " + V.badge, 148, 182, 16, INK, "right"); card(161, 165, 154, 46); DK.art("s5", 168, 172, 1); DK.bold("ターボ", 208, 173, 11, INK); DK.bold("× " + V.sp, 306, 182, 16, INK, "right");
  }
  var SHOP = [{ a: "s0", n: "タルるート ひとり", p: 60 }, { a: "s1", n: "バッグ", p: 30 }, { a: "s5", n: "ターボ", p: 70 }];
  function drawShop(V) {
    var g = DS.g, k = sidx(V); bg(); DK.put("shop", 5, 5, 310, 206, function (q, w, h) { q.fillStyle = "#ea9e22"; DK.rr(q, 0, 0, w, h, 6); q.fill(); q.fillStyle = "#fff"; DK.rr(q, 3, 3, w - 6, h - 6, 4); q.fill(); q.fillStyle = "#b53120"; DK.rr(q, 5, 5, w - 10, h - 10, 3); q.fill(); }); DK.txt("ミモラの店", 18, 13, 14, "#ffe860", "left", "#501008"); DK.artc("tako", 236, 21, 1); DK.txt("× " + V.tako, 304, 13, 15, "#fff", "right", "#501008");
    SHOP.forEach(function (it, i) { var y = 36 + i * 45, n = Math.floor(V.tako / it.p), f = Math.min(1, V.tako / it.p), j; DK.card(14, y, 292, 41, { c: "#fff4e0", c2: "#ffe0b8", r: 4, key: "s", line: "#7c1c10" }); DK.art(it.a, 19, y + 4.5, 1); DK.bold(it.n, 58, y + 5, 11, INK); DS.sys("たこやき " + it.p + " こ", 236, y + 6, 9.5, "#a05028", "right"); for (j = 0; j < 10; j++) DK.artc("tako", 65 + j * 15, y + 29, 0.8, j < Math.floor(f * 10) ? {} : { sil: "#e8c8a0" }); if (n) { DK.stamp("買える", 280, y + 20, 17, RED, -0.2, 11); if (n > 1) DS.sys("× " + n, 252, y + 24, 10, RED, "right"); } else { DS.sys("あと", 280, y + 5, 9, "#a05028", "center"); DK.bold(it.p - V.tako, 280, y + 15, 17, INK, "center"); } });
    DS.sys("ためとけば つぎの店まで 持ちこせる", 18, 176, 10, "#ffe8c0"); DS.sys("この面で あつめた 最高 " + (k >= 0 ? K.save.best[k] || 0 : 0) + " こ", 18, 191, 10, "#ffe860");
  }
  K.start({
    key: "taruruuto1_ds", defaults: { mode: 1, stage: 1, scr: 0, lives: 0, sc0: 0, sc1: 0, badge: 0, tako: 0, i0: 0, i1: 0, i2: 0, i3: 0, i4: 0, i5: 0, i6: 0, i7: 0, sp: 0, sec: 0, min: 0 },
    stages: STAGES, fresh: function () { return { chap: 0, best: {}, got: 0 }; }, stage: sidx, playing: on, lives: function (V) { return V.lives; },
    update: function (V, first) {
      if (!first && on(V) && V.tako > wasT) DK.kick("tako"); wasT = V.tako; var a = act(V); if (a && !wasAct) t0 = V.tako;      // この面で集めた たこやき（アクション面に入ったときの数からの増え）
      if (a && t0 >= 0) { var g = V.tako - t0, k = sidx(V); if (g < 0) { t0 = V.tako; g = 0; } if (k >= 0 && g > (K.save.best[k] || 0)) { K.save.best[k] = g; K.persist(); } K.save.got = g; } wasAct = a;
    },
    recordIdx: function () { var o = []; for (var i = 0; i < NST; i++) o.push(K.save.chap * NST + i); return o; }, recordTitle: function () { return "第" + (K.save.chap + 1) + "話"; },
    record: function () { var bt = 0, w = 0, wi = 0; for (var k in K.save.best) bt = Math.max(bt, K.save.best[k]); for (var c = 0; c < NCH; c++) { var t = 0; for (var i = 0; i < NST; i++) t += K.save.deaths[c * NST + i] || 0; if (t > w) { w = t; wi = c; } } return [["1 つの面で たこやき", bt + " こ"], ["いちばん 手ごわい話", w ? "第" + (wi + 1) + "話" : "-"]]; },
    tabs: [{ name: "冒険マップ", draw: drawMap, tap: function (id) { if (id === "ch:-" || id === "ch:+") { K.save.chap = (K.save.chap + (id === "ch:+" ? 1 : NCH - 1)) % NCH; K.persist(); } } }, { name: "もちもの", draw: drawBag }, { name: "ミモラの店", draw: drawShop }],
    skin: { bg: bg, card: card, ink: INK, sub: "#b07880", hot: RED, acc: "#80c0ff", face: "fTaru", dead: "boss", none: "まだ 一度も やられてないぞ！", btn: { c: BLUE, c2: "#1848a8" }, tabs: { bg: "#2c1c78", on: "#ffe4de", on2: "#ffccc4", off: "#5870f0", off2: "#3848c0", inkOn: RED, inkOff: "#fff", line: "#181050", icons: ["taru", "gift", "tako", null] } }
  });
})();
