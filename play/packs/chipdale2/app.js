/* チップとデールの大作戦2 2画面目 ―― レスキュー隊の作戦ボード
 *  大冒険 … 歩いた所の本物の景色をつなげた地図，ハート，クレジット，RR マーク，持ち上げている箱（DS.ext のとき．無い環境ではようすだけ）
 *  作戦   … 10 のエリアの写真と，やられた数
 *  隊員日誌 … 記録
 * 読むだけ（書き込みなし）．番地は games/chipdale2/NOTES.md */
(function () {
  "use strict";
  var K = KIT, NST = 10, INK = "#4a2410", RED = "#d02c1c", SUB = "#9a7448", BLUE = "#2864b8";
  // エリア：場面番号（$73）を，場面の見た目で 10 に分けたもの（ゲームの正式な区切りではない．NOTES.md）
  var NAMES = ["レストラン", "下水道", "歯車の部屋", "倉庫と船", "むらさきの館", "水の部屋", "緑の工場", "どうくつ", "メカの基地", "さいごのビル"], RANGES = [[0, 5, 0], [6, 8, 1], [11, 12, 1], [13, 17, 2], [18, 20, 3], [21, 22, 4], [23, 24, 5], [26, 30, 4], [31, 33, 6], [34, 37, 7], [38, 42, 8], [43, 49, 9]];
  function area(V) { for (var i = 0; i < RANGES.length; i++) if (V.scene >= RANGES[i][0] && V.scene <= RANGES[i][1]) return RANGES[i][2]; return -1; } function bonus(V) { return V.scene === 9 || V.scene === 10 || V.scene === 25; }
  function on(V) { return V.credit > 0 && V.credit <= 9 && V.hp <= 9 && V.scene < 50; } var pc = null, ls = -1, prr = 0, php = 3; EXT.area = function (V) { return on(V) ? area(V) : -1; };
  function bg() { DK.put("cork", 0, 0, 320, 240, function (g, w, h) { g.fillStyle = "#c08a50"; g.fillRect(0, 0, w, h); var R = DK.rnd(23); for (var i = 0; i < 1900; i++) { g.globalAlpha = 0.25; g.fillStyle = ["#8a5828", "#e0b070", "#6a4018"][i % 3]; var s = 0.6 + R() * 1.8; g.fillRect(R() * w, R() * h, s, s * 0.7); } g.globalAlpha = 1; }); }
  function pin(x, y, c) { var g = DS.g; g.fillStyle = "#0005"; g.beginPath(); g.arc(x + 1, y + 2, 3.4, 0, 6.3); g.fill(); g.fillStyle = DK.rad(g, x - 1, y - 1.2, 0.4, 3.8, ["#fff", c]); g.beginPath(); g.arc(x, y, 3.3, 0, 6.3); g.fill(); }
  function card(x, y, w, h) { DK.card(x, y, w, h, { c: "#fffbea", c2: "#f4e6bc", line: "#c8a468", r: 1, key: "c", dull: true }); pin(x + 8, y + 5, RED); pin(x + w - 8, y + 5, BLUE); }
  function hearts(x, y, n, s) { for (var i = 0; i < Math.max(3, n); i++) if (!DK.artc("heart", x + i * 9 * s, y - (n === 1 && i === 0 && DS.tick & 4 ? 1.5 : 0), s, i < n ? {} : { sil: "#dcc89c" })) DS.rect(x + i * 9 * s - 3 * s, y - 3 * s, 6 * s, 6 * s, i < n ? RED : "#dcc89c"); }
  function info(V, y) {
    var g = DS.g, p = on(V), t = DK.t("rr", 14); card(5, y, 98, 44); DS.sys("ハート", 54, y + 5, 9, SUB, "center"); hearts(32, y + 25, p ? V.hp : 0, 2.2); if (p && V.hp === 1) DS.sys("あぶない！", 54, y + 35, 8, RED, "center");
    card(107, y, 74, 44); DS.sys("クレジット", 144, y + 5, 9, SUB, "center"); for (var i = 0; i < Math.min(p ? V.credit : 0, 3); i++) DK.artb("chip", 120 + i * 15, y + 37, 0.75); DK.bold(p ? V.credit : "-", 173, y + 20, 14, p && V.credit <= 1 ? RED : INK, "right"); if (p && V.credit <= 1) DS.sys("さいご！", 144, y + 35, 8, RED, "center");
    card(185, y, 62, 44); DK.artc("rr", 204, y + 24 - (t >= 0 ? Math.sin(t * 3.14) * 6 : 0), 1.33); DK.bold(V.rr, 240, y + 17, 15, V.rr >= 99 ? RED : INK, "right"); card(251, y, 64, 44);
    if (DS.ext) { var c = p && EXT.data.carry; if (c) DK.artb(DS.tick & 4 ? "lift" : "lift2", 283, y + 42, 0.8); else { DK.artb("chip", 272, y + 41, 1); DK.artb("crate", 298, y + 41, 1, { a: 0.35 }); } } else { DK.artb("look", 283, y + 40, 1.1); }
  }
  function drawRoad(V) {
    var g = DS.g, p = on(V), a = area(V), ok; bg(); card(5, 5, 310, 152); DK.bold(!p ? "レスキュー隊 出動！" : bonus(V) ? "ボーナスゲーム" : NAMES[a] || "ぼうけん中", 160, 9, 13, RED, "center"); DS.rect(11, 27, 298, 125, "#4a2410");
    ok = STRIP.draw(12.5, 28.5, 295, 122, function (x, y, w, h) { g.strokeStyle = "#ffe040"; g.lineWidth = 2.4; DK.rr(g, x + 1, y + 1, w - 2, h - 2, 5); g.stroke(); });
    if (!ok) { DS.rect(12.5, 28.5, 295, 122, "#cfef96"); DK.artb("burger", 226, 150, 2); DK.artb("lift", 110, 150, 2); DS.sys("歩いた所が ここに つながるよ", 160, 36, 12, INK, "center"); } info(V, 163);
  }
  function drawState(V) { var p = on(V); bg(); card(5, 5, 310, 152); DK.bold(!p ? "レスキュー隊 出動！" : bonus(V) ? "ボーナスゲーム" : NAMES[area(V)] || "ぼうけん中", 160, 14, 16, RED, "center"); DK.artb(p ? ["run", "run2", "run3", "run2"][(DS.tick >> 2) % 4] : "chip", 70, 146, 3); DS.sysWrap("ハートが なくなると，クレジットを 1 つ つかって エリアの はじめから．RR マークは 99 まで 数えるよ．", 132, 48, 170, 12, INK, 18); DK.artb("crate", 288, 148, 1.33); info(V, 163); }
  function drawPlan(V) {
    var g = DS.g, cur = K.stage(), p = on(V), i; bg(); g.strokeStyle = RED; g.lineWidth = 1.3; g.beginPath(); for (i = 0; i < NST; i++) { var q = pos(i); if (i) g.lineTo(q[0] + 28, q[1] + 6); else g.moveTo(q[0] + 28, q[1] + 6); } g.stroke();
    for (i = 0; i < NST; i++) { var P = pos(i), x = P[0], y = P[1], here = p && cur === i, been = i <= K.save.reached || here, im = EXT.photo(i), d = K.save.deaths[i]; g.save(); g.translate(x + 28, y + 45); g.rotate(((i * 37) % 7 - 3) * 0.012); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = here ? "#fff2a0" : "#fffdf4"; g.fillRect(-28, -42, 56, 86); g.shadowColor = "transparent"; g.fillStyle = been ? "#a8d088" : "#c8b890"; g.fillRect(-25, -36, 50, 44); if (been && im && im.width) { g.imageSmoothingEnabled = true; g.drawImage(im, -25, -36, 50, 44); g.imageSmoothingEnabled = false; } g.restore(); if (!been) DK.bold("？", x + 28, y + 20, 20, "#8a7448", "center"); DK.fitx(been ? NAMES[i] : "ひみつ", x + 28, y + 56, 9, here ? RED : INK, "center", 50, here); if (d) { DK.artc("foe", x + 14, y + 78, 0.7); DS.sys("× " + d, x + 25, y + 72, 10, RED); } else if (been) DS.sys("無傷", x + 28, y + 72, 9, SUB, "center"); pin(x + 28, y + 5, here ? RED : BLUE); if (here) DK.sticker("chip", x + 46, y + 40 - Math.abs(Math.sin(DS.tick / 5)) * 4, 0.9, { edge: 1.4 }); }
  }
  function pos(i) { return [8 + (i % 5) * 61.5, 6 + (i / 5 | 0) * 103]; }
  K.start({
    key: "chipdale2_ds", defaults: { hp: 3, credit: 0, rr: 0, scene: 0 }, stages: NAMES, stage: area, playing: on, lives: null,
    // やられた回数：クレジットが 1 減ったら数える（減るのはコンティニュー画面に入るときで，プレイ画面の外）
    update: function (V, first) { if (!first && pc !== null && V.credit === pc - 1 && ls >= 0 && ls < NST) { K.save.deaths[ls]++; K.persist(); DK.kick("dead"); } pc = V.credit; if (on(V) && area(V) >= 0) ls = area(V); if (!first && V.rr > prr) DK.kick("rr"); prr = V.rr; if (!first && V.hp < php) DS.buzz(20); php = V.hp; },
    tabs: [{ name: "大冒険", ext: true, draw: drawRoad }, { name: "ようす", noext: true, draw: drawState }, { name: "作戦", draw: drawPlan }], record: function () { return [["いちばん 進んだ所", NAMES[K.save.reached]]]; },
    skin: { indent: 5, bg: bg, card: card, ink: INK, sub: SUB, hot: RED, acc: "#ffd850", face: "lift", dead: "foe", record: "隊員日誌", none: "まだ 一度も やられていない！", btn: { c: BLUE, c2: "#1c4488" }, tabs: { bg: "#5c3818", on: "#fffbea", on2: "#f0dca8", off: "#c84830", off2: "#982c18", inkOn: RED, inkOff: "#ffe8c8", line: "#3c2008", icons: ["chip", "rr", "crate"], z: 13 } }
  });
})();
